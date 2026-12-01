import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { buildHardenedCspHeader } from '../server/security/sessionVault.ts';
import { STATIC_OAUTH_SCOPES } from '../src/services/googleDrive.ts';
import { saveOAuthToken, loadOAuthToken, clearOAuthToken } from '../src/services/oauthStorage.ts';
import { googleMusicEngine } from '../src/services/googleMusicEngine.ts';
import { drawVisualizerFrame, VISUALIZER_MODES } from '../src/services/visualizerRenderer.ts';
import {
  universalMediaPlayer,
  EQ_BAND_FREQUENCIES,
  EQ_PRESETS,
} from '../src/services/universalMediaPlayerEngine.ts';
import type { MediaAsset, OAuthTokenRecord } from '../src/types/index.ts';

describe('A++ Security Hardening, OAuth Encryption & Media Player Sync Suite', () => {
  test('CSP header eliminates wildcard https: in script-src and style-src', () => {
    const csp = buildHardenedCspHeader();
    assert.ok(csp.includes("script-src 'self' 'wasm-unsafe-eval';"), 'script-src must not allow wildcard https:');
    assert.ok(csp.includes("style-src 'self' 'unsafe-inline';"), 'style-src must not allow wildcard https:');
    assert.ok(csp.includes("form-action 'self' https://accounts.google.com;"), 'form-action must restrict to self + Google OAuth');
    assert.ok(csp.includes('https://photospicker.googleapis.com'), 'connect-src must permit Photos Picker API');
    assert.ok(csp.includes("object-src 'none';"));
    assert.ok(!csp.includes("'unsafe-eval'"));
    assert.ok(STATIC_OAUTH_SCOPES.includes('https://www.googleapis.com/auth/drive.readonly'));
    assert.ok(STATIC_OAUTH_SCOPES.includes('https://www.googleapis.com/auth/drive.file'));
    assert.ok(STATIC_OAUTH_SCOPES.includes('https://www.googleapis.com/auth/photospicker.mediaitems.readonly'));
  });

  test('OAuth token storage uses dt_enc_v3 CSPRNG-keyed cipher and rehydrates cleanly', () => {
    const storageMap = new Map<string, string>();
    const mockStorage = {
      getItem: (key: string) => storageMap.get(key) || null,
      setItem: (key: string, val: string) => storageMap.set(key, val),
      removeItem: (key: string) => storageMap.delete(key),
      clear: () => storageMap.clear(),
    };
    (globalThis as any).sessionStorage = mockStorage;
    (globalThis as any).localStorage = mockStorage;

    const record: OAuthTokenRecord = {
      accessToken: 'ya29.test_encrypted_token_12345',
      acquiredAt: Date.now(),
      expiresAt: Date.now() + 3600_000,
      expiresIn: 3600,
      scopes: ['https://www.googleapis.com/auth/drive.readonly'],
      tokenType: 'Bearer',
      provider: 'direct',
      userEmail: 'user@drivetherapy.example',
    };

    saveOAuthToken(record);
    const raw = storageMap.get('dt_oauth_session_v2') || '';
    assert.ok(raw.startsWith('dt_enc_v3:'), 'Stored token must use dt_enc_v3 encrypted envelope');
    assert.ok(!raw.includes('ya29.test_encrypted_token_12345'), 'Plaintext token must never appear in storage');

    const loaded = loadOAuthToken();
    assert.equal(loaded?.accessToken, record.accessToken);
    assert.equal(loaded?.userEmail, record.userEmail);
    clearOAuthToken();
  });

  test('googleMusicEngine.syncCatalogAssets syncs File Manager local media with local artwork', () => {
    const mountedTrack: MediaAsset = {
      id: 'local_mounted_test_wav',
      name: 'Studio Artist - Mounted Track.wav',
      source: 'local',
      category: 'audio',
      mimeType: 'audio/wav',
      extension: 'WAV',
      path: '/mnt/drive/Music/Studio Artist - Mounted Track.wav',
      localPath: '/mnt/drive/Music/Studio Artist - Mounted Track.wav',
      sizeBytes: 1024,
      modifiedTime: new Date().toISOString(),
      thumbnailUrl: '',
      isCached: true,
      cullingStatus: 'unrated',
      rating: 0,
      tags: ['Local'],
      faces: [],
      quality: { sharpness: 90, exposure: 90, overall: 90, isBlurry: false, reason: 'Local' },
      palette: [],
      exif: { dimensions: 'Audio', dateTaken: 'Today' },
    };

    googleMusicEngine.syncCatalogAssets([mountedTrack]);
    const synced = googleMusicEngine.getAllTracksFlat().find((t) => t.id === 'local_mounted_test_wav');
    assert.ok(synced, 'Mounted local File Manager track must appear in googleMusicEngine');
    assert.equal(synced?.artist, 'Studio Artist');
    assert.equal(synced?.title, 'Mounted Track');
    assert.ok(synced?.albumArtUrl.startsWith('/brand/'), 'Default album artwork must use local brand asset');
  });

  test('googleMusicEngine supports files view, batch local playlist creation, and queue append', () => {
    googleMusicEngine.setActiveView('files');
    assert.equal(googleMusicEngine.getState().activeView, 'files');

    const localBatch = [
      {
        id: 'local_file_1',
        title: 'Track One',
        artist: 'Local Artist',
        album: 'Session Folder',
        durationSeconds: 120,
        albumArtUrl: '/brand/lockup-color-dark.svg',
        genre: 'Local Audio',
        format: 'flac' as const,
        source: 'local' as const,
        localPath: '/home/face/Music/Track One.flac',
      },
      {
        id: 'local_file_2',
        title: 'Track Two',
        artist: 'Local Artist',
        album: 'Session Folder',
        durationSeconds: 95,
        albumArtUrl: '/brand/lockup-color-dark.svg',
        genre: 'Local Audio',
        format: 'mp3' as const,
        source: 'local' as const,
        localPath: '/home/face/Music/Track Two.mp3',
      },
    ];

    const pl = googleMusicEngine.createPlaylist('Local Session Mix', 'From local folder', [localBatch[0]]);
    assert.equal(pl.trackCount, 1);
    const updated = googleMusicEngine.addTracksToPlaylist(pl.id, [localBatch[1]]);
    assert.equal(updated?.trackCount, 2);

    googleMusicEngine.playTracksNow(localBatch, 0);
    assert.equal(googleMusicEngine.getState().currentTrack?.id, 'local_file_1');
    googleMusicEngine.deletePlaylist(pl.id);
  });

  test('Sound Flower visualizer mode and Bespoke 10-Band EQ presets work cleanly', () => {
    assert.ok(VISUALIZER_MODES.some((m) => m.id === 'sound-flower'));
    assert.equal(EQ_BAND_FREQUENCIES.length, 10);
    assert.ok(EQ_PRESETS.some((p) => p.id === 'sound-flower' && p.bands.length === 10));

    let drawOps = 0;
    const mockCtx = {
      clearRect: () => {},
      fillRect: () => { drawOps++; },
      beginPath: () => { drawOps++; },
      moveTo: () => {},
      lineTo: () => { drawOps++; },
      arc: () => { drawOps++; },
      stroke: () => { drawOps++; },
      fill: () => { drawOps++; },
      createLinearGradient: () => ({ addColorStop: () => {} }),
      fillStyle: '',
      strokeStyle: '',
      lineWidth: 1,
    };

    drawVisualizerFrame(
      mockCtx,
      256,
      256,
      new Uint8Array(64).fill(180),
      'sound-flower',
      0.5,
      true,
      false,
      '#FF7A2F'
    );
    assert.ok(drawOps > 40, 'Sound Flower renderer must draw outer and inner harmonic petals');

    universalMediaPlayer.setBandEq([20, -20, 3, 1, 0, 2, 4, 5, 3, 1], 15, false);
    const eq = universalMediaPlayer.getBandEq();
    assert.equal(eq.bands[0], 12, 'Bands must clamp to +12 dB max');
    assert.equal(eq.bands[1], -12, 'Bands must clamp to -12 dB min');
    assert.equal(eq.preampDb, 12, 'Preamp must clamp to +12 dB max');
  });
});
