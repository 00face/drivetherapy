/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * StudioTooltip — Accessible Custom Tooltip with Shortcut Pill & Touch Suppression
 */

import React, { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

interface StudioTooltipProps {
  label: string;
  shortcut?: string;
  placement?: 'top' | 'bottom';
  children: React.ReactElement;
}

export const StudioTooltip: React.FC<StudioTooltipProps> = ({
  label,
  shortcut,
  placement = 'bottom',
  children,
}) => {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number; ready: boolean }>({
    top: -9999,
    left: -9999,
    ready: false,
  });
  const triggerRef = useRef<HTMLSpanElement | null>(null);
  const tooltipRef = useRef<HTMLSpanElement | null>(null);
  const tooltipId = useId();

  const isTouchDevice =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches;

  // WCAG 1.4.13: Allow Escape key to dismiss hover/focus tooltips without moving pointer
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  useLayoutEffect(() => {
    if (!open || isTouchDevice) {
      setCoords((prev) => (prev.ready ? { top: -9999, left: -9999, ready: false } : prev));
      return;
    }
    const updatePosition = () => {
      const trig = triggerRef.current;
      const tip = tooltipRef.current;
      if (!trig || !tip) return;
      const rect = trig.getBoundingClientRect();
      const tipRect = tip.getBoundingClientRect();
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const gap = 8;

      let chosenPlacement = placement;
      if (placement === 'top' && rect.top - tipRect.height - gap < 6) {
        chosenPlacement = 'bottom';
      } else if (placement === 'bottom' && rect.bottom + tipRect.height + gap > vh - 6) {
        chosenPlacement = 'top';
      }

      const top =
        chosenPlacement === 'top'
          ? Math.max(6, rect.top - tipRect.height - gap)
          : Math.min(vh - tipRect.height - 6, rect.bottom + gap);

      const centeredLeft = rect.left + rect.width / 2 - tipRect.width / 2;
      const left = Math.max(8, Math.min(vw - tipRect.width - 8, centeredLeft));

      setCoords({ top, left, ready: true });
    };

    updatePosition();
    window.addEventListener('scroll', updatePosition, true);
    window.addEventListener('resize', updatePosition);
    return () => {
      window.removeEventListener('scroll', updatePosition, true);
      window.removeEventListener('resize', updatePosition);
    };
  }, [open, placement, label, shortcut, isTouchDevice]);

  const tooltipNode =
    open && !isTouchDevice && typeof document !== 'undefined'
      ? createPortal(
          <span
            ref={tooltipRef}
            id={tooltipId}
            role="tooltip"
            className="pointer-events-none fixed px-2.5 py-1.5 rounded-lg text-[11px] font-semibold shadow-2xl border flex items-center gap-1.5 max-w-[calc(100vw-16px)]"
            style={{
              top: `${coords.top}px`,
              left: `${coords.left}px`,
              zIndex: 2147483647,
              opacity: coords.ready ? 1 : 0,
              backgroundColor: '#0F172A',
              borderColor: 'rgba(255, 255, 255, 0.22)',
              color: '#F8FAFC',
            }}
          >
            <span className="truncate">{label}</span>
            {shortcut && (
              <kbd className="px-1.5 py-0.5 rounded bg-white/15 text-[#F8FAFC] border border-white/20 font-mono text-[10px] shrink-0">
                {shortcut}
              </kbd>
            )}
          </span>,
          document.body
        )
      : null;

  return (
    <span
      ref={triggerRef}
      className="relative inline-flex items-center"
      onMouseEnter={() => !isTouchDevice && setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => !isTouchDevice && setOpen(true)}
      onBlur={() => setOpen(false)}
    >
      {React.cloneElement(children, {
        'aria-describedby': open ? tooltipId : undefined,
      } as Record<string, unknown>)}
      {tooltipNode}
    </span>
  );
};
