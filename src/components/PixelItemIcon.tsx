import React from 'react';
import { WEAPON_COLOR_VARIANTS } from '../game/data';
import type { GearItem } from '../game/types';

interface PixelItemIconProps {
  kind: GearItem['visualKind'];
  size?: number;
  className?: string;
  variantId?: string;
}

const GLOW_KINDS = new Set<GearItem['visualKind']>([
  'crowbar_ufo',
  'plasma_can',
  'ufo_talisman',
  'antigrav_slides',
  'golden_copper',
  'stun_baton',
]);

export const PixelItemIcon: React.FC<PixelItemIconProps> = ({
  kind,
  size = 28,
  className = '',
  variantId,
}) => {
  const variant =
    variantId && variantId !== 'default'
      ? WEAPON_COLOR_VARIANTS.find((v) => v.id === variantId) ?? null
      : null;

  const hasGlow = GLOW_KINDS.has(kind);
  const glowClass = variant
    ? ''
    : kind === 'golden_copper'
      ? 'drop-shadow-[0_0_5px_rgba(251,146,60,0.75)]'
      : kind === 'stun_baton'
        ? 'drop-shadow-[0_0_5px_rgba(56,189,248,0.85)]'
        : hasGlow
          ? 'drop-shadow-[0_0_5px_rgba(74,222,128,0.75)]'
          : '';

  const filterStyle = variant
    ? {
        filter: `${variant.filterCss} drop-shadow(0 0 4px ${variant.hex}aa)`,
      }
    : undefined;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      className={`shrink-0 transition-transform duration-150 ${glowClass} ${className}`}
      style={filterStyle}
      aria-hidden="true"
    >
      {kind === 'fist' && (
        <>
          <rect x="3" y="6" width="10" height="7" fill="#090b0f" />
          <rect x="4" y="5" width="8" height="2" fill="#090b0f" />
          <rect x="4" y="7" width="8" height="5" fill="#f1c27d" />
          <rect x="5" y="6" width="2" height="2" fill="#f6d2a4" />
          <rect x="7" y="6" width="2" height="2" fill="#f6d2a4" />
          <rect x="9" y="6" width="2" height="2" fill="#f6d2a4" />
          <rect x="6" y="7" width="1" height="2" fill="#b47b49" />
          <rect x="8" y="7" width="1" height="2" fill="#b47b49" />
          <rect x="4" y="10" width="8" height="2" fill="#e0ac69" />
          <rect x="2" y="8" width="2" height="3" fill="#090b0f" />
          <rect x="3" y="8" width="2" height="2" fill="#f1c27d" />
        </>
      )}

      {kind === 'bottle' && (
        <>
          {/* Broken jagged bottle (Tulipan) */}
          <rect x="6" y="1" width="4" height="5" fill="#090b0f" />
          <rect x="5" y="5" width="6" height="3" fill="#090b0f" />
          <rect x="4" y="7" width="8" height="7" fill="#090b0f" />
          <rect x="7" y="2" width="2" height="3" fill="#16a34a" />
          <rect x="6" y="5" width="4" height="2" fill="#22c55e" />
          <rect x="5" y="7" width="6" height="5" fill="#16a34a" />
          <rect x="6" y="8" width="2" height="3" fill="#4ade80" />
          <rect x="6" y="10" width="4" height="2" fill="#f8fafc" />
          {/* Jagged sharp tips */}
          <rect x="4" y="13" width="2" height="2" fill="#bbf7d0" />
          <rect x="7" y="12" width="2" height="3" fill="#bbf7d0" />
          <rect x="10" y="13" width="2" height="2" fill="#86efac" />
          <rect x="6" y="2" width="1" height="2" fill="#bbf7d0" />
        </>
      )}

      {kind === 'pipe' && (
        <>
          {/* Diagonal steel pipe with red grip */}
          <rect x="1" y="11" width="4" height="4" fill="#090b0f" />
          <rect x="3" y="9" width="4" height="4" fill="#090b0f" />
          <rect x="5" y="7" width="4" height="4" fill="#090b0f" />
          <rect x="7" y="5" width="4" height="4" fill="#090b0f" />
          <rect x="9" y="3" width="4" height="4" fill="#090b0f" />
          <rect x="11" y="1" width="4" height="4" fill="#090b0f" />
          {/* Red tape handle */}
          <rect x="2" y="12" width="2" height="2" fill="#dc2626" />
          <rect x="4" y="10" width="2" height="2" fill="#ef4444" />
          {/* Steel shaft */}
          <rect x="6" y="8" width="2" height="2" fill="#94a3b8" />
          <rect x="8" y="6" width="2" height="2" fill="#cbd5e1" />
          <rect x="10" y="4" width="2" height="2" fill="#94a3b8" />
          <rect x="12" y="2" width="2" height="2" fill="#e2e8f0" />
          <rect x="12" y="2" width="1" height="1" fill="#ffffff" />
        </>
      )}

      {kind === 'rebar' && (
        <>
          {/* Heavy ribbed construction rebar */}
          <rect x="1" y="12" width="3" height="3" fill="#090b0f" />
          <rect x="2" y="10" width="4" height="4" fill="#090b0f" />
          <rect x="4" y="8" width="4" height="4" fill="#090b0f" />
          <rect x="6" y="6" width="4" height="4" fill="#090b0f" />
          <rect x="8" y="4" width="4" height="4" fill="#090b0f" />
          <rect x="10" y="2" width="4" height="4" fill="#090b0f" />
          <rect x="12" y="1" width="3" height="3" fill="#090b0f" />
          <rect x="2" y="12" width="2" height="2" fill="#78350f" />
          <rect x="4" y="10" width="2" height="2" fill="#92400e" />
          <rect x="6" y="8" width="2" height="2" fill="#78350f" />
          <rect x="8" y="6" width="2" height="2" fill="#92400e" />
          <rect x="10" y="4" width="2" height="2" fill="#78350f" />
          <rect x="12" y="2" width="2" height="2" fill="#b45309" />
          {/* Steel ribs */}
          <rect x="4" y="11" width="2" height="1" fill="#cbd5e1" />
          <rect x="6" y="9" width="2" height="1" fill="#cbd5e1" />
          <rect x="8" y="7" width="2" height="1" fill="#cbd5e1" />
          <rect x="10" y="5" width="2" height="1" fill="#cbd5e1" />
          <rect x="12" y="3" width="2" height="1" fill="#e2e8f0" />
        </>
      )}

      {kind === 'crowbar_ufo' && (
        <>
          {/* Glowing green cosmic crowbar */}
          <rect x="1" y="12" width="4" height="3" fill="#090b0f" />
          <rect x="3" y="10" width="4" height="3" fill="#090b0f" />
          <rect x="5" y="8" width="4" height="3" fill="#090b0f" />
          <rect x="7" y="6" width="4" height="3" fill="#090b0f" />
          <rect x="9" y="2" width="5" height="6" fill="#090b0f" />
          <rect x="7" y="1" width="5" height="3" fill="#090b0f" />
          <rect x="2" y="12" width="2" height="2" fill="#16a34a" />
          <rect x="4" y="10" width="2" height="2" fill="#4ade80" />
          <rect x="6" y="8" width="2" height="2" fill="#4ade80" />
          <rect x="8" y="6" width="2" height="2" fill="#86efac" />
          <rect x="10" y="3" width="3" height="3" fill="#4ade80" />
          <rect x="11" y="2" width="2" height="2" fill="#bbf7d0" />
          <rect x="8" y="2" width="3" height="1" fill="#86efac" />
          {/* Plasma sparkle */}
          <rect x="4" y="3" width="1" height="3" fill="#86efac" />
          <rect x="3" y="4" width="3" height="1" fill="#86efac" />
        </>
      )}

      {kind === 'shield_lid' && (
        <>
          {/* Trash can lid */}
          <rect x="3" y="2" width="10" height="12" fill="#090b0f" />
          <rect x="2" y="3" width="12" height="10" fill="#090b0f" />
          <rect x="4" y="3" width="8" height="10" fill="#94a3b8" />
          <rect x="3" y="4" width="10" height="8" fill="#64748b" />
          <rect x="4" y="4" width="6" height="6" fill="#94a3b8" />
          <rect x="5" y="4" width="3" height="2" fill="#cbd5e1" />
          {/* Center handle */}
          <rect x="6" y="6" width="4" height="4" fill="#090b0f" />
          <rect x="7" y="7" width="2" height="2" fill="#475569" />
          <rect x="6" y="7" width="1" height="2" fill="#e2e8f0" />
        </>
      )}

      {kind === 'shield_cart' && (
        <>
          {/* Shopping cart wire grid shield */}
          <rect x="2" y="1" width="12" height="14" fill="#090b0f" />
          <rect x="3" y="2" width="10" height="12" fill="#334155" />
          <rect x="3" y="2" width="10" height="2" fill="#facc15" />
          <rect x="3" y="5" width="10" height="1" fill="#cbd5e1" />
          <rect x="3" y="8" width="10" height="1" fill="#cbd5e1" />
          <rect x="3" y="11" width="10" height="1" fill="#cbd5e1" />
          <rect x="5" y="4" width="1" height="10" fill="#cbd5e1" />
          <rect x="8" y="4" width="1" height="10" fill="#cbd5e1" />
          <rect x="11" y="4" width="1" height="10" fill="#cbd5e1" />
        </>
      )}

      {kind === 'shield_sign' && (
        <>
          {/* Octagonal STOP sign */}
          <rect x="4" y="1" width="8" height="14" fill="#090b0f" />
          <rect x="1" y="4" width="14" height="8" fill="#090b0f" />
          <rect x="2" y="2" width="12" height="12" fill="#090b0f" />
          <rect x="5" y="2" width="6" height="12" fill="#dc2626" />
          <rect x="2" y="5" width="12" height="6" fill="#dc2626" />
          <rect x="3" y="3" width="10" height="10" fill="#ef4444" />
          <rect x="5" y="3" width="6" height="1" fill="#fca5a5" />
          {/* White border stripe */}
          <rect x="3" y="7" width="10" height="2" fill="#f8fafc" />
          <rect x="4" y="7" width="1" height="2" fill="#dc2626" />
          <rect x="7" y="7" width="1" height="2" fill="#dc2626" />
          <rect x="10" y="7" width="1" height="2" fill="#dc2626" />
        </>
      )}

      {kind === 'tracksuit_basic' && (
        <>
          <rect x="2" y="2" width="12" height="12" fill="#090b0f" />
          <rect x="1" y="3" width="3" height="6" fill="#090b0f" />
          <rect x="12" y="3" width="3" height="6" fill="#090b0f" />
          <rect x="4" y="3" width="8" height="10" fill="#2563eb" />
          <rect x="2" y="4" width="2" height="4" fill="#2563eb" />
          <rect x="12" y="4" width="2" height="4" fill="#2563eb" />
          <rect x="7" y="3" width="2" height="10" fill="#0f172a" />
          <rect x="4" y="4" width="1" height="8" fill="#f8fafc" />
          <rect x="11" y="4" width="1" height="8" fill="#f8fafc" />
        </>
      )}

      {kind === 'tracksuit_denim' && (
        <>
          <rect x="2" y="2" width="12" height="12" fill="#090b0f" />
          <rect x="1" y="3" width="3" height="6" fill="#090b0f" />
          <rect x="12" y="3" width="3" height="6" fill="#090b0f" />
          <rect x="4" y="3" width="8" height="10" fill="#334155" />
          <rect x="2" y="4" width="2" height="4" fill="#334155" />
          <rect x="12" y="4" width="2" height="4" fill="#334155" />
          <rect x="4" y="4" width="1" height="8" fill="#38bdf8" />
          <rect x="11" y="4" width="1" height="8" fill="#38bdf8" />
          <rect x="6" y="4" width="4" height="3" fill="#475569" />
          <rect x="7" y="3" width="2" height="10" fill="#0f172a" />
          <rect x="5" y="9" width="2" height="2" fill="#94a3b8" />
          <rect x="9" y="9" width="2" height="2" fill="#94a3b8" />
        </>
      )}

      {kind === 'tracksuit_pro' && (
        <>
          <rect x="2" y="2" width="12" height="12" fill="#090b0f" />
          <rect x="1" y="3" width="3" height="6" fill="#090b0f" />
          <rect x="12" y="3" width="3" height="6" fill="#090b0f" />
          <rect x="4" y="3" width="8" height="10" fill="#1e293b" />
          <rect x="2" y="4" width="2" height="4" fill="#facc15" />
          <rect x="12" y="4" width="2" height="4" fill="#facc15" />
          <rect x="5" y="3" width="6" height="4" fill="#facc15" />
          <rect x="6" y="4" width="4" height="2" fill="#f59e0b" />
          <rect x="4" y="8" width="8" height="1" fill="#facc15" />
          <rect x="7" y="3" width="2" height="10" fill="#090b0f" />
          <rect x="5" y="10" width="2" height="2" fill="#38bdf8" />
          <rect x="9" y="10" width="2" height="2" fill="#38bdf8" />
        </>
      )}

      {kind === 'can' && (
        <>
          {/* Crushed soda/beer can */}
          <rect x="4" y="2" width="8" height="12" fill="#090b0f" />
          <rect x="5" y="3" width="6" height="10" fill="#94a3b8" />
          <rect x="5" y="3" width="6" height="2" fill="#e2e8f0" />
          <rect x="5" y="5" width="6" height="4" fill="#ef4444" />
          <rect x="6" y="6" width="4" height="2" fill="#facc15" />
          <rect x="5" y="9" width="6" height="2" fill="#cbd5e1" />
          <rect x="5" y="11" width="6" height="2" fill="#64748b" />
          <rect x="6" y="2" width="2" height="1" fill="#f8fafc" />
        </>
      )}

      {kind === 'brick' && (
        <>
          {/* Heavy construction brick */}
          <rect x="1" y="4" width="14" height="9" fill="#090b0f" />
          <rect x="2" y="5" width="12" height="7" fill="#b91c1c" />
          <rect x="2" y="5" width="12" height="2" fill="#dc2626" />
          <rect x="3" y="6" width="3" height="1" fill="#f87171" />
          <rect x="4" y="8" width="2" height="2" fill="#450a0a" />
          <rect x="7" y="8" width="2" height="2" fill="#450a0a" />
          <rect x="10" y="8" width="2" height="2" fill="#450a0a" />
          <rect x="2" y="11" width="12" height="1" fill="#7f1d1d" />
        </>
      )}

      {kind === 'plasma_can' && (
        <>
          {/* Glowing green plasma can */}
          <rect x="4" y="1" width="8" height="14" fill="#090b0f" />
          <rect x="5" y="2" width="6" height="12" fill="#16a34a" />
          <rect x="5" y="2" width="6" height="2" fill="#bbf7d0" />
          <rect x="5" y="4" width="6" height="8" fill="#4ade80" />
          <rect x="6" y="5" width="4" height="6" fill="#ecfdf5" />
          <rect x="7" y="6" width="2" height="4" fill="#22c55e" />
          <rect x="5" y="12" width="6" height="2" fill="#15803d" />
          <rect x="1" y="6" width="2" height="1" fill="#86efac" />
          <rect x="13" y="9" width="2" height="1" fill="#86efac" />
        </>
      )}

      {kind === 'ufo_talisman' && (
        <>
          {/* Chain + UFO saucer pendant */}
          <rect x="5" y="1" width="1" height="5" fill="#cbd5e1" />
          <rect x="10" y="1" width="1" height="5" fill="#cbd5e1" />
          <rect x="6" y="5" width="4" height="1" fill="#cbd5e1" />
          <rect x="4" y="6" width="8" height="3" fill="#090b0f" />
          <rect x="1" y="8" width="14" height="4" fill="#090b0f" />
          <rect x="4" y="11" width="8" height="2" fill="#090b0f" />
          <rect x="5" y="7" width="6" height="2" fill="#86efac" />
          <rect x="2" y="9" width="12" height="2" fill="#4ade80" />
          <rect x="4" y="9" width="2" height="1" fill="#facc15" />
          <rect x="10" y="9" width="2" height="1" fill="#facc15" />
          <rect x="7" y="12" width="2" height="3" fill="#bbf7d0" />
        </>
      )}

      {kind === 'antigrav_slides' && (
        <>
          {/* Hovering neon slides */}
          <rect x="2" y="5" width="12" height="6" fill="#090b0f" />
          <rect x="3" y="6" width="10" height="4" fill="#16a34a" />
          <rect x="4" y="4" width="6" height="4" fill="#090b0f" />
          <rect x="5" y="5" width="4" height="3" fill="#4ade80" />
          <rect x="3" y="8" width="10" height="2" fill="#86efac" />
          {/* Antigrav hover waves */}
          <rect x="3" y="12" width="10" height="1" fill="#4ade80" />
          <rect x="5" y="14" width="6" height="1" fill="#22d3ee" />
        </>
      )}

      {kind === 'golden_copper' && (
        <>
          {/* Coiled glowing copper cable (rare material) */}
          <rect x="2" y="3" width="12" height="10" fill="#090b0f" />
          <rect x="3" y="4" width="10" height="8" fill="#9a3412" />
          <rect x="4" y="5" width="8" height="6" fill="#ea580c" />
          <rect x="5" y="6" width="6" height="4" fill="#090b0f" />
          <rect x="6" y="7" width="4" height="2" fill="#1c1917" />
          <rect x="4" y="4" width="6" height="1" fill="#fdba74" />
          <rect x="11" y="5" width="2" height="4" fill="#fb923c" />
          <rect x="12" y="12" width="3" height="2" fill="#facc15" />
          <rect x="2" y="2" width="1" height="2" fill="#fde68a" />
          <rect x="1" y="3" width="3" height="1" fill="#fde68a" />
        </>
      )}

      {kind === 'stun_baton' && (
        <>
          {/* Security electric stun baton */}
          <rect x="1" y="11" width="4" height="4" fill="#090b0f" />
          <rect x="3" y="9" width="4" height="4" fill="#090b0f" />
          <rect x="5" y="7" width="4" height="4" fill="#090b0f" />
          <rect x="7" y="5" width="4" height="4" fill="#090b0f" />
          <rect x="9" y="2" width="5" height="5" fill="#090b0f" />
          {/* Grip */}
          <rect x="2" y="12" width="2" height="2" fill="#1e293b" />
          <rect x="4" y="10" width="2" height="2" fill="#334155" />
          <rect x="6" y="8" width="2" height="2" fill="#a3e635" />
          <rect x="8" y="6" width="2" height="2" fill="#475569" />
          {/* Shock prongs */}
          <rect x="10" y="3" width="3" height="3" fill="#38bdf8" />
          <rect x="12" y="2" width="2" height="2" fill="#f8fafc" />
          {/* Electric sparks */}
          <rect x="7" y="2" width="2" height="1" fill="#facc15" />
          <rect x="8" y="3" width="1" height="2" fill="#38bdf8" />
          <rect x="13" y="6" width="2" height="1" fill="#facc15" />
          <rect x="12" y="7" width="2" height="1" fill="#38bdf8" />
        </>
      )}
    </svg>
  );
};
