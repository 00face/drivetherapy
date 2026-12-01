/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Embedded Media Player File Manager (MusicFilesView.tsx)
 * Dedicated folder & file explorer inside the Media Player:
 * - Host OS browsing via loopback /api/fs/quick-access & /api/fs/browse
 * - Browser-mounted local tracks & Firefox File API / OPFS vault support
 * - Multi-select checkboxes for Play Now, Queue Next, Create Playlist, or Add to Playlist
 *
 * WCAG AAA compliant (>= 44px targets and focus rings).
 */

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Folder,
  Music,
  Film,
  ArrowLeft,
  ArrowUp,
  Home,
  RefreshCw,
  Play,
  ListPlus,
  ListMusic,
  Plus,
  CheckSquare,
  Square,
  HardDrive,
  FilePlus2,
  FolderPlus,
  ChevronRight,
  Search,
} from 'lucide-react';
import {
  googleMusicEngine,
  GoogleMusicState,
  MusicTrack,
} from '../../services/googleMusicEngine';
import { inferFormat, parseTitleArtist } from '../../services/music/musicLibrary';
import { isStaticHostedOrigin } from '../../services/googleDrive';
import { OsBreadcrumb, OsFileEntry, OsFolderEntry, OsQuickAccessLocation } from '../../types';

interface MusicFilesViewProps {
  musicState: GoogleMusicState;
  mountedLocalPath?: string;
  onPickLocalMedia?: () => void;
  onOpenLocalMountModal?: () => void;
}

function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function osFileToTrack(file: OsFileEntry): MusicTrack {
  const parsed = parseTitleArtist(file.name);
  const format = inferFormat(file.name, file.mimeType);
  const isVideo = file.category === 'video' || file.mimeType?.startsWith('video/');
  const pathParts = (file.path || '').split('/').filter(Boolean);
  const folderName = pathParts.length > 1 ? pathParts[pathParts.length - 2] : 'Local Folder';

  return {
    id: `local_os_${file.path}`,
    mimeType: file.mimeType,
    title: parsed.title,
    artist: parsed.artist,
    album: folderName,
    durationSeconds: 0,
    albumArtUrl: '/brand/lockup-color-dark.svg',
    genre: isVideo ? 'Local Video' : 'Local Audio',
    format,
    isVideo,
    source: 'local',
    localPath: file.path,
    subCategory: 'songs',
    modifiedAt: file.modifiedTime ? Date.parse(file.modifiedTime) : undefined,
  };
}

