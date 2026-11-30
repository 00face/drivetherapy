/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Functional Media Hover Scrubber & Themed Preview Surface
 * - Renders video frames + hover SMPTE scrubber when enabled
 * - Renders themed, WCAG-compliant centered UTF/format icons for documents, CSV, code, audio & archives
 * - Provides an embedded thumbnail replacement quick toggle for readable documents (including Google Docs/Sheets)
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  Eye,
  EyeOff,
  FileCode2,
  FileSpreadsheet,
  FileText,
  Film,
  Image as ImageIcon,
  Music,
  Play,
  Volume2,
} from 'lucide-react';
import type { MediaAsset } from '../types';
import {
  loadAssetContentSample,
  resolveViewableAssetStreamUrl,
} from '../services/universalFileViewerEngine';
import { computeScrubTime, formatTimecode } from '../services/videoCurationEngine';
import { usePreviewPreferences } from './PreviewEyeToggles';
import { StudioTooltip } from './StudioTooltip';

export interface MediaHoverScrubberProps {
  asset: MediaAsset;
  className?: string;
}

const READABLE_DOC_EXTS = new Set([
  'TXT', 'MD', 'MARKDOWN', 'JSON', 'CSV', 'TSV', 'LOG', 'XML', 'YAML', 'YML',
  'JS', 'JSX', 'TS', 'TSX', 'PY', 'HTML', 'HTM', 'CSS', 'SCSS', 'SQL', 'SH',
  'INI', 'ENV', 'CONF', 'TOML', 'RTF', 'GDOC', 'GSHEET', 'GSLIDES',
]);

const CODE_EXTS = new Set([
  'JSON', 'XML', 'YAML', 'YML', 'JS', 'JSX', 'TS', 'TSX', 'PY', 'HTML', 'HTM',
  'CSS', 'SCSS', 'SQL', 'SH', 'INI', 'ENV', 'CONF', 'TOML',
]);

function isReadableDocumentAsset(asset: MediaAsset): boolean {
  const ext = (asset.extension || '').toUpperCase();
  const mime = (asset.mimeType || '').toLowerCase();
  if (READABLE_DOC_EXTS.has(ext)) return true;
  if (
    mime.startsWith('text/') ||
    mime.includes('json') ||
    mime.includes('csv') ||
    mime.includes('xml') ||
    mime.startsWith('application/vnd.google-apps.document') ||
    mime.startsWith('application/vnd.google-apps.spreadsheet') ||
    mime.startsWith('application/vnd.google-apps.presentation')
  ) {
    return true;
  }
  return false;
}

