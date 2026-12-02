/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Help & FAQ Modal (with Pollux Walkthroughs & Policy Tabs)
 * Searchable in-app reference for Feature Walkthroughs, FAQ, Glossary, Use Cases,
 * Privacy Policy, Data Policy & Access, Security Policy, and Terms of Service.
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Search,
  X,
  Sparkles,
  HelpCircle,
  BookMarked,
  Briefcase,
  ShieldCheck,
  Database,
  Lock,
  FileText,
  ExternalLink,
  Home,
} from 'lucide-react';
import {
  CodexCategory,
  CodexTopicId,
  searchCodexEntries,
} from '../services/codexContent';
import { getPolluxPortraitUrl } from '../services/polluxTourAgent';
import { useTranslation } from '../i18n';

export type HelpTabId = CodexCategory | 'all' | 'privacy' | 'data' | 'security' | 'tos';

interface CodexModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTopicId?: CodexTopicId | null;
  initialTab?: HelpTabId | null;
  onOpenWelcomeSplash?: () => void;
  onStartLiveWalkthrough?: () => void;
}

const POLICY_TABS = new Set<HelpTabId>(['privacy', 'data', 'security', 'tos']);

export const CodexModal: React.FC<CodexModalProps> = ({
  isOpen,
  onClose,
  initialTopicId,
  initialTab,
  onOpenWelcomeSplash,
  onStartLiveWalkthrough,
}) => {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<HelpTabId>('all');
  const [query, setQuery] = useState('');

  const tabs: Array<{ id: HelpTabId; label: string; icon: React.ReactNode }> = [
    { id: 'all', label: t('help.allTopics'), icon: <BookOpen className="w-3.5 h-3.5" /> },
    { id: 'walkthroughs', label: t('help.walkthroughs'), icon: <Sparkles className="w-3.5 h-3.5" /> },
    { id: 'faq', label: 'FAQ', icon: <HelpCircle className="w-3.5 h-3.5" /> },
    { id: 'glossary', label: t('help.glossary'), icon: <BookMarked className="w-3.5 h-3.5" /> },
    { id: 'use-cases', label: t('help.useCases'), icon: <Briefcase className="w-3.5 h-3.5" /> },
    { id: 'privacy', label: t('help.privacyPolicy'), icon: <ShieldCheck className="w-3.5 h-3.5 text-[#52B197]" /> },
    { id: 'data', label: t('help.dataPolicy'), icon: <Database className="w-3.5 h-3.5 text-[#1074B1]" /> },
    { id: 'security', label: t('help.securityPolicy'), icon: <Lock className="w-3.5 h-3.5 text-[#BEBF61]" /> },
    { id: 'tos', label: t('help.termsOfService'), icon: <FileText className="w-3.5 h-3.5 text-[#A61B7A]" /> },
  ];

  useEffect(() => {
    if (!isOpen) return;
    if (initialTab) {
      setActiveTab(initialTab);
      setQuery('');
    } else if (initialTopicId) {
      setActiveTab('all');
      setQuery('');
    }
  }, [isOpen, initialTopicId, initialTab]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const isPolicyTab = POLICY_TABS.has(activeTab);
  const entries = useMemo(
    () => (isPolicyTab ? [] : searchCodexEntries(query, activeTab as CodexCategory | 'all')),
    [query, activeTab, isPolicyTab]
  );

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="codex-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[88vh] rounded-3xl border shadow-2xl flex flex-col overflow-hidden dt-drawer-enter theme-card"
        style={{
          backgroundColor: 'var(--theme-surface)',
          borderColor: 'var(--theme-border)',
          color: 'var(--theme-text)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b flex items-center justify-between gap-3" style={{ borderColor: 'var(--theme-border)' }}>
          <div className="flex items-center gap-3">
            <div className="relative shrink-0">
              <img
                src={getPolluxPortraitUrl()}
                alt="Pollux — Help & Walkthrough Guide"
                className="w-14 h-14 object-contain overflow-visible shrink-0 drop-shadow-md"
              />
              <img
                src="/logo.svg"
                alt="Drive Therapy"
                className="w-5 h-5 rounded-md shadow-sm absolute -bottom-0.5 -right-0.5 bg-[#101C31] p-0.5 border border-slate-700"
              />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 id="codex-modal-title" className="text-base font-bold">
                  {t('help.title')} · Pollux Walkthroughs
                </h2>
              </div>
              <p className="text-xs text-hint-inline">
                {t('help.subtitle')}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {onStartLiveWalkthrough && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onStartLiveWalkthrough();
                }}
                className="min-h-[44px] px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
                title="Launch Castor’s interactive step-by-step walkthrough (waits for OAuth, Drive, Photos Picker & Export)"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Castor Live Walkthrough</span>
              </button>
            )}
            {onOpenWelcomeSplash && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenWelcomeSplash();
                }}
                className="min-h-[38px] px-3 rounded-xl border border-[#1074B1]/40 bg-[#1074B1]/10 hover:bg-[#1074B1]/20 text-[#1074B1] dark:text-[#67b7e6] text-xs font-bold flex items-center gap-1.5 transition-colors"
                title="Reopen the Welcome & Quick Start Screen"
              >
                <Home className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Welcome Screen</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label={t('common.close')}
              className="min-h-[44px] min-w-[44px] rounded-xl hover:bg-black/5 dark:hover:bg-white/10 flex items-center justify-center"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Search + Category & Policy Tabs */}
        <div className="px-6 pt-4 pb-3 border-b space-y-3" style={{ borderColor: 'var(--theme-border)' }}>
          {!isPolicyTab && (
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 opacity-75" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t('help.searchPlaceholder')}
                className="w-full min-h-[40px] pl-9 pr-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-xs"
              />
            </div>
          )}
          <div className="flex flex-wrap gap-1.5">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[36px] px-3 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors ${
                  activeTab === tab.id
                    ? 'bg-[#1074B1] text-white'
                    : 'bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Body Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-3">
          {activeTab === 'privacy' ? (
            <div className="space-y-4 text-xs leading-relaxed">
              <div className="p-4 rounded-2xl border border-[#52B197]/40 bg-[#52B197]/10">
                <h3 className="text-sm font-bold flex items-center gap-2 text-[#1f6b56] dark:text-[#8ee1cc]">
                  <ShieldCheck className="w-4 h-4" />
                  Google API Services User Data Policy (Limited Use Compliance)
                </h3>
                <p className="mt-1.5 opacity-90">
                  Drive Therapy&apos;s use and transfer to any other app of information received from Google APIs adheres strictly to the{' '}
                  <a
                    href="https://developers.google.com/terms/api-services-user-data-policy"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline font-semibold text-[#1074B1] dark:text-sky-300"
                  >
                    Google API Services User Data Policy
                  </a>
                  , including the Limited Use requirements.
                </p>
              </div>

              <div className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 space-y-2">
                <h4 className="text-sm font-bold">1. Local-First Privacy &amp; Zero Telemetry</h4>
                <ul className="list-disc pl-5 space-y-1 opacity-85">
                  <li>Curation picks, rejects, star ratings, face labels, and LUT edits are stored locally in your browser&apos;s IndexedDB (<code>drive_therapy_catalog_v2</code>).</li>
                  <li>Drive Therapy never sells, rents, transfers to ad brokers, or trains foundational AI models on your Google Drive or local media.</li>
                  <li>Local folders mounted in the browser stay 100% on your device (0 MB uploaded).</li>
                </ul>
              </div>

              <div className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 space-y-2">
                <h4 className="text-sm font-bold">2. Revocation &amp; Zero-Residue Deletion</h4>
                <p className="opacity-85">
                  Sign out at any time from the header account menu, or run <strong>Storage Settings → Factory Reset</strong> to revoke tokens, clear IndexedDB caches, and wipe local session state.
                </p>
                <a
                  href="./privacy.html"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1074B1] dark:text-sky-300 hover:underline pt-1"
                >
                  <span>Open Full Privacy Policy Page</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          ) : activeTab === 'data' ? (
            <div className="space-y-4 text-xs leading-relaxed">
              <div className="p-4 rounded-2xl border border-[#1074B1]/40 bg-[#1074B1]/10">
                <h3 className="text-sm font-bold flex items-center gap-2 text-[#1074B1] dark:text-sky-300">
                  <Database className="w-4 h-4" />
                  Data Policy &amp; Requested Google OAuth Access
                </h3>
                <p className="mt-1.5 opacity-90">
                  Drive Therapy follows Sacred Non-Destructive Integrity: original cloud and local files are never overwritten or deleted without explicit affirmative user confirmation.
                </p>
              </div>

              <div className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 space-y-2">
                <h4 className="text-sm font-bold">Requested Google Scopes &amp; Exact Purpose</h4>
                <ul className="list-disc pl-5 space-y-1.5 opacity-85">
                  <li><code>openid</code>, <code>userinfo.email</code>, <code>userinfo.profile</code>: Display your active account name, email, and avatar in the studio header and multi-account switcher.</li>
                  <li><code>drive.readonly</code>: Index your Drive folders and stream image, RAW, video, and audio previews directly to your browser.</li>
                  <li><code>drive.file</code>: Save user-initiated non-destructive sidecars (e.g., <code>.xmp</code> ratings) or edited exports only when explicitly confirmed by you.</li>
                  <li><code>photospicker.mediaitems.readonly</code>: Import photos you explicitly select inside the Google Photos Picker.</li>
                </ul>
              </div>

              <div className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 space-y-2">
                <h4 className="text-sm font-bold">Per-User Cache Isolation</h4>
                <p className="opacity-85">
                  Cached metadata and music libraries (<code>music_library_cache_v1</code>) are strictly scoped to your signed-in account email and cleared immediately upon sign-out.
                </p>
              </div>
            </div>
          ) : activeTab === 'security' ? (
            <div className="space-y-4 text-xs leading-relaxed">
              <div className="p-4 rounded-2xl border border-[#BEBF61]/40 bg-[#BEBF61]/10">
                <h3 className="text-sm font-bold flex items-center gap-2 text-[#8a8b29] dark:text-[#dcdd7a]">
                  <Lock className="w-4 h-4" />
                  Security Architecture &amp; Safeguards
                </h3>
                <p className="mt-1.5 opacity-90">
                  Every authentication flow, file stream, and AI integration is designed for strict isolation and zero credential leakage.
                </p>
              </div>

              <div className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 space-y-2">
                <h4 className="text-sm font-bold">Authentication &amp; Transport Security</h4>
                <ul className="list-disc pl-5 space-y-1.5 opacity-85">
                  <li><strong>OAuth 2.0 PKCE + State Verification:</strong> Prevents CSRF and authorization code interception; static web sessions stay isolated to ephemeral browser <code>sessionStorage</code>.</li>
                  <li><strong>Local Host Vault (Self-Hosted / Desktop):</strong> Uses AES-256-GCM encrypted session storage with <code>HttpOnly; SameSite=Lax</code> cookies and strict loopback-only guards on <code>/api/fs/*</code>.</li>
                  <li><strong>4-Tier Offline Malware Scanner:</strong> Inspects EICAR signatures, spoofed PE/ELF executables, PDF JavaScript payloads, and SVG XSS locally without uploading files.</li>
                  <li><strong>SSRF Protection:</strong> Outbound URL fetches validate host allowlists and block private/link-local metadata IPs.</li>
                </ul>
              </div>
            </div>
          ) : activeTab === 'tos' ? (
            <div className="space-y-4 text-xs leading-relaxed">
              <div className="p-4 rounded-2xl border border-[#A61B7A]/40 bg-[#A61B7A]/10">
                <h3 className="text-sm font-bold flex items-center gap-2 text-[#A61B7A] dark:text-[#f485d1]">
                  <FileText className="w-4 h-4" />
                  Terms of Service (AGPL-3.0-or-later)
                </h3>
                <p className="mt-1.5 opacity-90">
                  Drive Therapy is free, open-source software licensed under the GNU Affero General Public License v3.0 or later (<code>AGPL-3.0-or-later</code>).
                </p>
              </div>

              <div className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 space-y-2">
                <h4 className="text-sm font-bold">Key Terms &amp; Responsibilities</h4>
                <ul className="list-disc pl-5 space-y-1.5 opacity-85">
                  <li><strong>Your Content &amp; Ownership:</strong> You retain 100% ownership and copyright over all media, metadata, and exports processed in Drive Therapy.</li>
                  <li><strong>Google API Compliance:</strong> Use of Google Drive and Google Photos features is subject to your Google Account terms and API quotas.</li>
                  <li><strong>Non-Destructive Guarantee &amp; Disclaimer:</strong> Drive Therapy is engineered to avoid mutating original files; the software is provided &quot;AS IS&quot; without warranty of any kind as specified in AGPL-3.0.</li>
                </ul>
                <a
                  href="./terms.html"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1074B1] dark:text-sky-300 hover:underline pt-1"
                >
                  <span>Open Full Terms of Service Page</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          ) : entries.length === 0 ? (
            <div className="text-center py-12 text-xs text-hint-inline">
              No Help &amp; FAQ entries matched &quot;{query}&quot;.
            </div>
          ) : (
            entries.map((entry) => {
              const isHighlighted = initialTopicId && entry.topicId === initialTopicId;
              return (
                <article
                  key={entry.id}
                  className={`p-4 rounded-2xl border transition-colors ${
                    isHighlighted
                      ? 'border-[#52B197] bg-[#52B197]/10 ring-2 ring-[#52B197]/30'
                      : 'border-slate-200/80 dark:border-slate-800'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-bold">{entry.title}</h3>
                    <div className="flex items-center gap-1.5">
                      {entry.shortcut && (
                        <span className="px-2 py-0.5 rounded-md bg-black/5 dark:bg-white/10 font-mono text-[10px] font-bold">
                          {entry.shortcut}
                        </span>
                      )}
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-[#1074B1]/10 text-[#1074B1]">
                        {entry.category}
                      </span>
                    </div>
                  </div>
                  <p className="text-xs mt-1.5 opacity-90 leading-relaxed">{entry.summary}</p>
                  {entry.bullets.length > 0 && (
                    <ul className="mt-2 space-y-1 text-xs opacity-80 list-disc pl-5">
                      {entry.bullets.map((b, idx) => (
                        <li key={idx}>{b}</li>
                      ))}
                    </ul>
                  )}
                </article>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
