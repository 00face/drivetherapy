/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Local Drive Mount Modal (Firefox / Non-FSAA Browsers)
 * Provides clean Drag & Drop (webkitGetAsEntry), Standard File API picker,
 * and Origin Private File System (OPFS) vault restore without surprising
 * Firefox's hardcoded "Upload" label on <input webkitdirectory>.
 */

import React, { useEffect, useState } from 'react';
import {
  Database,
  FileImage,
  FolderOpen,
  HardDrive,
  ShieldCheck,
  UploadCloud,
  X,
} from 'lucide-react';
import { FolderNode, MediaAsset } from '../types';
import {
  isOpfsSupported,
  loadOpfsWorkspace,
  parseDroppedItems,
} from '../services/localFileSystem';
import { isStaticHostedOrigin } from '../services/googleDrive';

interface LocalMountModalProps {
  isOpen: boolean;
  onClose: () => void;
  onMountAssets: (folders: FolderNode[], assets: MediaAsset[], sourceLabel: string) => void;
  onPickFiles: () => void;
  onFallbackDirectoryPicker: () => void;
  onOpenLocalExplorer?: () => void;
}

export const LocalMountModal: React.FC<LocalMountModalProps> = ({
  isOpen,
  onClose,
  onMountAssets,
  onPickFiles,
  onFallbackDirectoryPicker,
  onOpenLocalExplorer,
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [opfsCount, setOpfsCount] = useState<number>(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [osLocations, setOsLocations] = useState<Array<{ id: string; name: string; path: string }>>([]);
  const [customOsPath, setCustomOsPath] = useState('');
  const isStaticHost = typeof window !== 'undefined' && isStaticHostedOrigin();

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg(null);
    if (!isStaticHost) {
      fetch('/api/fs/quick-access')
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data?.success && Array.isArray(data.locations)) {
            setOsLocations(data.locations.filter((l: any) => l?.path && l.id !== 'root'));
          }
        })
        .catch(() => {});
    }
    if (isOpfsSupported()) {
      loadOpfsWorkspace()
        .then(({ assets }) => setOpfsCount(assets.length))
        .catch(() => setOpfsCount(0));
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose, isStaticHost]);

  const handleMountHostPath = async (folderPath: string) => {
    const trimmed = folderPath.trim();
    if (!trimmed) return;
    setIsBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/fs/import-to-catalog', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ folderPath: trimmed, recursive: true }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || `HTTP ${res.status}`);
      }
      const mountedFolder: FolderNode = {
        id: `os_${data.folderPath}`,
        name: data.folderName || trimmed,
        source: 'local',
        path: data.folderPath,
        itemCount: Array.isArray(data.assets) ? data.assets.length : 0,
      };
      onMountAssets([mountedFolder], data.assets || [], mountedFolder.name);
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to mount host directory.');
    } finally {
      setIsBusy(false);
    }
  };

  if (!isOpen) return null;

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    setErrorMsg(null);
    setIsBusy(true);
    try {
      const { folders, assets } = await parseDroppedItems(e.dataTransfer);
      if (assets.length === 0) {
        setErrorMsg('No readable files were found in the dropped selection.');
        return;
      }
      onMountAssets(folders, assets, folders[0]?.name || 'Dropped Local Folder');
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not read dropped folder.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleRestoreOpfs = async () => {
    setIsBusy(true);
    setErrorMsg(null);
    try {
      const { folder, assets } = await loadOpfsWorkspace();
      if (!folder || assets.length === 0) {
        setErrorMsg('No cached local files found in browser OPFS storage.');
        return;
      }
      onMountAssets([folder], assets, folder.name);
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to read browser OPFS vault.');
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="local-mount-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-3xl border shadow-2xl overflow-hidden theme-card dt-drawer-enter"
        style={{
          backgroundColor: 'var(--theme-surface)',
          borderColor: 'var(--theme-border)',
          color: 'var(--theme-text)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className="px-5 py-4 border-b flex items-center justify-between gap-3"
          style={{ borderColor: 'var(--theme-border)' }}
        >
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
              <HardDrive className="w-5 h-5" />
            </div>
            <div>
              <h2 id="local-mount-modal-title" className="text-sm font-bold">
                Mount Local Drive / Folder
              </h2>
              <p className="text-[11px] opacity-80">
                100% local in-browser reading · 0 MB uploaded to any server
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="min-h-[40px] min-w-[40px] rounded-xl hover:bg-black/5 dark:hover:bg-white/10 flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4 text-xs">
          {/* Native Host OS Disk Mount (when running locally via npm run rehost / desktop binary) */}
          {!isStaticHost && osLocations.length > 0 && (
            <div
              className="p-4 rounded-2xl border border-[#1074B1]/35 bg-[#1074B1]/10 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-extrabold text-[#1074B1] dark:text-[#67b7e6]">
                    Native Host OS Disk Mount (Zero Upload)
                  </h3>
                  <p className="text-[11px] opacity-80">
                    Mount a real local folder directly from your SSD/hard drive into the catalog:
                  </p>
                </div>
                {onOpenLocalExplorer && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenLocalExplorer();
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-[#1074B1] text-white text-[11px] font-bold hover:opacity-90 shrink-0"
                  >
                    Browse Disk
                  </button>
                )}
              </div>

              <div className="flex flex-wrap gap-1.5">
                {osLocations.map((loc) => (
                  <button
                    key={loc.id}
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleMountHostPath(loc.path)}
                    className="min-h-[34px] px-2.5 py-1 rounded-xl border bg-white/80 dark:bg-slate-900/80 hover:border-[#1074B1] font-semibold text-[11px] inline-flex items-center gap-1.5 transition-colors"
                    style={{ borderColor: 'var(--theme-border)' }}
                    title={`Mount ${loc.path}`}
                  >
                    <FolderOpen className="w-3.5 h-3.5 text-[#1074B1]" />
                    <span>{loc.name}</span>
                  </button>
                ))}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleMountHostPath(customOsPath);
                }}
                className="flex items-center gap-2"
              >
                <input
                  type="text"
                  value={customOsPath}
                  onChange={(e) => setCustomOsPath(e.target.value)}
                  placeholder="/path/to/local/folder"
                  className="flex-1 min-h-[36px] px-3 rounded-xl border bg-white/90 dark:bg-slate-900/90 text-xs font-mono"
                  style={{ borderColor: 'var(--theme-border)' }}
                />
                <button
                  type="submit"
                  disabled={isBusy || !customOsPath.trim()}
                  className="min-h-[36px] px-3 rounded-xl bg-[#52B197] text-white text-xs font-bold hover:opacity-90 disabled:opacity-50 shrink-0"
                >
                  Mount Path
                </button>
              </form>
            </div>
          )}

          {/* Drag & Drop Folder Zone (Recommended for Firefox — zero "Upload" prompt) */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`rounded-2xl border-2 border-dashed p-6 text-center transition-colors ${
              isDragging
                ? 'border-[#52B197] bg-[#52B197]/15'
                : 'border-slate-300 dark:border-slate-700 bg-black/[0.02] dark:bg-white/[0.02]'
            }`}
          >
            <UploadCloud className="w-8 h-8 mx-auto mb-2 text-[#52B197]" />
            <p className="text-sm font-bold">
              {isBusy ? 'Reading local files…' : 'Drop a Folder or Files Here'}
            </p>
            <p className="text-[11px] opacity-80 mt-1 max-w-sm mx-auto">
              Recommended for Firefox: dragging a folder from your file manager mounts it directly via{' '}
              <code>File API</code> without any browser &quot;Upload&quot; confirmation dialog.
            </p>
          </div>

          {errorMsg && (
            <div className="px-3 py-2 rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300 text-xs font-semibold">
              {errorMsg}
            </div>
          )}

          {/* Action Buttons */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={isBusy}
              onClick={() => {
                onClose();
                onPickFiles();
              }}
              className="min-h-[44px] px-3.5 py-2.5 rounded-xl border font-bold flex items-center gap-2.5 text-left hover:border-[#1074B1] hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
              style={{ borderColor: 'var(--theme-border)' }}
            >
              <FileImage className="w-4 h-4 text-[#1074B1] shrink-0" />
              <div className="min-w-0">
                <div className="truncate">Select Files</div>
                <div className="text-[10px] font-normal opacity-75 truncate">
                  Standard File API picker
                </div>
              </div>
            </button>

            <button
              type="button"
              disabled={isBusy}
              onClick={() => {
                onClose();
                onFallbackDirectoryPicker();
              }}
              className="min-h-[44px] px-3.5 py-2.5 rounded-xl border font-bold flex items-center gap-2.5 text-left hover:border-amber-500 hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
              style={{ borderColor: 'var(--theme-border)' }}
            >
              <FolderOpen className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
              <div className="min-w-0">
                <div className="truncate">Choose Folder (Browser)</div>
                <div className="text-[10px] font-normal opacity-75 truncate">
                  Firefox labels confirm &quot;Upload&quot;
                </div>
              </div>
            </button>
          </div>

          {opfsCount > 0 && (
            <button
              type="button"
              disabled={isBusy}
              onClick={handleRestoreOpfs}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-[#52B197]/45 bg-[#52B197]/15 hover:bg-[#52B197]/25 text-[#1f6b56] dark:text-[#8ee1cc] font-bold flex items-center justify-between gap-2 transition-colors"
            >
              <span className="flex items-center gap-2">
                <Database className="w-4 h-4 shrink-0" />
                <span>Restore Saved Local Vault (OPFS)</span>
              </span>
              <span className="font-mono text-[11px]">{opfsCount} items</span>
            </button>
          )}

          <div className="flex items-center gap-2 text-[11px] opacity-80 pt-1">
            <ShieldCheck className="w-4 h-4 text-[#52B197] shrink-0" />
            <span>
              Firefox blocks direct <code>showDirectoryPicker()</code> by design. Dropped &amp; selected files stay strictly in browser memory/OPFS.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