export const MediaHoverScrubber: React.FC<MediaHoverScrubberProps> = ({ asset, className = '' }) => {
  const [prefs] = usePreviewPreferences();
  const [isHovering, setIsHovering] = useState(false);
  const [scrubPercent, setScrubPercent] = useState(0);
  const [durationSec, setDurationSec] = useState<number>(60);
  const [videoReady, setVideoReady] = useState(false);
  const [videoError, setVideoError] = useState(false);

  // Per-card embedded document preview override (null = follow global Gold Eye toggle)
  const [localDocOverride, setLocalDocOverride] = useState<boolean | null>(null);
  const [docPreviewText, setDocPreviewText] = useState<string | null>(null);
  const [docLoading, setDocLoading] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const pendingPctRef = useRef<number>(0);

  const streamUrl = useMemo(() => resolveViewableAssetStreamUrl(asset), [asset]);
  const ext = (asset.extension || '').toUpperCase();
  const mime = (asset.mimeType || '').toLowerCase();
  const isVideo = asset.category === 'video';
  const isAudio = asset.category === 'audio';
  const isVisualCategory = asset.category === 'image' || asset.category === 'raw' || isVideo;
  const isReadableDoc = isReadableDocumentAsset(asset);
  const showDocPreview = isReadableDoc && (localDocOverride !== null ? localDocOverride : prefs.docs);

  const isGenericUnsplash = Boolean(
    asset.thumbnailUrl && asset.thumbnailUrl.includes('images.unsplash.com/photo-1506744038136')
  );

  const hasImageThumbnail =
    isVisualCategory &&
    prefs.imageVideo &&
    Boolean(asset.thumbnailUrl) &&
    !asset.thumbnailUrl.includes('/api/fs/stream') &&
    !/\.(mp4|mov|mkv|webm|avi|m4v)(\?|$)/i.test(asset.thumbnailUrl);

  const hasNonVisualThumb =
    !isVisualCategory &&
    !isGenericUnsplash &&
    Boolean(asset.thumbnailUrl) &&
    !asset.thumbnailUrl.includes('/api/fs/stream') &&
    (isAudio ? prefs.audio : prefs.docs);

  useEffect(() => {
    setVideoReady(false);
    setVideoError(false);
    setLocalDocOverride(null);
    setDocPreviewText(null);
  }, [asset.id, streamUrl]);

  useEffect(() => {
    if (!showDocPreview || docPreviewText !== null) return;
    let cancelled = false;
    setDocLoading(true);
    loadAssetContentSample(asset, 1800)
      .then((res) => {
        if (!cancelled) {
          setDocPreviewText(res.text || '(Empty file)');
        }
      })
      .catch(() => {
        if (!cancelled) {
          setDocPreviewText('Preview unavailable offline.');
        }
      })
      .finally(() => {
        if (!cancelled) setDocLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [showDocPreview, docPreviewText, asset]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const scheduleSeek = (pct: number) => {
    pendingPctRef.current = pct;
    if (!isVideo || !prefs.imageVideo) return;
    if (rafRef.current !== null) return;

    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      const v = videoRef.current;
      if (!v || !Number.isFinite(v.duration) || v.duration <= 0) return;
      const targetTime = Math.max(0, Math.min(v.duration - 0.05, pendingPctRef.current * v.duration));
      if (!v.seeking && Math.abs(v.currentTime - targetTime) > 0.08) {
        try {
          v.currentTime = targetTime;
        } catch {
          // Ignore seek errors while stream metadata settles
        }
      }
    });
  };

  const handlePointerMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if ((!isVideo && !isAudio) || (isVideo && !prefs.imageVideo) || (isAudio && !prefs.audio)) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
    setIsHovering(true);
    setScrubPercent(relX);
    scheduleSeek(relX);
  };

  const renderThemedFormatCard = () => {
    const isCsv = ext === 'CSV' || ext === 'TSV' || mime.includes('csv') || mime.includes('spreadsheet');
    const isCode = CODE_EXTS.has(ext) || mime.includes('json');
    const isArchive = asset.category === 'archive' || ext === 'ZIP' || ext === 'TAR' || ext === 'GZ';
    const isUtfText = ext === 'TXT' || ext === 'MD' || ext === 'MARKDOWN' || ext === 'LOG' || mime.startsWith('text/plain');

    let IconComp = FileText;
    let badgeText = ext || 'FILE';
    if (isVideo) {
      IconComp = Film;
    } else if (asset.category === 'image' || asset.category === 'raw') {
      IconComp = ImageIcon;
    } else if (isAudio) {
      IconComp = Music;
    } else if (isCsv) {
      IconComp = FileSpreadsheet;
    } else if (isCode) {
      IconComp = FileCode2;
    } else if (isArchive) {
      IconComp = Archive;
    } else if (isUtfText) {
      IconComp = FileText;
      badgeText = ext ? `${ext} · UTF-8` : 'UTF-8';
    }

    return (
      <div
        className="w-full h-full flex flex-col items-center justify-center gap-2 p-3 select-none"
        style={{
          backgroundColor: 'var(--theme-surface, #f8fafc)',
          color: 'var(--theme-text, #1e293b)',
        }}
      >
        <div
          className="w-12 h-12 rounded-2xl border flex items-center justify-center shadow-xs"
          style={{
            borderColor: 'var(--theme-border, rgba(148,163,184,0.35))',
            color: 'var(--theme-accent, #1074B1)',
          }}
        >
          <IconComp className="w-6 h-6" />
        </div>
        <span
          className="px-2 py-0.5 rounded-md border text-[10px] font-mono font-bold uppercase tracking-wider"
          style={{
            borderColor: 'var(--theme-border, rgba(148,163,184,0.35))',
            color: 'var(--theme-text, #1e293b)',
          }}
        >
          {badgeText}
        </span>
      </div>
    );
  };

  return (
    <div
      className={`relative aspect-[4/3] overflow-hidden border-b ${className}`}
      style={{
        backgroundColor: 'var(--theme-surface, #0f172a)',
        borderColor: 'var(--theme-border, rgba(148, 163, 184, 0.25))',
        color: 'var(--theme-text, #f8fafc)',
      }}
      onMouseMove={handlePointerMove}
      onMouseLeave={() => {
        setIsHovering(false);
      }}
    >
      {/* Readable Document Inline Replacement Preview */}
      {showDocPreview ? (
        <div
          className="w-full h-full p-2.5 overflow-hidden text-[10px] font-mono leading-relaxed select-text"
          style={{
            backgroundColor: 'var(--theme-surface, #ffffff)',
            color: 'var(--theme-text, #1e293b)',
          }}
        >
          <div className="flex items-center justify-between gap-1 pb-1 mb-1 border-b text-[9px] font-bold uppercase tracking-wider opacity-80" style={{ borderColor: 'var(--theme-border)' }}>
            <span>{ext || 'DOC'} Preview</span>
            <span>UTF-8</span>
          </div>
          {docLoading ? (
            <div className="h-full flex items-center justify-center text-[10px] opacity-75">
              Loading preview…
            </div>
          ) : (
            <pre className="whitespace-pre-wrap break-words font-mono text-[10px] leading-snug opacity-95 line-clamp-6">
              {docPreviewText}
            </pre>
          )}
        </div>
      ) : hasImageThumbnail || hasNonVisualThumb ? (
        <img
          src={asset.thumbnailUrl}
          alt={asset.name}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          loading="lazy"
          referrerPolicy="no-referrer"
        />
      ) : (
        renderThemedFormatCard()
      )}

      {/* Embedded Thumbnail Replacement Quick Toggle for Readable Documents */}
      {isReadableDoc && (
        <div className="absolute top-1.5 right-1.5 z-20">
          <StudioTooltip
            label={showDocPreview ? 'Show Icon Thumbnail' : 'Quick Inline Document Preview'}
            placement="top"
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setLocalDocOverride(!showDocPreview);
              }}
              aria-label={showDocPreview ? 'Hide inline document preview' : 'Show inline document preview'}
              aria-pressed={showDocPreview}
              className="min-h-[28px] min-w-[28px] px-1.5 rounded-lg border shadow-sm flex items-center justify-center transition-all hover:scale-105"
              style={{
                backgroundColor: '#0F172A',
                borderColor: 'rgba(255, 255, 255, 0.25)',
                color: showDocPreview ? '#FACC15' : '#F8FAFC',
              }}
            >
              {showDocPreview ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            </button>
          </StudioTooltip>
        </div>
      )}

      {/* Persistent Video Element: renders real preview frame when enabled */}
      {isVideo && prefs.imageVideo && streamUrl && !videoError && (
        <video
          ref={videoRef}
          src={`${streamUrl}#t=0.5`}
          muted
          playsInline
          preload="metadata"
          onLoadedMetadata={(e) => {
            const dur = e.currentTarget.duration;
            if (Number.isFinite(dur) && dur > 0) {
              setDurationSec(dur);
              setVideoReady(true);
              if (isHovering) scheduleSeek(pendingPctRef.current);
            }
          }}
          onLoadedData={() => setVideoReady(true)}
          onError={() => setVideoError(true)}
          className={`absolute inset-0 w-full h-full object-cover pointer-events-none transition-opacity duration-150 ${
            videoReady && (isHovering || !hasImageThumbnail) ? 'opacity-100' : 'opacity-0'
          }`}
        />
      )}

      {/* Idle Media Play / Audio Badge */}
      {isVideo && prefs.imageVideo && !isHovering && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="w-10 h-10 rounded-full bg-black/65 backdrop-blur-xs flex items-center justify-center text-white shadow-md">
            <Play className="w-4 h-4 fill-white ml-0.5" />
          </div>
        </div>
      )}
      {isAudio && prefs.audio && !isHovering && (
        <div className="absolute bottom-2 right-2 flex items-center justify-center pointer-events-none">
          <div className="w-7 h-7 rounded-full bg-black/65 backdrop-blur-xs flex items-center justify-center text-white shadow-md">
            <Volume2 className="w-3.5 h-3.5 text-white" />
          </div>
        </div>
      )}

      {/* Active Hover Scrubber Filmstrip Bar & Real Timecode */}
      {((isVideo && prefs.imageVideo) || (isAudio && prefs.audio)) && isHovering && (
        <div className="absolute inset-x-0 bottom-1 px-2 flex flex-col gap-1 pointer-events-none z-20">
          <div className="flex justify-between items-center text-[10px] font-mono text-white bg-black/80 px-2 py-0.5 rounded-md shadow-md backdrop-blur-xs tabular-nums">
            <span>{formatTimecode(computeScrubTime(scrubPercent, durationSec))}</span>
            <span className="text-[9px] text-cyan-300 font-bold uppercase tracking-wider">
              {isVideo ? (videoReady ? 'Live Frame' : 'Loading') : 'Audio Scrub'}
            </span>
          </div>
          <div className="w-full h-1.5 bg-white/30 rounded-full overflow-hidden">
            <div
              className="h-full bg-cyan-400 transition-all duration-75"
              style={{ width: `${scrubPercent * 100}%` }}
            />
          </div>
        </div>
      )}
    </div>
  );
};
