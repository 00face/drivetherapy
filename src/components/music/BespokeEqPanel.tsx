/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Bespoke 10-Band Hardware Equalizer Panel (BespokeEqPanel.tsx)
 * - 10 Web Audio API frequency bands (32Hz to 16kHz) + Preamp (-12..+12 dB)
 * - Live smooth SVG frequency-response curve colored by active theme accent
 * - Curated presets (Studio Flat, Warm Vinyl, Deep Bass, Vocal Clarity, Sound Flower, Late Night)
 * - A/B Bypass toggle & persistent localStorage state
 */

import React, { useState, useEffect, useMemo } from 'react';
import { Sliders, RotateCcw, Power } from 'lucide-react';
import {
  universalMediaPlayer,
  EQ_BAND_FREQUENCIES,
  EQ_PRESETS,
} from '../../services/universalMediaPlayerEngine';

const EQ_STORAGE_KEY = 'dt_bespoke_eq_v1';

interface SavedEqState {
  bands: number[];
  preampDb: number;
  bypassed: boolean;
  presetId: string;
}

function formatFreq(hz: number): string {
  return hz >= 1000 ? `${hz / 1000}kHz` : `${hz}Hz`;
}

export const BespokeEqPanel: React.FC = () => {
  const [eqState, setEqState] = useState<SavedEqState>(() => {
    try {
      const raw = localStorage.getItem(EQ_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.bands) && parsed.bands.length === 10) {
          return {
            bands: parsed.bands.map((v: any) => Number(v) || 0),
            preampDb: Number(parsed.preampDb) || 0,
            bypassed: Boolean(parsed.bypassed),
            presetId: typeof parsed.presetId === 'string' ? parsed.presetId : 'custom',
          };
        }
      }
    } catch {
      // ignore storage failure
    }
    return {
      bands: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      preampDb: 0,
      bypassed: false,
      presetId: 'flat',
    };
  });

  useEffect(() => {
    universalMediaPlayer.setBandEq(eqState.bands, eqState.preampDb, eqState.bypassed);
    try {
      localStorage.setItem(EQ_STORAGE_KEY, JSON.stringify(eqState));
    } catch {
      // ignore
    }
  }, [eqState]);

  const svgPath = useMemo(() => {
    const w = 600;
    const h = 110;
    const padX = 24;
    const usableW = w - padX * 2;
    const pts = eqState.bands.map((db, idx) => {
      const x = padX + (idx / (eqState.bands.length - 1)) * usableW;
      const norm = (12 - (eqState.bypassed ? 0 : db)) / 24;
      const y = 12 + norm * (h - 24);
      return { x, y };
    });

    if (pts.length === 0) return '';
    let d = `M ${pts[0].x} ${pts[0].y}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const curr = pts[i];
      const next = pts[i + 1];
      const cx = (curr.x + next.x) / 2;
      d += ` Q ${curr.x} ${curr.y}, ${cx} ${(curr.y + next.y) / 2}`;
    }
    const last = pts[pts.length - 1];
    d += ` T ${last.x} ${last.y}`;
    return d;
  }, [eqState.bands, eqState.bypassed]);

  const applyPreset = (presetId: string) => {
    const found = EQ_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    setEqState({
      bands: [...found.bands],
      preampDb: found.preampDb,
      bypassed: false,
      presetId: found.id,
    });
  };

  return (
    <div
      className="w-full p-4 rounded-2xl border space-y-3.5 shadow-inner"
      style={{
        backgroundColor: 'var(--theme-surface-deep, rgba(16, 20, 28, 0.7))',
        borderColor: 'var(--theme-border)',
      }}
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sliders className="w-4 h-4" style={{ color: 'var(--theme-accent, #FF7A2F)' }} />
          <span className="text-xs font-extrabold tracking-tight">
            Bespoke 10-Band Studio EQ
          </span>
          <span className="text-[10px] font-mono opacity-65 tabular-nums">
            Preamp: {eqState.preampDb > 0 ? `+${eqState.preampDb}` : eqState.preampDb} dB
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setEqState((prev) => ({ ...prev, bypassed: !prev.bypassed }))}
            className={`min-h-[36px] px-2.5 rounded-xl border text-[11px] font-bold flex items-center gap-1.5 transition-colors ${
              !eqState.bypassed ? 'text-white shadow-xs' : 'opacity-65'
            }`}
            style={{
              backgroundColor: !eqState.bypassed ? 'var(--theme-accent, #FF7A2F)' : 'transparent',
              borderColor: !eqState.bypassed ? 'var(--theme-accent, #FF7A2F)' : 'var(--theme-border)',
            }}
            title="Toggle EQ Bypass (A/B)"
          >
            <Power className="w-3.5 h-3.5" />
            <span>{eqState.bypassed ? 'Bypassed' : 'Active'}</span>
          </button>

          <button
            type="button"
            onClick={() => applyPreset('flat')}
            className="min-h-[36px] px-2.5 rounded-xl border text-[11px] font-semibold flex items-center gap-1 hover:bg-black/10 dark:hover:bg-white/10"
            style={{ borderColor: 'var(--theme-border)' }}
            title="Reset all bands to 0 dB"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Flat</span>
          </button>
        </div>
      </div>

      {/* Preset Pills */}
      <div className="flex items-center gap-1.5 flex-wrap">
        {EQ_PRESETS.map((preset) => {
          const active = eqState.presetId === preset.id && !eqState.bypassed;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => applyPreset(preset.id)}
              className={`min-h-[34px] px-3 rounded-full border text-[11px] font-bold transition-all ${
                active ? 'text-white shadow-xs' : 'opacity-75 hover:opacity-100'
              }`}
              style={{
                backgroundColor: active ? 'var(--theme-accent, #FF7A2F)' : 'var(--theme-surface)',
                borderColor: active ? 'var(--theme-accent, #FF7A2F)' : 'var(--theme-border)',
              }}
            >
              {preset.label}
            </button>
          );
        })}
      </div>

      {/* Live SVG Frequency Curve + 10 Vertical Band Faders + Preamp */}
      <div className="relative rounded-xl border p-3 overflow-x-auto" style={{ borderColor: 'var(--theme-border)' }}>
        <svg
          viewBox="0 0 600 110"
          className="w-full h-16 pointer-events-none opacity-80"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <line x1="20" y1="55" x2="580" y2="55" stroke="currentColor" strokeOpacity="0.15" strokeDasharray="4 4" />
          <path
            d={svgPath}
            fill="none"
            stroke="var(--theme-accent, #FF7A2F)"
            strokeWidth="3"
            strokeLinecap="round"
          />
        </svg>

        <div className="grid grid-cols-11 gap-2 items-end pt-1 min-w-[540px]">
          {/* Preamp Column */}
          <div className="flex flex-col items-center gap-1 border-r pr-2" style={{ borderColor: 'var(--theme-border)' }}>
            <span className="text-[10px] font-bold opacity-80">PRE</span>
            <input
              type="range"
              min="-12"
              max="12"
              step="0.5"
              value={eqState.preampDb}
              onChange={(e) =>
                setEqState((prev) => ({
                  ...prev,
                  preampDb: parseFloat(e.target.value),
                  presetId: 'custom',
                }))
              }
              aria-label="Preamp gain dB"
              className="w-14 h-2 cursor-pointer"
              style={{ accentColor: 'var(--theme-accent, #FF7A2F)' }}
            />
            <span className="text-[10px] font-mono tabular-nums opacity-75">
              {eqState.preampDb > 0 ? `+${eqState.preampDb}` : eqState.preampDb}
            </span>
          </div>

          {/* 10 Frequency Bands */}
          {EQ_BAND_FREQUENCIES.map((freq, idx) => {
            const val = eqState.bands[idx] ?? 0;
            return (
              <div key={freq} className="flex flex-col items-center gap-1">
                <span className="text-[10px] font-mono tabular-nums opacity-80">
                  {val > 0 ? `+${val}` : val}
                </span>
                <input
                  type="range"
                  min="-12"
                  max="12"
                  step="0.5"
                  value={val}
                  onChange={(e) => {
                    const nextVal = parseFloat(e.target.value);
                    setEqState((prev) => {
                      const nextBands = [...prev.bands];
                      nextBands[idx] = nextVal;
                      return { ...prev, bands: nextBands, bypassed: false, presetId: 'custom' };
                    });
                  }}
                  aria-label={`${formatFreq(freq)} gain dB`}
                  className="w-12 h-2 cursor-pointer"
                  style={{ accentColor: 'var(--theme-accent, #FF7A2F)' }}
                />
                <span className="text-[10px] font-bold opacity-70">{formatFreq(freq)}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
