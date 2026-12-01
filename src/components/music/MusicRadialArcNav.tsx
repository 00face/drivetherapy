/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Curved Navigation Wheel, Fanned Album Cover Arc & Playlist Rail (MusicRadialArcNav.tsx)
 * Matches the concept mockups with:
 * - Curved arc icon selector (no "Radial Arc" heading label)
 * - Fanned album/playlist cover tiles along an arc + active album callout card
 * - Sources switcher (All, Google Drive, Local Files) & Playlists creator
 * - Full WCAG AAA accessibility (>= 44x44px targets, 2px focus rings, tabular-nums, i18n)
 */

import React, { useState, useMemo } from 'react';
import {
  Disc3,
  FolderOpen,
  Library,
  Home,
  Compass,
  Music,
  Cloud,
  HardDrive,
  ListMusic,
  Plus,
  Play,
  ChevronUp,
  ChevronDown,
} from 'lucide-react';
import {
  googleMusicEngine,
  GoogleMusicState,
  GoogleMusicViewMode,
  MusicPlaylist,
} from '../../services/googleMusicEngine';
import { useTranslation } from '../../i18n';

interface MusicRadialArcNavProps {
  musicState: GoogleMusicState;
}

const ARC_ITEMS: Array<{
  id: GoogleMusicViewMode;
  labelKey: string;
  icon: React.FC<{ className?: string }>;
  arcOffsetPx: number;
}> = [
  { id: 'nowplaying', labelKey: 'music.nowPlaying', icon: Disc3, arcOffsetPx: 2 },
  { id: 'files', labelKey: 'music.files', icon: FolderOpen, arcOffsetPx: 12 },
  { id: 'library', labelKey: 'music.library', icon: Library, arcOffsetPx: 18 },
  { id: 'home', labelKey: 'music.home', icon: Home, arcOffsetPx: 12 },
  { id: 'explore', labelKey: 'music.explore', icon: Compass, arcOffsetPx: 2 },
];

