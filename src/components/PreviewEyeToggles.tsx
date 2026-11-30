/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 3-Channel Colored Eye Preview Toggles for Grid & Thumbnail Views
 * - Purple Eye: Images & Video previews
 * - Blue Eye: Audio previews
 * - Gold Eye: Documents, Spreadsheets/CSV, Code & Text inline previews
 */

import React, { useEffect, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { StudioTooltip } from './StudioTooltip';

export interface PreviewPreferences {
  imageVideo: boolean;
  audio: boolean;
  docs: boolean;
}

const STORAGE_KEY = 'dt_preview_eye_prefs_v1';
const EVENT_NAME = 'dt:preview-prefs-changed';

const DEFAULT_PREFS: PreviewPreferences = {
  imageVideo: true,
  audio: true,
  docs: false,
};

export function loadPreviewPreferences(): PreviewPreferences {
  if (typeof window === 'undefined') return DEFAULT_PREFS;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw);
    return {
      imageVideo: parsed.imageVideo !== false,
      audio: parsed.audio !== false,
      docs: Boolean(parsed.docs),
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function savePreviewPreferences(next: PreviewPreferences): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(EVENT_NAME, { detail: next }));
  } catch {
    // Ignore storage quota errors
  }
}

export function usePreviewPreferences(): [
  PreviewPreferences,
  (key: keyof PreviewPreferences) => void
] {
  const [prefs, setPrefs] = useState<PreviewPreferences>(() => loadPreviewPreferences());

  useEffect(() => {
    const onChange = (e: Event) => {
      const detail = (e as CustomEvent<PreviewPreferences>).detail;
      if (detail) setPrefs(detail);
    };
    window.addEventListener(EVENT_NAME, onChange);
    return () => window.removeEventListener(EVENT_NAME, onChange);
  }, []);

  const toggle = (key: keyof PreviewPreferences) => {
    const next: PreviewPreferences = { ...prefs, [key]: !prefs[key] };
    setPrefs(next);
    savePreviewPreferences(next);
  };

  return [prefs, toggle];
}

interface PreviewEyeTogglesProps {
  className?: string;
}

export const PreviewEyeToggles: React.FC<PreviewEyeTogglesProps> = ({ className = '' }) => {
  const [prefs, toggle] = usePreviewPreferences();

  const items: Array<{
    key: keyof PreviewPreferences;
    label: string;
    activeClass: string;
    inactiveClass: string;
  }> = [
    {
      key: 'imageVideo',
      label: prefs.imageVideo
        ? 'Images & Video Previews: ON (click to hide)'
        : 'Images & Video Previews: OFF (click to show)',
      activeClass:
        'bg-purple-600/15 text-purple-700 dark:text-purple-300 border-purple-500/50 hover:bg-purple-600/25',
      inactiveClass:
        'bg-transparent text-slate-600 dark:text-slate-300 border-purple-500/25 opacity-75 hover:opacity-100',
    },
    {
      key: 'audio',
      label: prefs.audio
        ? 'Audio Previews: ON (click to hide)'
        : 'Audio Previews: OFF (click to show)',
      activeClass:
        'bg-sky-600/15 text-sky-700 dark:text-sky-300 border-sky-500/50 hover:bg-sky-600/25',
      inactiveClass:
        'bg-transparent text-slate-600 dark:text-slate-300 border-sky-500/25 opacity-75 hover:opacity-100',
    },
    {
      key: 'docs',
      label: prefs.docs
        ? 'Document, CSV & Code Inline Previews: ON (click to hide)'
        : 'Document, CSV & Code Inline Previews: OFF (click to show)',
      activeClass:
        'bg-amber-500/20 text-amber-800 dark:text-amber-300 border-amber-500/60 hover:bg-amber-500/30',
      inactiveClass:
        'bg-transparent text-slate-600 dark:text-slate-300 border-amber-500/25 opacity-75 hover:opacity-100',
    },
  ];

  return (
    <div
      className={`group/eyes inline-flex items-center gap-1 p-0.5 rounded-xl border transition-all ${className}`}
      style={{
        backgroundColor: 'var(--theme-surface)',
        borderColor: 'var(--theme-border)',
      }}
      role="group"
      aria-label="Preview Visibility Toggles"
    >
      {items.map((item) => {
        const isOn = prefs[item.key];
        return (
          <StudioTooltip key={item.key} label={item.label} placement="bottom">
            <button
              type="button"
              onClick={() => toggle(item.key)}
              aria-pressed={isOn}
              aria-label={item.label}
              className={`min-h-[30px] min-w-[30px] px-1.5 rounded-lg border flex items-center justify-center transition-all ${
                isOn ? item.activeClass : item.inactiveClass
              }`}
            >
              {isOn ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            </button>
          </StudioTooltip>
        );
      })}
    </div>
  );
};
