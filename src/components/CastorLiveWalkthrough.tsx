/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Castor Live Guided Walkthrough (CastorLiveWalkthrough.tsx)
 * Non-blocking floating companion guide launchable from the Help section:
 * - Walks step-by-step through Sign-In / OAuth consent, Cloud Drive (drive.readonly),
 *   Non-Destructive Culling & Media Player, Google Photos Picker (photospicker.mediaitems.readonly),
 *   and Export to Drive (drive.file).
 * - Automatically waits for Google OAuth to complete before advancing from Step 1 -> Step 2.
 * - Uses Castor's reactive expression sprites from castorAgent.ts.
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Cloud,
  Film,
  Image as ImageIcon,
  UploadCloud,
  Minimize2,
  Maximize2,
  Sparkles,
  ExternalLink,
  RotateCcw,
} from 'lucide-react';
import {
  CastorExpressionId,
  getCastorSpriteUrl,
  loadCastorConfig,
} from '../services/castorAgent';
import { ViewMode } from '../types';

export interface CastorWalkthroughStep {
  id: string;
  title: string;
  scopeBadge?: string;
  expression: CastorExpressionId;
  castorLine: string;
  checklistHint: string;
  targetMode?: ViewMode;
  waitsForOAuth?: boolean;
}

export const CASTOR_WALKTHROUGH_STEPS: CastorWalkthroughStep[] = [
  {
    id: 'oauth-signin',
    title: 'Connect Your Google Account',
    scopeBadge: 'OAuth 2.0 Consent',
    expression: '03_Confident',
    castorLine:
      'Let’s connect Google Drive first! Click "Sign in with Google" below. On Google’s consent screen, click "Show all services" so every requested scope is clearly visible. I’ll wait right here until OAuth finishes!',
    checklistHint: 'Waiting for Google OAuth sign-in to complete…',
    waitsForOAuth: true,
  },
  {
    id: 'drive-readonly',
    title: 'Browse Existing Google Drive Folders',
    scopeBadge: 'drive.readonly',
    expression: '15_Curious',
    castorLine:
      'Awesome — you’re signed in! Now we’re browsing your existing Google Drive folders using drive.readonly. Narrower drive.file cannot see files you didn’t create with this app. Try Quick Scan or open a folder!',
    checklistHint: 'Demonstrate browsing/scanning existing Drive photos, videos, or audio.',
    targetMode: 'drive-browser',
  },
  {
    id: 'culling-and-player',
    title: 'Non-Destructive Culling & Media Streaming',
    scopeBadge: 'drive.readonly',
    expression: '02_Happy',
    castorLine:
      'Now let’s showcase why existing file access matters: inspect or rate photos in Speed Culling, or open the Media Player to stream your existing Drive audio & video files. All ratings stay safe in local IndexedDB!',
    checklistHint: 'Open Speed Culling or Media Player to preview & stream existing Drive media.',
    targetMode: 'culling',
  },
  {
    id: 'photos-picker',
    title: 'Import via Google Photos Picker',
    scopeBadge: 'photospicker.mediaitems.readonly',
    expression: '04_Relieved',
    castorLine:
      'Next, let’s demonstrate Google Photos Picker (photospicker.mediaitems.readonly). Click "Open Google Photos Picker" in this view, choose 1–2 photos in Google’s Picker window, and import them cleanly.',
    checklistHint: 'Launch Google Photos Picker, select photos, and view them imported.',
    targetMode: 'google-photos',
  },
  {
    id: 'drive-file-export',
    title: 'Export to Google Drive & Verify Source',
    scopeBadge: 'drive.file',
    expression: '07_Proud',
    castorLine:
      'Finally, let’s demonstrate drive.file! Export a curated HTML portfolio, XMP sidecar, or edited copy back to Google Drive, then open drive.google.com in a tab to show the newly created file in your account.',
    checklistHint: 'Save/export a file to Drive and show it in drive.google.com.',
    targetMode: 'portfolio',
  },
  {
    id: 'complete',
    title: 'Walkthrough Complete!',
    scopeBadge: 'All Scopes Verified',
    expression: '06_Excited',
    castorLine:
      'Stellar run! We demonstrated the expanded OAuth consent screen, drive.readonly browsing/streaming, photospicker.mediaitems.readonly import, and drive.file export in one clean flow.',
    checklistHint: 'You can now stop your screen recording or restart the tour anytime.',
  },
];

interface CastorLiveWalkthroughProps {
  isOpen: boolean;
  onClose: () => void;
  isAuthenticated: boolean;
  userEmail?: string | null;
  onSignIn: () => void;
  onNavigateMode: (mode: ViewMode) => void;
  onOpenMusicPlayer: () => void;
  onOpenBatchExport: () => void;
}

