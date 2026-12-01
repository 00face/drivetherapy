/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Curved Radial Arc Navigation & Playlist Rail (MusicRadialArcNav.tsx)
 * Combines the curved radial arc selector + rotating cover tiles with Drive Therapy's
 * active theme tokens, Sources switcher, and Playlists drawer.
 */

import React, { useState } from 'react';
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
} from 'lucide-react';
import {
  googleMusicEngine,
  GoogleMusicState,
  GoogleMusicViewMode,
} from '../../services/googleMusicEngine';

interface MusicRadialArcNavProps {
  musicState: GoogleMusicState;
}

const ARC_ITEMS: Array<{
  id: GoogleMusicViewMode;
  label: string;
  icon: React.FC<{ className?: string }>;
  curveOffset: string;
}> = [
  { id: 'nowplaying', label: 'Now Playing', icon: Disc3, curveOffset: 'translate-x-0' },
  { id: 'files', label: 'Files', icon: FolderOpen, curveOffset: 'translate-x-2' },
  { id: 'library', label: 'Library', icon: Library, curveOffset: 'translate-x-3' },
  { id: 'home', label: 'Home', icon: Home, curveOffset: 'translate-x-2' },
  { id: 'explore', label: 'Explore', icon: Compass, curveOffset: 'translate-x-0' },
];

export const MusicRadialArcNav: React.FC<MusicRadialArcNavProps> = ({ musicState }) => {
  const [showNewPlaylist, setShowNewPlaylist] = useState(false);
  const [playlistTitle, setPlaylistTitle] = useState('');

  const playlists = googleMusicEngine
    .getPlaylists()
    .filter((p) => p.category === 'playlists');

  const recentTracks = googleMusicEngine.getAllTracksFlat().slice(0, 6);

  return (
    <aside
      className="hidden lg:flex w-64 flex-col border-r shrink-0 overflow-y-auto p-3.5 gap-4 relative"
      style={{
        backgroundColor: 'var(--theme-surface-deep, rgba(16, 20, 28, 0.72))',
        borderColor: 'var(--theme-border)',
      }}
    >
      {/* Curved Radial Arc Navigation Wheel */}
      <div className="relative space-y-1.5 pl-1 pr-2 py-1">
        <div className="px-2 text-[10px] font-bold uppercase tracking-wider opacity-55">
          Radial Arc
        </div>
        <div className="relative flex flex-col gap-1.5">
          {ARC_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = musicState.activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => googleMusicEngine.setActiveView(item.id)}
                className={`min-h-[44px] px-3 rounded-2xl text-xs font-bold flex items-center gap-3 transition-all border ${item.curveOffset} ${
                  active ? 'text-white shadow-md scale-[1.02]' : 'opacity-80 hover:opacity-100 hover:bg-black/5 dark:hover:bg-white/10'
                }`}
                style={{
                  backgroundColor: active ? 'var(--theme-accent, #FF7A2F)' : 'var(--theme-surface)',
                  borderColor: active ? 'var(--theme-accent, #FF7A2F)' : 'var(--theme-border)',
                }}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Curved Cover Art Arc Strip */}
      {recentTracks.length > 0 && (
        <div className="space-y-1.5">
          <div className="px-2 text-[10px] font-bold uppercase tracking-wider opacity-55">
            Quick Spin
          </div>
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 px-1 scrollbar-none">
            {recentTracks.map((t, i) => {
              const isCurrent = musicState.currentTrack?.id === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => googleMusicEngine.playTrack(t.id)}
                  title={`${t.title} — ${t.artist}`}
                  className={`w-10 h-10 rounded-full overflow-hidden border-2 shrink-0 transition-transform hover:scale-110 ${
                    i % 2 === 1 ? '-translate-y-0.5' : 'translate-y-0.5'
                  }`}
                  style={{
                    borderColor: isCurrent ? 'var(--theme-accent, #FF7A2F)' : 'var(--theme-border)',
                  }}
                >
                  <img
                    src={t.albumArtUrl || '/brand/lockup-color-dark.svg'}
                    alt={t.title}
                    className="w-full h-full object-cover"
                  />
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Unified Sources */}
      <div className="space-y-1">
        <div className="px-2 text-[10px] font-bold uppercase tracking-wider opacity-55">
          Sources
        </div>
        <button
          type="button"
          onClick={() => googleMusicEngine.setMediaSource('all')}
          className={`w-full min-h-[40px] px-3 rounded-xl text-xs font-semibold flex items-center gap-2.5 transition-colors ${
            musicState.activeMediaSource === 'all'
              ? 'bg-black/10 dark:bg-white/15 font-bold'
              : 'opacity-75 hover:opacity-100'
          }`}
        >
          <Music className="w-3.5 h-3.5 text-sky-500" />
          <span>All Media</span>
        </button>
        <button
          type="button"
          onClick={() => googleMusicEngine.setMediaSource('cloud')}
          className={`w-full min-h-[40px] px-3 rounded-xl text-xs font-semibold flex items-center gap-2.5 transition-colors ${
            musicState.activeMediaSource === 'cloud'
              ? 'bg-black/10 dark:bg-white/15 font-bold'
              : 'opacity-75 hover:opacity-100'
          }`}
        >
          <Cloud className="w-3.5 h-3.5 text-purple-500" />
          <span>Google Drive</span>
        </button>
        <button
          type="button"
          onClick={() => {
            googleMusicEngine.setMediaSource('local');
            googleMusicEngine.setActiveView('files');
          }}
          className={`w-full min-h-[40px] px-3 rounded-xl text-xs font-semibold flex items-center gap-2.5 transition-colors ${
            musicState.activeMediaSource === 'local'
              ? 'bg-black/10 dark:bg-white/15 font-bold'
              : 'opacity-75 hover:opacity-100'
          }`}
        >
          <HardDrive className="w-3.5 h-3.5 text-emerald-500" />
          <span>Local Files</span>
        </button>
      </div>

      {/* Playlists Drawer */}
      <div className="space-y-1.5 flex-1 min-h-0 flex flex-col">
        <div className="px-2 flex items-center justify-between">
          <span className="text-[10px] font-bold uppercase tracking-wider opacity-55">
            Playlists
          </span>
          <button
            type="button"
            onClick={() => setShowNewPlaylist((v) => !v)}
            title="Create New Playlist"
            aria-label="Create New Playlist"
            className="min-h-[32px] min-w-[32px] rounded-lg flex items-center justify-center hover:bg-black/10 dark:hover:bg-white/10"
          >
            <Plus className="w-3.5 h-3.5" style={{ color: 'var(--theme-accent, #FF7A2F)' }} />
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
              placeholder="Playlist name…"
              aria-label="New playlist name"
              className="w-full min-h-[36px] px-2.5 rounded-lg border text-xs"
              style={{
                backgroundColor: 'var(--theme-surface)',
                borderColor: 'var(--theme-border)',
              }}
            />
            <button
              type="submit"
              className="w-full min-h-[36px] rounded-lg text-white text-xs font-bold"
              style={{ backgroundColor: 'var(--theme-accent, #FF7A2F)' }}
            >
              Create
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
                className={`w-full min-h-[40px] px-2.5 rounded-xl text-left text-xs flex items-center justify-between gap-2 transition-colors ${
                  isSelected ? 'font-bold shadow-xs' : 'hover:bg-black/5 dark:hover:bg-white/10 opacity-85 hover:opacity-100'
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