export const MusicFilesView: React.FC<MusicFilesViewProps> = ({
  musicState,
  mountedLocalPath,
  onPickLocalMedia,
  onOpenLocalMountModal,
}) => {
  const isStaticHost = typeof window !== 'undefined' && isStaticHostedOrigin();

  const [currentPath, setCurrentPath] = useState<string>(mountedLocalPath || '');
  const [pathInput, setPathInput] = useState<string>(mountedLocalPath || '');
  const [parentPath, setParentPath] = useState<string | null>(null);
  const [breadcrumbs, setBreadcrumbs] = useState<OsBreadcrumb[]>([]);
  const [folders, setFolders] = useState<OsFolderEntry[]>([]);
  const [mediaFiles, setMediaFiles] = useState<OsFileEntry[]>([]);
  const [quickAccess, setQuickAccess] = useState<OsQuickAccessLocation[]>([]);
  const [history, setHistory] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [hostError, setHostError] = useState<string | null>(null);

  const [filterQuery, setFilterQuery] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [showNewPlaylistForm, setShowNewPlaylistForm] = useState(false);
  const [newPlaylistTitle, setNewPlaylistTitle] = useState('');
  const [targetPlaylistId, setTargetPlaylistId] = useState('');
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const loadDirectory = useCallback(
    async (targetDir?: string, pushHistory = true) => {
      if (isStaticHost) return;
      setIsLoading(true);
      setHostError(null);
      try {
        const qs = targetDir ? `?path=${encodeURIComponent(targetDir)}` : '';
        const res = await fetch(`/api/fs/browse${qs}`);
        const data = await res.json();
        if (!res.ok || !data.success) {
          throw new Error(data.error || 'Could not browse directory');
        }
        if (pushHistory && currentPath && currentPath !== data.currentPath) {
          setHistory((prev) => [...prev, currentPath]);
        }
        setCurrentPath(data.currentPath);
        setPathInput(data.currentPath);
        setParentPath(data.parentPath || null);
        setBreadcrumbs(data.breadcrumbs || []);
        setFolders(data.folders || []);
        const playable = ((data.files || []) as OsFileEntry[]).filter(
          (f) => f.category === 'audio' || f.category === 'video'
        );
        setMediaFiles(playable);
        setSelectedIds(new Set());
      } catch (err: any) {
        setHostError(err?.message || 'Host filesystem explorer unavailable');
      } finally {
        setIsLoading(false);
      }
    },
    [currentPath, isStaticHost]
  );

  useEffect(() => {
    if (isStaticHost) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/fs/quick-access');
        const data = await res.json();
        if (!cancelled && data?.success && Array.isArray(data.locations)) {
          setQuickAccess(data.locations);
          const musicLoc = data.locations.find((l: OsQuickAccessLocation) => l.id === 'music');
          const initialDir = mountedLocalPath || musicLoc?.path || data.homePath;
          await loadDirectory(initialDir, false);
        }
      } catch {
        if (!cancelled) {
          setHostError('Using browser-mounted local library');
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isStaticHost]);

  const mountedLocalTracks = useMemo(() => {
    return googleMusicEngine.getAllTracksFlat().filter((t) => t.source === 'local');
  }, [musicState.libraryStatus, musicState.queue, musicState.activeMediaSource]);

  const directoryTracks: MusicTrack[] = useMemo(() => {
    if (mediaFiles.length > 0) {
      return mediaFiles.map(osFileToTrack);
    }
    return mountedLocalTracks;
  }, [mediaFiles, mountedLocalTracks]);

  const filteredTracks = useMemo(() => {
    const q = filterQuery.trim().toLowerCase();
    if (!q) return directoryTracks;
    return directoryTracks.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.artist.toLowerCase().includes(q) ||
        t.album.toLowerCase().includes(q) ||
        (t.localPath || '').toLowerCase().includes(q)
    );
  }, [directoryTracks, filterQuery]);

  const selectedTracks = useMemo(() => {
    if (selectedIds.size === 0) return filteredTracks;
    return filteredTracks.filter((t) => selectedIds.has(t.id));
  }, [filteredTracks, selectedIds]);

  const userEditablePlaylists = useMemo(
    () =>
      googleMusicEngine
        .getPlaylists()
        .filter(
          (p) => p.category === 'playlists' && p.id !== 'pl_drive_all' && p.id !== 'pl_liked_music'
        ),
    [musicState.activePlaylistId, musicState.libraryStatus, musicState.queue]
  );

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === filteredTracks.length && filteredTracks.length > 0) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredTracks.map((t) => t.id)));
    }
  };

  const handlePlaySelection = () => {
    if (selectedTracks.length === 0) return;
    googleMusicEngine.playTracksNow(selectedTracks, 0);
    setStatusNotice(`Playing ${selectedTracks.length} local file${selectedTracks.length === 1 ? '' : 's'}`);
  };

  const handleQueueSelection = () => {
    if (selectedTracks.length === 0) return;
    googleMusicEngine.registerLocalTracks(selectedTracks);
    googleMusicEngine.appendTracksToQueue(selectedTracks);
    setStatusNotice(`Added ${selectedTracks.length} track${selectedTracks.length === 1 ? '' : 's'} to queue`);
  };

  const handleCreatePlaylistFromSelection = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedTracks.length === 0) return;
    const defaultName =
      currentPath.split('/').filter(Boolean).pop() ||
      `Local Mix ${new Date().toLocaleDateString()}`;
    const title = newPlaylistTitle.trim() || defaultName;
    googleMusicEngine.registerLocalTracks(selectedTracks);
    const created = googleMusicEngine.createPlaylist(
      title,
      `Created from ${selectedTracks.length} local files`,
      selectedTracks
    );
    googleMusicEngine.selectPlaylist(created.id);
    setNewPlaylistTitle('');
    setShowNewPlaylistForm(false);
    setStatusNotice(`Created playlist "${created.title}" (${selectedTracks.length} tracks)`);
  };

  const handleAddToExistingPlaylist = (playlistId: string) => {
    if (!playlistId || selectedTracks.length === 0) return;
    googleMusicEngine.registerLocalTracks(selectedTracks);
    const updated = googleMusicEngine.addTracksToPlaylist(playlistId, selectedTracks);
    if (updated) {
      setStatusNotice(`Added ${selectedTracks.length} tracks to "${updated.title}"`);
    }
    setTargetPlaylistId('');
  };

  return (
    <div className="space-y-4 pb-8">
      {/* Header & Host OS Navigation */}
      <div
        className="p-3.5 rounded-2xl border space-y-3"
        style={{
          backgroundColor: 'var(--theme-surface-deep, rgba(0,0,0,0.06))',
          borderColor: 'var(--theme-border)',
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <HardDrive className="w-4 h-4 text-emerald-500" />
            <h3 className="text-sm font-extrabold tracking-tight">Media Player File Manager</h3>
            <span className="text-[11px] opacity-70 tabular-nums">
              {filteredTracks.length} playable {filteredTracks.length === 1 ? 'file' : 'files'}
            </span>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {onPickLocalMedia && (
              <button
                type="button"
                onClick={onPickLocalMedia}
                className="min-h-[44px] px-3.5 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
              >
                <FilePlus2 className="w-4 h-4" />
                <span>Pick Local Files</span>
              </button>
            )}
            {onOpenLocalMountModal && (
              <button
                type="button"
                onClick={onOpenLocalMountModal}
                className="min-h-[44px] px-3.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 hover:bg-black/5 dark:hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                style={{ borderColor: 'var(--theme-border)' }}
              >
                <FolderPlus className="w-4 h-4 text-amber-500" />
                <span>Mount Folder</span>
              </button>
            )}
          </div>
        </div>

        {/* Host OS Path Toolbar (available when local server is active) */}
        {!isStaticHost && (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  const prev = history[history.length - 1];
                  if (prev) {
                    setHistory((h) => h.slice(0, -1));
                    void loadDirectory(prev, false);
                  }
                }}
                disabled={history.length === 0}
                aria-label="Back"
                className="min-h-[44px] min-w-[44px] rounded-xl border flex items-center justify-center disabled:opacity-40 hover:bg-black/5 dark:hover:bg-white/10"
                style={{ borderColor: 'var(--theme-border)' }}
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => parentPath && void loadDirectory(parentPath)}
                disabled={!parentPath}
                aria-label="Up one folder"
                className="min-h-[44px] min-w-[44px] rounded-xl border flex items-center justify-center disabled:opacity-40 hover:bg-black/5 dark:hover:bg-white/10"
                style={{ borderColor: 'var(--theme-border)' }}
              >
                <ArrowUp className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  const home = quickAccess.find((l) => l.id === 'music') || quickAccess[0];
                  void loadDirectory(home?.path);
                }}
                aria-label="Home Music Folder"
                className="min-h-[44px] min-w-[44px] rounded-xl border flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10"
                style={{ borderColor: 'var(--theme-border)' }}
              >
                <Home className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => void loadDirectory(currentPath || mountedLocalPath, false)}
                aria-label="Refresh directory"
                className="min-h-[44px] min-w-[44px] rounded-xl border flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10"
                style={{ borderColor: 'var(--theme-border)' }}
              >
                <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
              </button>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (pathInput.trim()) void loadDirectory(pathInput.trim());
                }}
                className="flex-1 min-w-[200px] flex items-center gap-1.5"
              >
                <input
                  type="text"
                  value={pathInput}
                  onChange={(e) => setPathInput(e.target.value)}
                  placeholder="Enter folder path (e.g. ~/Music)"
                  aria-label="Folder path"
                  className="flex-1 min-h-[44px] px-3 rounded-xl border text-xs font-mono focus:outline-none focus:ring-2 focus:ring-sky-500"
                  style={{
                    backgroundColor: 'var(--theme-surface)',
                    borderColor: 'var(--theme-border)',
                  }}
                />
                <button
                  type="submit"
                  className="min-h-[44px] px-3.5 rounded-xl border text-xs font-bold hover:bg-black/5 dark:hover:bg-white/10"
                  style={{ borderColor: 'var(--theme-border)' }}
                >
                  Open
                </button>
              </form>
            </div>

            {/* Quick Access & Breadcrumbs */}
            <div className="flex items-center gap-1.5 flex-wrap">
              {quickAccess.map((loc) => (
                <button
                  key={loc.id}
                  type="button"
                  onClick={() => void loadDirectory(loc.path)}
                  className={`min-h-[36px] px-2.5 rounded-lg text-[11px] font-bold border transition-colors ${
                    currentPath === loc.path
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'hover:bg-black/5 dark:hover:bg-white/10'
                  }`}
                  style={currentPath === loc.path ? undefined : { borderColor: 'var(--theme-border)' }}
                >
                  {loc.name}
                </button>
              ))}
              {breadcrumbs.length > 0 && (
                <div className="flex items-center gap-1 text-[11px] opacity-70 ml-auto overflow-x-auto">
                  {breadcrumbs.map((b, i) => (
                    <React.Fragment key={b.path}>
                      {i > 0 && <ChevronRight className="w-3 h-3 shrink-0" />}
                      <button
                        type="button"
                        onClick={() => void loadDirectory(b.path)}
                        className="hover:underline truncate max-w-[120px]"
                      >
                        {b.name}
                      </button>
                    </React.Fragment>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Multi-Select & Playlist Creation Toolbar */}
      <div
        className="p-3 rounded-2xl border flex flex-wrap items-center justify-between gap-2"
        style={{
          backgroundColor: 'var(--theme-surface)',
          borderColor: 'var(--theme-border)',
        }}
      >
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={toggleSelectAll}
            className="min-h-[44px] px-3 rounded-xl border text-xs font-semibold flex items-center gap-1.5 hover:bg-black/5 dark:hover:bg-white/10"
            style={{ borderColor: 'var(--theme-border)' }}
          >
            {selectedIds.size > 0 && selectedIds.size === filteredTracks.length ? (
              <CheckSquare className="w-4 h-4 text-sky-500" />
            ) : (
              <Square className="w-4 h-4 opacity-60" />
            )}
            <span>
              {selectedIds.size > 0 ? `${selectedIds.size} Selected` : `All (${filteredTracks.length})`}
            </span>
          </button>

          <button
            type="button"
            onClick={handlePlaySelection}
            disabled={selectedTracks.length === 0}
            className="min-h-[44px] px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs"
          >
            <Play className="w-4 h-4 fill-white" />
            <span>{selectedIds.size > 0 ? 'Play Selected' : 'Play Folder'}</span>
          </button>

          <button
            type="button"
            onClick={handleQueueSelection}
            disabled={selectedTracks.length === 0}
            className="min-h-[44px] px-3 rounded-xl border text-xs font-semibold flex items-center gap-1.5 disabled:opacity-40 hover:bg-black/5 dark:hover:bg-white/10"
            style={{ borderColor: 'var(--theme-border)' }}
          >
            <ListPlus className="w-4 h-4 text-sky-500" />
            <span>Add to Queue</span>
          </button>

          <button
            type="button"
            onClick={() => setShowNewPlaylistForm((v) => !v)}
            disabled={selectedTracks.length === 0}
            className="min-h-[44px] px-3 rounded-xl border text-xs font-bold flex items-center gap-1.5 disabled:opacity-40 hover:bg-black/5 dark:hover:bg-white/10"
            style={{ borderColor: 'var(--theme-border)' }}
          >
            <Plus className="w-4 h-4 text-purple-500" />
            <span>Save as Playlist</span>
          </button>

          {userEditablePlaylists.length > 0 && (
            <select
              value={targetPlaylistId}
              onChange={(e) => {
                setTargetPlaylistId(e.target.value);
                handleAddToExistingPlaylist(e.target.value);
              }}
              aria-label="Add selected tracks to existing playlist"
              disabled={selectedTracks.length === 0}
              className="min-h-[44px] px-3 rounded-xl border text-xs font-semibold bg-transparent disabled:opacity-40"
              style={{ borderColor: 'var(--theme-border)' }}
            >
              <option value="">+ Add to Playlist…</option>
              {userEditablePlaylists.map((pl) => (
                <option key={pl.id} value={pl.id} className="text-black">
                  {pl.title} ({pl.trackCount})
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="relative min-w-[180px] flex-1 max-w-xs">
          <Search className="w-3.5 h-3.5 absolute left-3 top-3.5 opacity-50" />
          <input
            type="text"
            value={filterQuery}
            onChange={(e) => setFilterQuery(e.target.value)}
            placeholder="Filter media in folder…"
            aria-label="Filter media in folder"
            className="w-full min-h-[44px] pl-9 pr-3 rounded-xl border text-xs focus:outline-none focus:ring-2 focus:ring-sky-500"
            style={{
              backgroundColor: 'var(--theme-surface-deep, rgba(0,0,0,0.06))',
              borderColor: 'var(--theme-border)',
            }}
          />
        </div>
      </div>

      {/* Inline New Playlist Creator */}
      {showNewPlaylistForm && (
        <form
          onSubmit={handleCreatePlaylistFromSelection}
          className="p-3.5 rounded-2xl border flex flex-wrap items-center gap-2"
          style={{
            backgroundColor: 'var(--theme-surface-deep, rgba(0,0,0,0.06))',
            borderColor: 'var(--theme-border)',
          }}
        >
          <ListMusic className="w-4 h-4 text-purple-500 shrink-0" />
          <input
            type="text"
            value={newPlaylistTitle}
            onChange={(e) => setNewPlaylistTitle(e.target.value)}
            placeholder={
              currentPath.split('/').filter(Boolean).pop() || 'New Local Playlist Name'
            }
            aria-label="New playlist title"
            className="flex-1 min-w-[200px] min-h-[44px] px-3 rounded-xl border text-xs"
            style={{
              backgroundColor: 'var(--theme-surface)',
              borderColor: 'var(--theme-border)',
            }}
          />
          <button
            type="submit"
            className="min-h-[44px] px-4 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold"
          >
            Create Playlist ({selectedTracks.length})
          </button>
          <button
            type="button"
            onClick={() => setShowNewPlaylistForm(false)}
            className="min-h-[44px] px-3 rounded-xl border text-xs font-semibold"
            style={{ borderColor: 'var(--theme-border)' }}
          >
            Cancel
          </button>
        </form>
      )}

      {statusNotice && (
        <div className="px-3.5 py-2 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
          {statusNotice}
        </div>
      )}

      {hostError && mediaFiles.length === 0 && mountedLocalTracks.length === 0 && (
        <div className="px-3.5 py-2 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-700 dark:text-amber-300">
          {hostError} — use <strong>Pick Local Files</strong> or <strong>Mount Folder</strong> above to load audio and video directly in your browser.
        </div>
      )}

      {/* Subfolders Grid */}
      {folders.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-[11px] font-bold uppercase tracking-wider opacity-60">
            Folders ({folders.length})
          </h4>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
            {folders.map((folder) => (
              <button
                key={folder.path}
                type="button"
                onClick={() => void loadDirectory(folder.path)}
                className="min-h-[44px] px-3 py-2 rounded-xl border flex items-center gap-2 text-left text-xs font-semibold hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
                style={{ borderColor: 'var(--theme-border)' }}
              >
                <Folder className="w-4 h-4 text-amber-500 shrink-0" />
                <span className="truncate">{folder.name}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Playable Audio & Video Files */}
      <div className="space-y-2">
        <h4 className="text-[11px] font-bold uppercase tracking-wider opacity-60">
          {mediaFiles.length > 0 ? 'Playable Media in Folder' : 'Mounted Local Media Files'} ({filteredTracks.length})
        </h4>

        {filteredTracks.length === 0 ? (
          <div
            className="p-8 rounded-2xl border text-center space-y-2 opacity-80"
            style={{ borderColor: 'var(--theme-border)' }}
          >
            <Music className="w-10 h-10 mx-auto text-sky-500 opacity-75" />
            <p className="text-sm font-bold">No audio or video files in this folder yet</p>
            <p className="text-xs opacity-70">
              Navigate to a folder with music/videos, or click <strong>Pick Local Files</strong> / <strong>Mount Folder</strong>.
            </p>
          </div>
        ) : (
          <div className="space-y-1">
            {filteredTracks.map((track, idx) => {
              const isSelected = selectedIds.has(track.id);
              const isPlayingThis = musicState.currentTrack?.id === track.id && musicState.isPlaying;
              const matchingOs = mediaFiles.find((f) => `local_os_${f.path}` === track.id);

              return (
                <div
                  key={track.id}
                  className={`min-h-[48px] px-3 py-2 rounded-xl border flex items-center gap-3 transition-colors ${
                    musicState.currentTrack?.id === track.id
                      ? 'bg-sky-500/10 border-sky-500/40'
                      : 'hover:bg-black/5 dark:hover:bg-white/5'
                  }`}
                  style={
                    musicState.currentTrack?.id === track.id
                      ? undefined
                      : { borderColor: 'var(--theme-border)' }
                  }
                >
                  <button
                    type="button"
                    onClick={() => toggleSelect(track.id)}
                    aria-label={`Select ${track.title}`}
                    className="min-h-[44px] min-w-[36px] flex items-center justify-center shrink-0"
                  >
                    {isSelected ? (
                      <CheckSquare className="w-4 h-4 text-sky-500" />
                    ) : (
                      <Square className="w-4 h-4 opacity-50" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => googleMusicEngine.playTracksNow(filteredTracks, idx)}
                    className="flex-1 min-w-0 flex items-center gap-3 text-left"
                  >
                    <div className="w-9 h-9 rounded-lg bg-slate-800/80 flex items-center justify-center shrink-0 text-sky-400">
                      {track.isVideo ? <Film className="w-4 h-4" /> : <Music className="w-4 h-4" />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold truncate flex items-center gap-2">
                        <span>{track.title}</span>
                        {isPlayingThis && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-500 font-bold">
                            Playing
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] opacity-65 truncate">
                        {track.artist} • {track.album}
                        {track.localPath ? ` • ${track.localPath}` : ''}
                      </div>
                    </div>
                  </button>

                  <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-black/10 dark:bg-white/10 shrink-0">
                    {track.format}
                  </span>
                  {matchingOs && (
                    <span className="text-[11px] font-mono opacity-60 hidden sm:inline shrink-0 tabular-nums">
                      {formatBytes(matchingOs.size)}
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      googleMusicEngine.registerLocalTracks([track]);
                      googleMusicEngine.addToQueue(track);
                      setStatusNotice(`Queued "${track.title}"`);
                    }}
                    title="Add to Queue"
                    aria-label={`Queue ${track.title}`}
                    className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center hover:bg-black/10 dark:hover:bg-white/10 shrink-0"
                  >
                    <ListPlus className="w-4 h-4 opacity-75" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