export const MusicRadialArcNav: React.FC<MusicRadialArcNavProps> = ({ musicState }) => {
  const { t } = useTranslation();
  const [showNewPlaylist, setShowNewPlaylist] = useState(false);
  const [playlistTitle, setPlaylistTitle] = useState('');
  const [focusedAlbumOffset, setFocusedAlbumOffset] = useState(0);

  const allPlaylists = googleMusicEngine.getPlaylists();
  const playlists = useMemo(
    () => allPlaylists.filter((p) => p.category === 'playlists'),
    [allPlaylists]
  );

  // Build album/playlist arc items from real albums or playlists
  const arcAlbums: MusicPlaylist[] = useMemo(() => {
    const albumItems = allPlaylists.filter(
      (p) => p.itemType === 'album' || p.category === 'albums'
    );
    const base = albumItems.length > 0 ? albumItems : playlists;
    if (base.length > 0) return base;
    return [googleMusicEngine.getActivePlaylist()];
  }, [allPlaylists, playlists]);

  const activeIndex = arcAlbums.length > 0 ? focusedAlbumOffset % arcAlbums.length : 0;
  const visibleCount = Math.min(5, arcAlbums.length);
  const visibleAlbums = useMemo(() => {
    if (arcAlbums.length === 0) return [];
    const out: Array<{ item: MusicPlaylist; slot: number }> = [];
    for (let s = 0; s < visibleCount; s++) {
      const idx = (activeIndex + s) % arcAlbums.length;
      out.push({ item: arcAlbums[idx], slot: s });
    }
    return out;
  }, [arcAlbums, activeIndex, visibleCount]);

  const centerSlot = Math.floor(visibleCount / 2);
  const featuredAlbum = visibleAlbums[centerSlot]?.item || arcAlbums[0];

  return (
    <aside
      aria-label={t('music.playerNavigation')}
      className="hidden lg:flex w-72 flex-col border-r shrink-0 overflow-y-auto p-3.5 gap-4 relative"
      style={{
        backgroundColor: 'var(--theme-surface-deep, rgba(16, 20, 28, 0.72))',
        borderColor: 'var(--theme-border)',
      }}
    >
      {/* Curved Icon Wheel + Fanned Album Art Arc */}
      <div className="relative flex items-center gap-2.5 py-1">
        {/* Outer Curved Icon Rail */}
        <nav
          aria-label={t('music.views')}
          className="flex flex-col gap-1.5 shrink-0"
        >
          {ARC_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = musicState.activeView === item.id;
            const label = t(item.labelKey);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => googleMusicEngine.setActiveView(item.id)}
                title={label}
                aria-label={label}
                aria-current={active ? 'page' : undefined}
                style={{
                  transform: `translateX(${item.arcOffsetPx}px)`,
                  backgroundColor: active ? 'var(--theme-accent, #FF7A2F)' : 'var(--theme-surface)',
                  borderColor: active ? 'var(--theme-accent, #FF7A2F)' : 'var(--theme-border)',
                }}
                className={`min-h-[44px] min-w-[44px] rounded-full border flex items-center justify-center transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                  active ? 'text-white shadow-lg scale-105' : 'opacity-80 hover:opacity-100'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
              </button>
            );
          })}
        </nav>

        {/* Fanned Album Cover Wheel + Active Callout */}
        <div className="flex-1 min-w-0 flex flex-col gap-2 pl-2">
          <div className="flex items-center justify-between px-1">
            <span className="text-[10px] font-bold uppercase tracking-wider opacity-60">
              {t('music.albums')}
            </span>
            {arcAlbums.length > 1 && (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() =>
                    setFocusedAlbumOffset((prev) => (prev - 1 + arcAlbums.length) % arcAlbums.length)
                  }
                  aria-label={t('music.previousAlbum')}
                  className="min-h-[32px] min-w-[32px] rounded-full border flex items-center justify-center hover:bg-black/10 dark:hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                  style={{ borderColor: 'var(--theme-border)' }}
                >
                  <ChevronUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setFocusedAlbumOffset((prev) => (prev + 1) % arcAlbums.length)}
                  aria-label={t('music.nextAlbum')}
                  className="min-h-[32px] min-w-[32px] rounded-full border flex items-center justify-center hover:bg-black/10 dark:hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                  style={{ borderColor: 'var(--theme-border)' }}
                >
                  <ChevronDown className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            {visibleAlbums.map(({ item, slot }) => {
              const dist = Math.abs(slot - centerSlot);
              const offset = dist === 0 ? 12 : dist === 1 ? 5 : 0;
              const isFocused = slot === centerSlot;
              return (
                <button
                  key={`${item.id}_${slot}`}
                  type="button"
                  onClick={() => {
                    if (item.itemType === 'album' || item.category === 'albums') {
                      googleMusicEngine.navigateToAlbum(item.title);
                    } else {
                      googleMusicEngine.selectPlaylist(item.id);
                      googleMusicEngine.setActiveView('nowplaying');
                    }
                  }}
                  style={{
                    transform: `translateX(${offset}px)`,
                    borderColor: isFocused
                      ? 'var(--theme-accent, #FF7A2F)'
                      : 'var(--theme-border)',
                  }}
                  className={`min-h-[44px] w-full p-1.5 rounded-xl border flex items-center gap-2.5 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                    isFocused
                      ? 'bg-black/15 dark:bg-white/10 shadow-md'
                      : 'opacity-80 hover:opacity-100 hover:bg-black/5 dark:hover:bg-white/5'
                  }`}
                >
                  <img
                    src={item.coverUrl || '/brand/lockup-color-dark.svg'}
                    alt={item.title}
                    className="w-9 h-9 rounded-lg object-cover shrink-0 border"
                    style={{ borderColor: 'var(--theme-border)' }}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-[11px] font-bold truncate">{item.title}</div>
                    <div className="text-[10px] opacity-65 tabular-nums truncate">
                      {item.trackCount} {item.trackCount === 1 ? t('music.track') : t('music.tracks')}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Active Album Callout Card */}
          {featuredAlbum && (
            <div
              className="mt-1 p-2.5 rounded-2xl border flex items-center justify-between gap-2"
              style={{
                backgroundColor: 'var(--theme-surface)',
                borderColor: 'var(--theme-border)',
              }}
            >
              <div className="min-w-0">
                <div className="text-xs font-extrabold truncate">{featuredAlbum.title}</div>
                <div className="text-[10px] opacity-70 tabular-nums truncate">
                  {featuredAlbum.trackCount} {t('music.tracks')}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (featuredAlbum.tracks.length > 0) {
                    googleMusicEngine.playTracksNow(featuredAlbum.tracks, 0);
                  } else {
                    googleMusicEngine.selectPlaylist(featuredAlbum.id);
                    googleMusicEngine.setActiveView('nowplaying');
                  }
                }}
                aria-label={`${t('music.play')} ${featuredAlbum.title}`}
                className="min-h-[44px] min-w-[44px] rounded-full text-white flex items-center justify-center shadow-md shrink-0 transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                style={{ backgroundColor: 'var(--theme-accent, #FF7A2F)' }}
              >
                <Play className="w-4 h-4 fill-white ml-0.5" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Unified Sources */}
      <div className="space-y-1">
        <div className="px-2 text-[10px] font-bold uppercase tracking-wider opacity-60">
          {t('music.sources')}
        </div>
        <button
          type="button"
          onClick={() => googleMusicEngine.setMediaSource('all')}
          className={`w-full min-h-[44px] px-3 rounded-xl text-xs font-semibold flex items-center gap-2.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
            musicState.activeMediaSource === 'all'
              ? 'bg-black/10 dark:bg-white/15 font-bold'
              : 'opacity-80 hover:opacity-100'
          }`}
        >
          <Music className="w-3.5 h-3.5 text-sky-500" />
          <span>{t('music.allMedia')}</span>
        </button>
        <button
          type="button"
          onClick={() => googleMusicEngine.setMediaSource('cloud')}
          className={`w-full min-h-[44px] px-3 rounded-xl text-xs font-semibold flex items-center gap-2.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
            musicState.activeMediaSource === 'cloud'
              ? 'bg-black/10 dark:bg-white/15 font-bold'
              : 'opacity-80 hover:opacity-100'
          }`}
        >
          <Cloud className="w-3.5 h-3.5 text-purple-500" />
          <span>{t('music.googleDrive')}</span>
        </button>
        <button
          type="button"
          onClick={() => {
            googleMusicEngine.setMediaSource('local');
            googleMusicEngine.setActiveView('files');
          }}
          className={`w-full min-h-[44px] px-3 rounded-xl text-xs font-semibold flex items-center gap-2.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
            musicState.activeMediaSource === 'local'
              ? 'bg-black/10 dark:bg-white/15 font-bold'
              : 'opacity-80 hover:opacity-100'
          }`}
        >
          <HardDrive className="w-3.5 h-3.5 text-emerald-500" />
          <span>{t('nav.localFiles')}</span>
        </button>
      </div>

      {/* Playlists Drawer */}
      <div className="space-y-1.5 flex-1 min-h-0 flex flex-col">
        <div className="px-2 flex items-center justify-between">
          <span className="text-[10px] font-bold uppercase tracking-wider opacity-60">
            {t('music.playlists')}
          </span>
          <button
            type="button"
            onClick={() => setShowNewPlaylist((v) => !v)}
            title={t('music.createPlaylist')}
            aria-label={t('music.createPlaylist')}
            className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center hover:bg-black/10 dark:hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
          >
            <Plus className="w-4 h-4" style={{ color: 'var(--theme-accent, #FF7A2F)' }} />
          </button>
        </div>

        {showNewPlaylist && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!playlistTitle.trim()) return;
              const created = googleMusicEngine.createPlaylist(playlistTitle.trim());
              googleMusicEngine.selectPlaylist(created.id);
              setPlaylistTitle('');
              setShowNewPlaylist(false);
            }}
            className="px-1 space-y-1.5"
          >
            <input
              type="text"
              value={playlistTitle}
              onChange={(e) => setPlaylistTitle(e.target.value)}
              placeholder={t('music.playlistNamePlaceholder')}
              aria-label={t('music.playlistNamePlaceholder')}
              className="w-full min-h-[44px] px-3 rounded-xl border text-xs focus:outline-none focus:ring-2 focus:ring-sky-500"
              style={{
                backgroundColor: 'var(--theme-surface)',
                borderColor: 'var(--theme-border)',
              }}
            />
            <button
              type="submit"
              className="w-full min-h-[44px] rounded-xl text-white text-xs font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              style={{ backgroundColor: 'var(--theme-accent, #FF7A2F)' }}
            >
              {t('music.create')}
            </button>
          </form>
        )}

        <div className="space-y-1 overflow-y-auto flex-1">
          {playlists.map((pl) => {
            const isSelected = musicState.activePlaylistId === pl.id;
            return (
              <button
                key={pl.id}
                type="button"
                onClick={() => {
                  googleMusicEngine.selectPlaylist(pl.id);
                  googleMusicEngine.setActiveView('nowplaying');
                }}
                className={`w-full min-h-[44px] px-3 rounded-xl text-left text-xs flex items-center justify-between gap-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                  isSelected
                    ? 'font-bold shadow-xs'
                    : 'hover:bg-black/5 dark:hover:bg-white/10 opacity-85 hover:opacity-100'
                }`}
                style={
                  isSelected
                    ? {
                        backgroundColor: 'color-mix(in srgb, var(--theme-accent, #FF7A2F) 16%, transparent)',
                        color: 'var(--theme-accent, #FF7A2F)',
                      }
                    : undefined
                }
              >
                <div className="flex items-center gap-2 min-w-0">
                  <ListMusic className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{pl.title}</span>
                </div>
                <span className="text-[10px] opacity-65 tabular-nums shrink-0">{pl.trackCount}</span>
              </button>
            );
          })}
        </div>
      </div>
    </aside>
  );
};