export const CastorLiveWalkthrough: React.FC<CastorLiveWalkthroughProps> = ({
  isOpen,
  onClose,
  isAuthenticated,
  userEmail,
  onSignIn,
  onNavigateMode,
  onOpenMusicPlayer,
  onOpenBatchExport,
}) => {
  const [stepIndex, setStepIndex] = useState(0);
  const [isMinimized, setIsMinimized] = useState(false);
  const prevAuthRef = useRef(isAuthenticated);
  const config = loadCastorConfig();

  const step = CASTOR_WALKTHROUGH_STEPS[stepIndex] || CASTOR_WALKTHROUGH_STEPS[0];

  // Auto-advance from Step 1 (OAuth) to Step 2 as soon as authentication succeeds
  useEffect(() => {
    const wasAuthed = prevAuthRef.current;
    prevAuthRef.current = isAuthenticated;
    if (isOpen && !wasAuthed && isAuthenticated && step.waitsForOAuth) {
      const timer = setTimeout(() => {
        setStepIndex(1);
        onNavigateMode('drive-browser');
      }, 650);
      return () => clearTimeout(timer);
    }
  }, [isOpen, isAuthenticated, step.waitsForOAuth, onNavigateMode]);

  // Navigate to the step's target studio view when advancing
  const goToStep = (nextIdx: number) => {
    const bounded = Math.max(0, Math.min(CASTOR_WALKTHROUGH_STEPS.length - 1, nextIdx));
    setStepIndex(bounded);
    const nextStep = CASTOR_WALKTHROUGH_STEPS[bounded];
    if (nextStep?.targetMode) {
      onNavigateMode(nextStep.targetMode);
    }
  };

  if (!isOpen) return null;

  if (isMinimized) {
    return (
      <div className="fixed bottom-16 right-4 z-[9990]">
        <button
          type="button"
          onClick={() => setIsMinimized(false)}
          className="min-h-[44px] px-4 py-2 rounded-2xl border shadow-2xl flex items-center gap-2.5 text-xs font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
          style={{
            backgroundColor: 'var(--theme-surface)',
            borderColor: 'var(--theme-accent, #1074B1)',
            color: 'var(--theme-text)',
          }}
        >
          <img
            src={getCastorSpriteUrl(config.outfitId, step.expression)}
            alt="Castor"
            className="w-7 h-7 object-contain"
          />
          <span>
            Castor Walkthrough ({stepIndex + 1}/{CASTOR_WALKTHROUGH_STEPS.length})
          </span>
          <Maximize2 className="w-3.5 h-3.5 opacity-75" />
        </button>
      </div>
    );
  }

  return (
    <aside
      aria-label="Castor Live Guided Walkthrough"
      className="fixed bottom-16 right-4 z-[9990] w-[calc(100vw-2rem)] max-w-md rounded-3xl border shadow-2xl overflow-hidden backdrop-blur-md"
      style={{
        backgroundColor: 'var(--theme-surface)',
        borderColor: 'var(--theme-accent, #1074B1)',
        color: 'var(--theme-text)',
      }}
    >
      {/* Header */}
      <div
        className="px-4 py-3 border-b flex items-center justify-between gap-2"
        style={{
          backgroundColor: 'var(--theme-surface-deep, rgba(0,0,0,0.08))',
          borderColor: 'var(--theme-border)',
        }}
      >
        <div className="flex items-center gap-2 min-w-0">
          <Sparkles className="w-4 h-4 shrink-0" style={{ color: 'var(--theme-accent, #1074B1)' }} />
          <span className="text-xs font-extrabold truncate">Castor Live Walkthrough</span>
          <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-black/10 dark:bg-white/10 tabular-nums shrink-0">
            {stepIndex + 1} / {CASTOR_WALKTHROUGH_STEPS.length}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setIsMinimized(true)}
            aria-label="Minimize walkthrough"
            title="Minimize"
            className="min-h-[36px] min-w-[36px] rounded-xl flex items-center justify-center hover:bg-black/10 dark:hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
          >
            <Minimize2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close walkthrough"
            title="Close"
            className="min-h-[36px] min-w-[36px] rounded-xl flex items-center justify-center hover:bg-black/10 dark:hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Body with Castor Portrait + Guidance */}
      <div className="p-4 space-y-3">
        <div className="flex items-start gap-3">
          <img
            src={getCastorSpriteUrl(config.outfitId, step.expression)}
            alt="Castor Guide"
            className="w-20 h-20 object-contain shrink-0 drop-shadow-md rounded-2xl bg-black/5 dark:bg-white/5 p-1"
          />
          <div className="min-w-0 flex-1 space-y-1">
            {step.scopeBadge && (
              <span
                className="inline-block text-[10px] font-mono font-bold px-2 py-0.5 rounded-full text-white"
                style={{ backgroundColor: 'var(--theme-accent, #1074B1)' }}
              >
                {step.scopeBadge}
              </span>
            )}
            <h3 className="text-sm font-extrabold leading-snug">{step.title}</h3>
            <p className="text-xs leading-relaxed opacity-85">{step.castorLine}</p>
          </div>
        </div>

        {/* Live Status / Hint */}
        <div
          className="px-3 py-2 rounded-xl border text-[11px] flex items-center gap-2"
          style={{
            backgroundColor: 'var(--theme-surface-deep, rgba(0,0,0,0.05))',
            borderColor: 'var(--theme-border)',
          }}
        >
          {step.waitsForOAuth && isAuthenticated ? (
            <>
              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
              <span className="font-semibold text-emerald-600 dark:text-emerald-400 truncate">
                Signed in as {userEmail || 'Google User'} — advancing…
              </span>
            </>
          ) : (
            <span className="opacity-80">{step.checklistHint}</span>
          )}
        </div>

        {/* Step-Specific Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          {step.id === 'oauth-signin' && (
            <button
              type="button"
              onClick={onSignIn}
              className="min-h-[44px] px-4 rounded-xl text-white text-xs font-bold flex items-center gap-2 shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              style={{ backgroundColor: 'var(--theme-accent, #1074B1)' }}
            >
              <Cloud className="w-4 h-4" />
              <span>{isAuthenticated ? 'Switch / Re-Sign In with Google' : 'Sign in with Google'}</span>
            </button>
          )}

          {step.id === 'drive-readonly' && (
            <button
              type="button"
              onClick={() => onNavigateMode('drive-browser')}
              className="min-h-[44px] px-3.5 rounded-xl text-white text-xs font-bold flex items-center gap-1.5 shadow-sm"
              style={{ backgroundColor: 'var(--theme-accent, #1074B1)' }}
            >
              <Cloud className="w-4 h-4" />
              <span>Open Cloud Drive</span>
            </button>
          )}

          {step.id === 'culling-and-player' && (
            <>
              <button
                type="button"
                onClick={() => onNavigateMode('culling')}
                className="min-h-[44px] px-3.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 hover:bg-black/5 dark:hover:bg-white/10"
                style={{ borderColor: 'var(--theme-border)' }}
              >
                <ImageIcon className="w-4 h-4 text-sky-500" />
                <span>Speed Culling</span>
              </button>
              <button
                type="button"
                onClick={onOpenMusicPlayer}
                className="min-h-[44px] px-3.5 rounded-xl text-white text-xs font-bold flex items-center gap-1.5 shadow-sm"
                style={{ backgroundColor: 'var(--theme-accent, #1074B1)' }}
              >
                <Film className="w-4 h-4" />
                <span>Open Media Player</span>
              </button>
            </>
          )}

          {step.id === 'photos-picker' && (
            <button
              type="button"
              onClick={() => onNavigateMode('google-photos')}
              className="min-h-[44px] px-3.5 rounded-xl text-white text-xs font-bold flex items-center gap-1.5 shadow-sm"
              style={{ backgroundColor: 'var(--theme-accent, #1074B1)' }}
            >
              <ImageIcon className="w-4 h-4" />
              <span>Go to Google Photos</span>
            </button>
          )}

          {step.id === 'drive-file-export' && (
            <>
              <button
                type="button"
                onClick={onOpenBatchExport}
                className="min-h-[44px] px-3.5 rounded-xl text-white text-xs font-bold flex items-center gap-1.5 shadow-sm"
                style={{ backgroundColor: 'var(--theme-accent, #1074B1)' }}
              >
                <UploadCloud className="w-4 h-4" />
                <span>Open Export Studio</span>
              </button>
              <a
                href="https://drive.google.com"
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] px-3.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 hover:bg-black/5 dark:hover:bg-white/10"
                style={{ borderColor: 'var(--theme-border)' }}
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Open drive.google.com</span>
              </a>
            </>
          )}

          {step.id === 'complete' && (
            <button
              type="button"
              onClick={() => goToStep(0)}
              className="min-h-[44px] px-3.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 hover:bg-black/5 dark:hover:bg-white/10"
              style={{ borderColor: 'var(--theme-border)' }}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Restart Walkthrough</span>
            </button>
          )}
        </div>

        {/* Step Navigation Footer */}
        <div className="pt-2 border-t flex items-center justify-between gap-2" style={{ borderColor: 'var(--theme-border)' }}>
          <button
            type="button"
            onClick={() => goToStep(stepIndex - 1)}
            disabled={stepIndex === 0}
            className="min-h-[44px] px-3 rounded-xl border text-xs font-bold flex items-center gap-1 disabled:opacity-40 hover:bg-black/5 dark:hover:bg-white/10"
            style={{ borderColor: 'var(--theme-border)' }}
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Back</span>
          </button>

          {stepIndex < CASTOR_WALKTHROUGH_STEPS.length - 1 ? (
            <button
              type="button"
              onClick={() => goToStep(stepIndex + 1)}
              className="min-h-[44px] px-4 rounded-xl border text-xs font-bold flex items-center gap-1 hover:bg-black/5 dark:hover:bg-white/10"
              style={{ borderColor: 'var(--theme-border)' }}
            >
              <span>{step.waitsForOAuth && !isAuthenticated ? 'Skip to Next' : 'Next Step'}</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Finish</span>
            </button>
          )}
        </div>
      </div>
    </aside>
  );
};
