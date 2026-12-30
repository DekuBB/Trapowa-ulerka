import React, { useEffect, useRef, useState } from 'react';
import {
  Award,
  ClipboardList,
  Dumbbell,
  Flame,
  Home,
  Lock,
  Medal,
  Moon,
  Recycle,
  Save,
  ShieldAlert,
  ShieldCheck,
  Shirt,
  ShoppingBag,
  Sparkles,
  Store,
  Swords,
  Timer,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ASSET_URLS } from '../game/assets';
import { audioEngine } from '../game/audio';
import { drawFighter } from '../game/canvasDraw';
import {
  BOSS_TRACKSUIT_UNLOCKS,
  CLASSES,
  CONSUMABLES,
  CONTRACTS,
  DISTRICT_MEDALS,
  GAME_CONSTANTS,
  ITEMS,
  PAWN_SHOP_IDS,
  STAT_META,
  STRIPE_COLORS,
  TRACKSUIT_COLORS,
  TRACKSUIT_PATTERNS,
  UFO_SHOP_IDS,
  WEAPON_COLOR_VARIANTS,
} from '../game/data';
import {
  getClaimableAchievementCount,
  getDiscountedPrice,
  getEffectiveStats,
  getHallOfFameLeaderboard,
  getNextEnemy,
  getPlayerDefense,
  getShopDiscountPct,
  getUnlockedMedalIds,
  isDualWielding,
} from '../game/persistence';
import type { Appearance, ConsumableId, HubTab, SaveData, StatKey } from '../game/types';
import { PixelItemIcon } from './PixelItemIcon';

interface HubScreenProps {
  save: SaveData;
  unlockedBossIds: string[];
  onUpdateAppearance: (next: Appearance) => void;
  onStartFight: (options: {
    nightMode: boolean;
    isStreakContinuation?: boolean;
    timedChallenge?: boolean;
  }) => void;
  onBuyItem: (itemId: string) => void;
  onEquipItem: (itemId: string, asOffhand?: boolean) => void;
  onSetWeaponVariant: (itemId: string, variantId: string) => void;
  onSellPlasmaCan: () => void;
  onSellRareMaterial: () => void;
  onBuyConsumable: (id: ConsumableId) => void;
  onUseConsumableHub: (id: ConsumableId) => void;
  onTrainStat: (stat: StatKey, useFreePoint: boolean) => void;
  onSellBottles: () => void;
  onPayBailCash: () => void;
  onPayBailLoan: () => void;
  onRepayDebt: (amount: number) => void;
  onSelectContract: (contractId: string) => void;
  onOpenEncyclopedia: () => void;
  onManualSave: () => void;
  onBackToMenu: () => void;
  toast: string | null;
}

const MAP_PINS: {
  id: HubTab | 'fight';
  label: string;
  sub: string;
  x: string;
  y: string;
  accent: string;
}[] = [
  { id: 'fight', label: 'Parking', sub: 'Następna walka', x: '27%', y: '72%', accent: '#facc15' },
  { id: 'pawn', label: 'Lombard', sub: 'U Pana Mietka', x: '56%', y: '67%', accent: '#f97316' },
  { id: 'ufo', label: 'Pan Ufol', sub: 'Rzadkie fanty', x: '56%', y: '82%', accent: '#4ade80' },
  { id: 'police', label: 'Komisariat', sub: 'Kaucja 50 PLN', x: '70%', y: '63%', accent: '#38bdf8' },
  { id: 'kiosk', label: 'Automat', sub: 'Monopolowy', x: '68%', y: '81%', accent: '#fb7185' },
  { id: 'depot', label: 'Skup', sub: '40 PLN / szt.', x: '79%', y: '51%', accent: '#22c55e' },
  { id: 'gym', label: 'Siłownia', sub: 'Na trzepaku', x: '58%', y: '44%', accent: '#a78bfa' },
];

export const HubScreen: React.FC<HubScreenProps> = ({
  save,
  unlockedBossIds,
  onUpdateAppearance,
  onStartFight,
  onBuyItem,
  onEquipItem,
  onSetWeaponVariant,
  onSellPlasmaCan,
  onSellRareMaterial,
  onBuyConsumable,
  onUseConsumableHub,
  onTrainStat,
  onSellBottles,
  onPayBailCash,
  onPayBailLoan,
  onRepayDebt,
  onSelectContract,
  onOpenEncyclopedia,
  onManualSave,
  onBackToMenu,
  toast,
}) => {
  const [tab, setTab] = useState<HubTab>(save.player.arrested ? 'police' : 'board');
  const wardrobeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const { player } = save;
  const effStats = getEffectiveStats(player);
  const nextEnemy = getNextEnemy(save);
  const discountPct = getShopDiscountPct(player);
  const dualActive = isDualWielding(player);
  const unlockedMedalIds = getUnlockedMedalIds(save);
  const claimableAchievements = getClaimableAchievementCount(save);
  const hallOfFame = getHallOfFameLeaderboard(save);
  const activeContractDef = save.activeContract
    ? CONTRACTS.find((c) => c.id === save.activeContract?.id) ?? null
    : null;
  const isNightContract = Boolean(
    activeContractDef?.nightMode && !save.activeContract?.completed
  );

  const [ambienceEnabled, setAmbienceEnabled] = useState(true);

  useEffect(() => {
    if (!ambienceEnabled) {
      audioEngine.stopHubAmbience();
      return;
    }
    audioEngine.startHubAmbience();
    const unlockOnce = () => {
      audioEngine.unlock();
      window.removeEventListener('pointerdown', unlockOnce);
      window.removeEventListener('keydown', unlockOnce);
    };
    window.addEventListener('pointerdown', unlockOnce, { once: true });
    window.addEventListener('keydown', unlockOnce, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlockOnce);
      window.removeEventListener('keydown', unlockOnce);
      audioEngine.stopHubAmbience();
    };
  }, [ambienceEnabled]);

  useEffect(() => {
    if (tab !== 'wardrobe') return;
    const canvas = wardrobeCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    let t = 0;
    let last = performance.now();
    const anim = {
      lungeX: 0,
      shakeX: 0,
      hitFlash: 0,
      squashY: 1,
      actionPose: 'idle' as const,
      poseTimer: 0,
    };

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      t += dt;
      const w = canvas.width;
      const h = canvas.height;
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#1e293b');
      bg.addColorStop(0.72, '#2d3748');
      bg.addColorStop(1, '#11151f');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, h - 34, w, 34);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(w * 0.2, h - 20, w * 0.6, 5);

      drawFighter(ctx, {
        x: w / 2,
        y: h - 24,
        scale: 1.24,
        facing: 1,
        appearance: player.appearance,
        anim,
        time: t,
        mainWeaponKind: ITEMS[player.equipped.weapon]?.visualKind ?? 'fist',
        offhandKind: player.equipped.offhand
          ? ITEMS[player.equipped.offhand]?.visualKind ?? null
          : null,
        hasTalisman: player.equipped.accessory === 'ufo_talisman',
        hasAntigravSlides: player.equipped.boots === 'ufo_slides',
      });

      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [tab, player.appearance, player.equipped]);

  const tabs: { id: HubTab; label: string; icon: React.ReactNode }[] = [
    { id: 'board', label: 'Tablica Ogłoszeń', icon: <ClipboardList className="h-4 w-4" /> },
    { id: 'pawn', label: 'Lombard Mietka', icon: <Store className="h-4 w-4" /> },
    { id: 'ufo', label: 'Stoisko Pana Ufola', icon: <Sparkles className="h-4 w-4" /> },
    { id: 'kiosk', label: 'Automat / Monopol', icon: <ShoppingBag className="h-4 w-4" /> },
    { id: 'gym', label: 'Siłownia na Trzepaku', icon: <Dumbbell className="h-4 w-4" /> },
    { id: 'depot', label: 'Skup Butelek', icon: <Recycle className="h-4 w-4" /> },
    { id: 'wardrobe', label: 'Styl dresu', icon: <Shirt className="h-4 w-4" /> },
    { id: 'police', label: 'Komisariat', icon: <ShieldAlert className="h-4 w-4" /> },
  ];

  const handlePinClick = (id: HubTab | 'fight') => {
    if (id === 'fight') {
      if (player.arrested) {
        setTab('police');
        return;
      }
      onStartFight({ nightMode: isNightContract });
      return;
    }
    setTab(id);
  };

  return (
    <div className="min-h-screen bg-[#0e1117] px-3 py-4 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl space-y-4">
        {/* Top Hub HUD */}
        <header className="comic-border-lg flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#161a24] px-4 py-3">
          <div>
            <div className="flex flex-wrap items-baseline gap-2">
              <h1 className="font-display text-xl font-extrabold text-[#facc15]">
                Mapa Osiedla
              </h1>
              <span className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-[#9aa5b8]">
                <span>{player.name}</span>
                {player.activeTitle && (
                  <span className="rounded border border-[#facc15]/60 bg-[#2a220d] px-1.5 py-0.5 font-display text-[10px] font-extrabold text-[#facc15]">
                    «{player.activeTitle}»
                  </span>
                )}
                <span>· {CLASSES[player.classId].name} · Poz. {player.level}</span>
              </span>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs font-bold tabular-nums">
              <span className="text-[#facc15]">Kaucja: {player.kaucja} PLN</span>
              <span className="text-[#22c55e]">Butelki: {player.bottles}</span>
              {(player.rareMaterials ?? 0) > 0 && (
                <span className="text-[#fb923c]">
                  Rzadki surowiec: {player.rareMaterials}
                </span>
              )}
              <span className="text-[#38bdf8]">
                HP: {player.hp}/{player.maxHp}
              </span>
              <span className="text-[#cbd5e1]">
                XP: {player.xp}/{player.xpToNext}
              </span>
              {player.debt > 0 && (
                <span className="text-[#f87171]">Dług: {player.debt} PLN</span>
              )}
              {discountPct > 0 && (
                <span className="text-[#4ade80]">Zniżka w sklepie: -{discountPct}%</span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => {
                const next = !ambienceEnabled;
                setAmbienceEnabled(next);
                if (next) audioEngine.triggerHubAmbienceSample();
              }}
              className={`comic-btn flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold whitespace-nowrap ${
                ambienceEnabled
                  ? 'bg-[#212736] text-[#38bdf8] hover:bg-[#2d364a]'
                  : 'bg-[#1a1f2d] text-[#64748b] hover:bg-[#252d40]'
              }`}
              title="Odgłosy tła dyskontu (wózki, pies, drzwi, gołębie)"
            >
              {ambienceEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
              {ambienceEnabled ? 'Tło: Wł.' : 'Tło: Wył.'}
            </button>
            <button
              onClick={onOpenEncyclopedia}
              className="comic-btn flex items-center gap-1.5 rounded-lg bg-[#212736] px-3 py-2 text-xs font-bold text-[#f8fafc] hover:bg-[#2d364a] whitespace-nowrap"
            >
              <Award className="h-3.5 w-3.5 text-[#facc15]" />
              <span>Osiągnięcia</span>
              {claimableAchievements > 0 && (
                <span className="rounded-full bg-[#22c55e] px-1.5 py-0.5 font-mono text-[10px] font-extrabold leading-none text-[#052e16] tabular-nums">
                  +{claimableAchievements}
                </span>
              )}
            </button>
            <button
              onClick={onManualSave}
              className="comic-btn flex items-center gap-1.5 rounded-lg bg-[#212736] px-3 py-2 text-xs font-bold text-[#f8fafc] hover:bg-[#2d364a] whitespace-nowrap"
            >
              <Save className="h-3.5 w-3.5 text-[#22c55e]" />
              Zapisz
            </button>
            <button
              onClick={onBackToMenu}
              className="comic-btn flex items-center gap-1.5 rounded-lg bg-[#212736] px-3 py-2 text-xs font-bold text-[#f8fafc] hover:bg-[#2d364a] whitespace-nowrap"
            >
              <Home className="h-3.5 w-3.5" />
              Menu
            </button>
          </div>
        </header>

        {toast && (
          <div className="comic-border rounded-lg bg-[#22c55e] px-4 py-2 text-sm font-extrabold text-[#052e16]">
            {toast}
          </div>
        )}

        {player.arrested && (
          <div className="comic-border flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#451319] px-4 py-3 text-sm text-[#fee2e2]">
            <div>
              <strong>Patrol zatrzymał cię na Komisariacie!</strong> Wpłać kaucję{' '}
              <strong>{GAME_CONSTANTS.BAIL_COST} PLN</strong> gotówką albo weź pożyczkę (spłacisz
              z nagród za walki), żeby wrócić na parking.
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={onPayBailCash}
                disabled={player.kaucja < GAME_CONSTANTS.BAIL_COST}
                className="comic-btn rounded-lg bg-[#22c55e] px-3.5 py-1.5 text-xs font-extrabold text-[#052e16] whitespace-nowrap"
              >
                Wpłać 50 PLN
              </button>
              <button
                onClick={onPayBailLoan}
                className="comic-btn rounded-lg bg-[#ef4444] px-3.5 py-1.5 text-xs font-extrabold text-white whitespace-nowrap"
              >
                Pożyczka (+50 PLN długu)
              </button>
            </div>
          </div>
        )}

        {/* Top split: Interactive Map + Next Fight & Gear Panel */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.55fr_1fr]">
          <div className="comic-border-lg relative overflow-hidden rounded-xl bg-[#141822]">
            <div className="relative aspect-[16/9] w-full">
              <img
                src={ASSET_URLS.townHubMap}
                alt="Mapa osiedla Trapowa Żulerka"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#090b0f]/55 via-transparent to-[#090b0f]/25" />

              {MAP_PINS.map((pin) => {
                const isArrestPin = pin.id === 'police' && player.arrested;
                const isSelected = tab === pin.id;
                return (
                  <button
                    key={pin.id}
                    onClick={() => handlePinClick(pin.id)}
                    style={{ left: pin.x, top: pin.y }}
                    className={`comic-btn absolute -translate-x-1/2 -translate-y-1/2 rounded-lg px-2.5 py-1 text-left transition-transform hover:scale-105 ${
                      isArrestPin
                        ? 'bg-[#ef4444] text-white'
                        : isSelected
                          ? 'bg-[#facc15] text-[#090b0f]'
                          : 'bg-[#11151f]/95 text-[#f8fafc]'
                    }`}
                  >
                    <div
                      className="text-[11px] font-extrabold leading-tight whitespace-nowrap"
                      style={
                        !isArrestPin && !isSelected ? { color: pin.accent } : undefined
                      }
                    >
                      {pin.label}
                    </div>
                    <div className="hidden text-[9px] font-semibold opacity-85 sm:block whitespace-nowrap">
                      {pin.sub}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right column: Fight CTA + Current Gear */}
          <div className="flex flex-col gap-3">
            <div className="comic-border-lg flex flex-col justify-between rounded-xl bg-[#181c26] p-4">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#9aa5b8]">Następny rywal</span>
                  <span className="text-xs font-extrabold text-[#facc15]">
                    {nextEnemy.isBoss ? 'BOSS' : `Walka #${save.nextEnemyIndex + 1}`}
                  </span>
                </div>
                <h2 className="font-display mt-1 text-xl font-extrabold text-[#f8fafc]">
                  {nextEnemy.name}
                </h2>
                <div className="text-xs font-semibold text-[#38bdf8]">{nextEnemy.title}</div>
                <p className="mt-1.5 text-xs leading-relaxed text-[#cbd5e1]">{nextEnemy.desc}</p>
                <div className="mt-2 font-mono text-[11px] text-[#9aa5b8] tabular-nums">
                  HP {nextEnemy.maxHp} · DMG {nextEnemy.damage} · DEF {nextEnemy.defense} · Nagroda{' '}
                  {nextEnemy.rewardKaucja} PLN
                </div>
              </div>

              <div className="mt-3 flex flex-col gap-2">
                <button
                  onClick={() => onStartFight({ nightMode: false })}
                  disabled={player.arrested}
                  className="comic-btn flex w-full items-center justify-center gap-2 rounded-xl bg-[#facc15] px-4 py-2.5 text-sm font-extrabold text-[#090b0f] hover:bg-[#fde047] whitespace-nowrap"
                >
                  <Swords className="h-4 w-4" />
                  Walcz na parkingu
                </button>
                <button
                  onClick={() => onStartFight({ nightMode: true })}
                  disabled={player.arrested}
                  className="comic-btn flex w-full items-center justify-center gap-2 rounded-xl bg-[#312e81] px-4 py-2 text-xs font-extrabold text-[#e0e7ff] hover:bg-[#3730a3] whitespace-nowrap"
                >
                  <Moon className="h-3.5 w-3.5 text-[#facc15]" />
                  Nocny patrol (1.6× Kaucja i XP)
                </button>
                {activeContractDef?.type === 'timed_rush' && (
                  <div className="flex items-center gap-1.5 rounded-lg border border-[#38bdf8]/60 bg-[#0d1c2b] px-2.5 py-1.5 text-[11px] font-bold text-[#7dd3fc]">
                    <Timer className="h-3.5 w-3.5 shrink-0 text-[#38bdf8]" />
                    <span>
                      Wyzwanie czasowe aktywne: 90 s, brak regen. kondycji między turami!
                    </span>
                  </div>
                )}
              </div>
            </div>

            <div className="comic-border rounded-xl bg-[#181c26] p-3.5 text-xs">
              <div className="mb-2 flex items-center justify-between">
                <span className="font-display text-sm font-extrabold text-[#f8fafc]">
                  Twoje wyposażenie
                </span>
                <span className="font-mono text-[11px] font-bold text-[#9aa5b8] tabular-nums">
                  DEF {getPlayerDefense(player)}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-[11px] text-[#cbd5e1]">
                {[
                  { label: 'Prawa ręka', item: ITEMS[player.equipped.weapon], fallback: 'Pięści' },
                  {
                    label: 'Lewa ręka',
                    item: player.equipped.offhand ? ITEMS[player.equipped.offhand] : null,
                    fallback: 'Wolna',
                  },
                  {
                    label: 'Dres',
                    item: player.equipped.armor ? ITEMS[player.equipped.armor] : null,
                    fallback: 'Brak',
                  },
                  {
                    label: 'Rzut',
                    item: player.equipped.ammo ? ITEMS[player.equipped.ammo] : null,
                    fallback: 'Puszki',
                  },
                  {
                    label: 'Talizman',
                    item: player.equipped.accessory ? ITEMS[player.equipped.accessory] : null,
                    fallback: 'Brak',
                    green: true,
                  },
                  {
                    label: 'Obuwie',
                    item: player.equipped.boots ? ITEMS[player.equipped.boots] : null,
                    fallback: 'Trampki',
                    green: true,
                  },
                ].map((slot) => (
                  <div
                    key={slot.label}
                    className="flex items-center gap-2 rounded-lg border border-[#242b3d] bg-[#121620] px-2 py-1.5"
                  >
                    {slot.item ? (
                      <PixelItemIcon
                        kind={slot.item.visualKind}
                        size={22}
                        variantId={player.weaponVariants?.[slot.item.id]}
                      />
                    ) : (
                      <span className="h-[22px] w-[22px] shrink-0 rounded border border-dashed border-[#334155]" />
                    )}
                    <div className="min-w-0 leading-tight">
                      <div className="text-[9.5px] font-semibold text-[#9aa5b8]">{slot.label}</div>
                      <div
                        className={`truncate font-bold ${
                          slot.green && slot.item ? 'text-[#4ade80]' : 'text-[#f8fafc]'
                        }`}
                      >
                        {slot.item?.name ?? slot.fallback}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              {dualActive && (
                <div className="mt-2 rounded-md bg-[#1e293b] px-2.5 py-1 text-[11px] font-bold text-[#facc15]">
                  Podwójny Szybki Cios aktywny: 2 × 30 dmg bazowo, 4 kondycji
                </div>
              )}
              {player.sauceActive && (
                <div className="mt-1.5 rounded-md bg-[#450a0a] px-2.5 py-1 text-[11px] font-bold text-[#fca5a5]">
                  Ostre Sosy aktywne: +30% obrażeń w kolejnej walce
                </div>
              )}
              {player.ownedItems.includes('sec_baton') && (
                <div className="mt-2 flex items-center justify-between gap-2 rounded-lg border border-[#38bdf8]/50 bg-[#0d1c2b] px-2.5 py-1.5">
                  <div className="flex min-w-0 items-center gap-2">
                    <PixelItemIcon
                      kind="stun_baton"
                      size={20}
                      variantId={player.weaponVariants?.sec_baton}
                    />
                    <span className="truncate text-[11px] font-extrabold text-[#38bdf8]">
                      Paralizator Ochroniarza
                    </span>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <button
                      onClick={() => onEquipItem('sec_baton', false)}
                      disabled={player.equipped.weapon === 'sec_baton'}
                      className="rounded bg-[#2563eb] px-2 py-0.5 text-[10px] font-bold text-white disabled:opacity-50"
                    >
                      {player.equipped.weapon === 'sec_baton' ? 'Prawa ✓' : 'Prawa'}
                    </button>
                    <button
                      onClick={() => onEquipItem('sec_baton', true)}
                      disabled={player.equipped.offhand === 'sec_baton'}
                      className="rounded bg-[#16a34a] px-2 py-0.5 text-[10px] font-bold text-white disabled:opacity-50"
                    >
                      {player.equipped.offhand === 'sec_baton' ? 'Lewa ✓' : 'Lewa'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Location navigation tabs */}
        <div className="flex flex-wrap gap-1.5">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`comic-btn flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold whitespace-nowrap ${
                tab === t.id
                  ? t.id === 'ufo'
                    ? 'bg-[#4ade80] text-[#052e16]'
                    : 'bg-[#facc15] text-[#090b0f]'
                  : 'bg-[#1a1f2d] text-[#cbd5e1] hover:bg-[#252d40]'
              }`}
            >
              {t.icon}
              {t.label}
            </button>
          ))}
        </div>

        {/* Medale z Dzielnicy compact showcase */}
        <section className="comic-border rounded-xl bg-[#131722] px-3.5 py-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Medal className="h-4 w-4 text-[#facc15]" />
              <span className="font-display text-xs font-extrabold uppercase tracking-wide text-[#facc15]">
                Medale z Dzielnicy
              </span>
              <span className="tabular-nums rounded bg-[#1e293b] px-1.5 py-0.5 text-[10px] font-bold text-[#e2e8f0]">
                {unlockedMedalIds.length}/{DISTRICT_MEDALS.length}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="tabular-nums text-[11px] font-semibold text-[#9aa5b8]">
                Bez apteczki: <strong className="text-[#38bdf8]">{player.noHealWins ?? 0} wygr.</strong>
              </span>
              <button
                type="button"
                onClick={onOpenEncyclopedia}
                className="comic-btn rounded-md bg-[#1e293b] px-2.5 py-1 text-[10px] font-bold text-[#facc15] whitespace-nowrap hover:bg-[#2a364d]"
              >
                Zobacz wszystkie
              </button>
            </div>
          </div>

          <div className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-6">
            {DISTRICT_MEDALS.map((m) => {
              const unlocked = unlockedMedalIds.includes(m.id);
              const iconEl =
                m.icon === 'contract' ? (
                  <ClipboardList className="h-3.5 w-3.5 shrink-0" />
                ) : m.icon === 'night' ? (
                  <Moon className="h-3.5 w-3.5 shrink-0" />
                ) : m.icon === 'no_heal' ? (
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                ) : m.icon === 'iron' ? (
                  <Flame className="h-3.5 w-3.5 shrink-0" />
                ) : m.icon === 'boss' ? (
                  <Swords className="h-3.5 w-3.5 shrink-0" />
                ) : (
                  <Medal className="h-3.5 w-3.5 shrink-0" />
                );
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={onOpenEncyclopedia}
                  title={`${m.title} — ${m.conditionText}`}
                  className={`flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-left transition ${
                    unlocked
                      ? 'border-[#090b0f] bg-[#1a2232] text-[#f8fafc] shadow-[2px_2px_0_#090b0f] hover:brightness-110'
                      : 'border-[#252d40] bg-[#10131c] text-[#64748b] hover:border-[#334155]'
                  }`}
                >
                  <span
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-[#090b0f]"
                    style={{
                      backgroundColor: unlocked ? m.color : '#1e2433',
                      color: unlocked ? '#090b0f' : '#475569',
                    }}
                  >
                    {iconEl}
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-[10px] font-extrabold leading-tight">
                      {m.title}
                    </div>
                    <div className="truncate text-[9px] font-medium text-[#9aa5b8]">
                      {unlocked ? 'Zdobyty' : m.conditionText}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Hall of Fame — Najlepsi Wojownicy Dzielnicy */}
        <section className="comic-border rounded-xl bg-[#131722] px-3.5 py-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Trophy className="h-4 w-4 text-[#facc15]" />
              <h2 className="font-display text-xs font-extrabold uppercase tracking-wide text-[#facc15]">
                Hall of Fame — Najlepsi Wojownicy Dzielnicy
              </h2>
            </div>
            <span className="font-mono text-[10px] font-semibold text-[#9aa5b8] tabular-nums">
              Punkty: wygrane · bossy · medale · poziom
            </span>
          </div>

          <div className="mt-2 overflow-x-auto">
            <table className="w-full min-w-[520px] border-collapse text-left text-xs tabular-nums">
              <thead>
                <tr className="border-b border-[#252d40] text-[10px] font-bold uppercase tracking-wide text-[#64748b]">
                  <th className="py-1 pr-2">#</th>
                  <th className="py-1 pr-2">Wojownik</th>
                  <th className="py-1 pr-2">Klasa</th>
                  <th className="py-1 pr-2 text-right">Poz.</th>
                  <th className="py-1 pr-2 text-right">Wygr.</th>
                  <th className="py-1 pr-2 text-right">Bossy</th>
                  <th className="py-1 pr-2 text-right">Medale</th>
                  <th className="py-1 text-right text-[#facc15]">Punkty</th>
                </tr>
              </thead>
              <tbody>
                {hallOfFame.map((entry, idx) => {
                  const rank = idx + 1;
                  const rankBadgeClass =
                    rank === 1
                      ? 'bg-[#facc15] text-[#090b0f]'
                      : rank === 2
                        ? 'bg-[#cbd5e1] text-[#090b0f]'
                        : rank === 3
                          ? 'bg-[#fb923c] text-[#090b0f]'
                          : 'bg-[#1e2433] text-[#9aa5b8]';
                  return (
                    <tr
                      key={entry.id}
                      className={`border-b border-[#1c2231] last:border-b-0 ${
                        entry.isCurrent ? 'bg-[#1c283d] font-bold text-[#f8fafc]' : 'text-[#cbd5e1]'
                      }`}
                    >
                      <td className="py-1.5 pr-2">
                        <span
                          className={`inline-flex h-5 w-5 items-center justify-center rounded border border-[#090b0f] font-mono text-[10px] font-extrabold ${rankBadgeClass}`}
                        >
                          {rank}
                        </span>
                      </td>
                      <td className="py-1.5 pr-2">
                        <span className="inline-flex flex-wrap items-center gap-1.5">
                          <span className="truncate font-bold text-[#f8fafc]">{entry.name}</span>
                          {entry.title && (
                            <span className="text-[10px] font-bold text-[#facc15]">
                              «{entry.title}»
                            </span>
                          )}
                          {entry.isCurrent && (
                            <span className="rounded bg-[#22c55e] px-1.5 py-0.5 text-[9px] font-extrabold text-[#052e16]">
                              TY
                            </span>
                          )}
                        </span>
                      </td>
                      <td className="py-1.5 pr-2 text-[11px] text-[#9aa5b8]">
                        {CLASSES[entry.classId].name}
                      </td>
                      <td className="py-1.5 pr-2 text-right font-mono">{entry.level}</td>
                      <td className="py-1.5 pr-2 text-right font-mono text-[#22c55e]">
                        {entry.wins}
                      </td>
                      <td className="py-1.5 pr-2 text-right font-mono text-[#f97316]">
                        {entry.bosses}
                      </td>
                      <td className="py-1.5 pr-2 text-right font-mono text-[#38bdf8]">
                        {entry.medals}
                      </td>
                      <td className="py-1.5 text-right font-mono font-extrabold text-[#facc15]">
                        {entry.score}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* Subpanel content */}
        <section className="comic-border-lg rounded-xl bg-[#181c26] p-4 sm:p-5">
          {tab === 'board' && (
            <div>
              <h2 className="font-display text-lg font-extrabold text-[#facc15]">
                Tablica Ogłoszeń — Zlecenia na Osiedlu
              </h2>
              <p className="mt-0.5 text-xs text-[#9aa5b8]">
                Wybierz jedno aktywne zlecenie przed walką, aby zgarnąć dodatkowe butelki, Kaucję
                lub stałą zniżkę w Lombardzie.
              </p>

              <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                {CONTRACTS.map((c) => {
                  const isActive = save.activeContract?.id === c.id;
                  const isDone = save.completedContractIds.includes(c.id);
                  const isRareContract = Boolean(c.rewardRareMaterial);
                  const isTimed = Boolean(c.noStaminaRegen);
                  const isHighReward = c.rewardKaucja >= 300;
                  return (
                    <div
                      key={c.id}
                      className={`flex flex-col justify-between rounded-xl border-2 p-3.5 ${
                        isActive
                          ? 'border-[#facc15] bg-[#242c3e]'
                          : isHighReward
                            ? 'border-[#eab308] bg-[#221c10]'
                            : isTimed
                              ? 'border-[#38bdf8] bg-[#101c2a]'
                              : isRareContract
                                ? 'border-[#fb923c] bg-[#1c1512]'
                                : 'border-[#090b0f] bg-[#121620]'
                      }`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <h3
                            className={`flex items-center gap-1.5 font-display text-sm font-extrabold ${
                              isHighReward
                                ? 'text-[#facc15]'
                                : isTimed
                                  ? 'text-[#38bdf8]'
                                  : isRareContract
                                    ? 'text-[#fb923c]'
                                    : 'text-[#f8fafc]'
                            }`}
                          >
                            {isTimed && <Timer className="h-4 w-4 shrink-0" />}
                            {isHighReward && <Trophy className="h-4 w-4 shrink-0 text-[#facc15]" />}
                            {c.title}
                          </h3>
                          <span
                            className={`text-[10px] font-bold whitespace-nowrap ${
                              isDone
                                ? 'text-[#22c55e]'
                                : isActive
                                  ? 'text-[#facc15]'
                                  : isHighReward
                                    ? 'text-[#facc15]'
                                    : isTimed
                                      ? 'text-[#38bdf8]'
                                      : isRareContract
                                        ? 'text-[#fb923c]'
                                        : 'text-[#64748b]'
                            }`}
                          >
                            {isDone
                              ? 'Wykonane'
                              : isActive
                                ? 'Aktywne'
                                : isHighReward
                                  ? 'Wysoka nagroda'
                                  : isTimed
                                    ? 'Wyzwanie'
                                    : isRareContract
                                      ? 'Rzadka nagroda'
                                      : 'Dostępne'}
                          </span>
                        </div>
                        <p className="mt-1.5 text-xs leading-relaxed text-[#cbd5e1]">{c.desc}</p>
                        <div className="mt-2 text-[11px] font-semibold text-[#38bdf8]">
                          Cel: {c.goalText}
                        </div>
                        {isHighReward && (
                          <div className="mt-1.5 inline-flex items-center gap-1 rounded bg-[#36280d] px-2 py-0.5 font-mono text-[10px] font-bold text-[#fde047] tabular-nums">
                            DUŻA PULA: {c.rewardKaucja} PLN · {c.rewardBottles} butelek
                          </div>
                        )}
                        {isTimed && (
                          <div className="mt-1.5 inline-flex items-center gap-1 rounded bg-[#0c273d] px-2 py-0.5 font-mono text-[10px] font-bold text-[#7dd3fc] tabular-nums">
                            {c.timeLimitSec} s · 0 regen. kondycji / turę
                          </div>
                        )}
                        {isActive && save.activeContract && c.type === 'kaucjomat' && (
                          <div className="mt-1 font-mono text-[11px] text-[#facc15] tabular-nums">
                            Butelki: {save.activeContract.progress}/{c.bottlesTarget} · Dług/PLN:{' '}
                            {save.activeContract.secondaryProgress}/{c.debtPayTarget}
                          </div>
                        )}
                      </div>

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#2d3548] pt-2.5">
                        <span className="font-mono text-[11px] font-bold text-[#facc15] tabular-nums">
                          +{c.rewardKaucja} PLN · +{c.rewardBottles} but.
                          {c.rewardDiscountPct ? ` · -${c.rewardDiscountPct}%` : ''}
                          {c.rewardRareMaterial ? ` · +${c.rewardRareMaterial} rzadki surowiec` : ''}
                        </span>
                        <div className="flex items-center gap-1.5">
                          {isTimed && (
                            <button
                              onClick={() => onStartFight({ nightMode: false, timedChallenge: true })}
                              disabled={player.arrested}
                              className="comic-btn flex items-center gap-1 rounded-lg bg-[#38bdf8] px-2.5 py-1 text-[11px] font-extrabold text-[#082f49] whitespace-nowrap hover:bg-[#7dd3fc]"
                            >
                              <Timer className="h-3 w-3" />
                              Start
                            </button>
                          )}
                          <button
                            onClick={() => onSelectContract(c.id)}
                            disabled={isActive}
                            className="comic-btn rounded-lg bg-[#212736] px-2.5 py-1 text-[11px] font-bold text-[#f8fafc] whitespace-nowrap hover:bg-[#2d364a]"
                          >
                            {isActive ? 'Wybrane' : isDone ? 'Powtórz' : 'Przyjmij'}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'pawn' && (
            <div>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg font-extrabold text-[#facc15]">
                    Lombard u Pana Mietka
                  </h2>
                  <p className="text-xs text-[#9aa5b8]">
                    Bronie jednoręczne można założyć na prawą lub lewą rękę. Para broni aktywuje
                    podwójny Szybki Cios (2 × 30 bazowo, 4 kondycji)!
                  </p>
                </div>
                {discountPct > 0 && (
                  <span className="font-mono text-xs font-bold text-[#4ade80] tabular-nums">
                    Twoja zniżka z Bajery/zleceń: -{discountPct}%
                  </span>
                )}
              </div>

              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {PAWN_SHOP_IDS.map((id) => {
                  const item = ITEMS[id];
                  const owned = player.ownedItems.includes(id);
                  const price = getDiscountedPrice(item.price, player);
                  const inMain = player.equipped.weapon === id;
                  const inOff = player.equipped.offhand === id;
                  const inOther =
                    player.equipped.armor === id || player.equipped.ammo === id;
                  const isEquipped = inMain || inOff || inOther;
                  const supportsColor = item.slot === 'weapon' || item.slot === 'ammo';
                  const selectedVariantId = player.weaponVariants?.[id] ?? 'default';
                  const selectedVariant =
                    WEAPON_COLOR_VARIANTS.find((v) => v.id === selectedVariantId) ??
                    WEAPON_COLOR_VARIANTS[0];

                  return (
                    <div
                      key={id}
                      className="flex flex-col justify-between rounded-xl border-2 border-[#090b0f] bg-[#121620] p-3.5"
                    >
                      <div>
                        <div className="flex items-start gap-2.5">
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border-2 border-[#090b0f] bg-[#1b2231]">
                            <PixelItemIcon
                              kind={item.visualKind}
                              size={30}
                              variantId={supportsColor ? selectedVariantId : undefined}
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-start justify-between gap-2">
                              <div className="font-display text-sm font-extrabold leading-tight text-[#f8fafc]">
                                {item.name}
                              </div>
                              <span className="font-mono text-xs font-bold text-[#facc15] tabular-nums whitespace-nowrap">
                                {owned ? 'Posiadane' : `${price} PLN`}
                              </span>
                            </div>
                          </div>
                        </div>
                        <p className="mt-1.5 text-xs text-[#cbd5e1]">{item.desc}</p>
                        <div className="mt-2 font-mono text-[11px] text-[#9aa5b8] tabular-nums">
                          {item.damage ? `DMG +${item.damage} ` : ''}
                          {item.defense ? `DEF +${item.defense} ` : ''}
                          {item.rangedBonus ? `Rzut +${item.rangedBonus} ` : ''}
                          {item.oneHanded ? '· Jednoręczna' : ''}
                        </div>

                        {supportsColor && (
                          <div className="mt-2.5 rounded-lg border border-[#242b3d] bg-[#0e121b] px-2.5 py-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[10px] font-bold text-[#9aa5b8]">
                                Kolor ikony:{' '}
                                <span style={{ color: selectedVariant.hex }}>
                                  {selectedVariant.label}
                                </span>
                              </span>
                            </div>
                            <div className="mt-1.5 flex items-center gap-1.5">
                              {WEAPON_COLOR_VARIANTS.map((variant) => {
                                const isActive = selectedVariantId === variant.id;
                                return (
                                  <button
                                    key={variant.id}
                                    type="button"
                                    onClick={() => onSetWeaponVariant(id, variant.id)}
                                    title={variant.label}
                                    aria-label={`Kolor ${variant.label} dla ${item.name}`}
                                    className={`h-5 w-5 rounded-full border-2 transition-transform hover:scale-110 ${
                                      isActive
                                        ? 'scale-110 border-[#f8fafc] ring-2 ring-[#facc15]'
                                        : 'border-[#090b0f] opacity-80 hover:opacity-100'
                                    }`}
                                    style={{ backgroundColor: variant.hex }}
                                  />
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {!owned ? (
                          <button
                            onClick={() => onBuyItem(id)}
                            disabled={player.kaucja < price}
                            className="comic-btn flex-1 rounded-lg bg-[#facc15] px-3 py-1.5 text-xs font-extrabold text-[#090b0f]"
                          >
                            Kup ({price} PLN)
                          </button>
                        ) : item.slot === 'weapon' && item.oneHanded ? (
                          <>
                            <button
                              onClick={() => onEquipItem(id, false)}
                              disabled={inMain}
                              className="comic-btn flex-1 rounded-lg bg-[#2563eb] px-2.5 py-1.5 text-[11px] font-bold text-white"
                            >
                              {inMain ? 'Prawa ✓' : 'Prawa ręka'}
                            </button>
                            <button
                              onClick={() => onEquipItem(id, true)}
                              disabled={inOff}
                              className="comic-btn flex-1 rounded-lg bg-[#16a34a] px-2.5 py-1.5 text-[11px] font-bold text-white"
                            >
                              {inOff ? 'Lewa ✓' : 'Lewa ręka'}
                            </button>
                          </>
                        ) : (
                          <button
                            onClick={() => onEquipItem(id, false)}
                            disabled={isEquipped}
                            className="comic-btn flex-1 rounded-lg bg-[#22c55e] px-3 py-1.5 text-xs font-extrabold text-[#052e16]"
                          >
                            {isEquipped ? 'Założone' : 'Załóż'}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'ufo' && (
            <div>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg font-extrabold text-[#4ade80]">
                    Stoisko Pana Ufola (W Lombardskiej Piwnicy)
                  </h2>
                  <p className="text-xs text-[#9aa5b8]">
                    Niby znalazł to za Biedronką po burzy. Kosmiczny sprzęt działa jak złoto!
                  </p>
                </div>
                <span className="font-mono text-xs font-bold text-[#4ade80] tabular-nums">
                  Zniżka: -{discountPct}%
                </span>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {UFO_SHOP_IDS.map((id) => {
                  const item = ITEMS[id];
                  const owned = player.ownedItems.includes(id);
                  const price = getDiscountedPrice(item.price, player);
                  const inMain = player.equipped.weapon === id;
                  const inOff = player.equipped.offhand === id;
                  const isEquipped =
                    inMain ||
                    inOff ||
                    player.equipped.ammo === id ||
                    player.equipped.accessory === id ||
                    player.equipped.boots === id;

                  return (
                    <div
                      key={id}
                      className="flex flex-col justify-between rounded-xl border-2 border-[#14532d] bg-[#0f1d18] p-4"
                    >
                      <div>
                        <div className="flex items-start gap-3">
                          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border-2 border-[#14532d] bg-[#0a1410]">
                            <PixelItemIcon kind={item.visualKind} size={34} />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-start justify-between gap-2">
                              <div className="font-display text-base font-extrabold leading-tight text-[#4ade80]">
                                {item.name}
                              </div>
                              <span className="font-mono text-xs font-bold text-[#facc15] tabular-nums whitespace-nowrap">
                                {owned ? 'Posiadane' : `${price} PLN`}
                              </span>
                            </div>
                          </div>
                        </div>
                        <p className="mt-1.5 text-xs leading-relaxed text-[#dcfce7]">{item.desc}</p>
                      </div>

                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {!owned ? (
                          <button
                            onClick={() => onBuyItem(id)}
                            disabled={player.kaucja < price}
                            className="comic-btn flex-1 rounded-lg bg-[#4ade80] px-3 py-2 text-xs font-extrabold text-[#052e16]"
                          >
                            Kup od Pana Ufola ({price} PLN)
                          </button>
                        ) : item.slot === 'weapon' && item.oneHanded ? (
                          <>
                            <button
                              onClick={() => onEquipItem(id, false)}
                              disabled={inMain}
                              className="comic-btn flex-1 rounded-lg bg-[#2563eb] px-3 py-1.5 text-xs font-bold text-white"
                            >
                              {inMain ? 'Prawa ✓' : 'Prawa ręka'}
                            </button>
                            <button
                              onClick={() => onEquipItem(id, true)}
                              disabled={inOff}
                              className="comic-btn flex-1 rounded-lg bg-[#16a34a] px-3 py-1.5 text-xs font-bold text-white"
                            >
                              {inOff ? 'Lewa ✓' : 'Lewa ręka'}
                            </button>
                          </>
                        ) : (
                          <button
                            onClick={() => onEquipItem(id, false)}
                            disabled={isEquipped}
                            className="comic-btn flex-1 rounded-lg bg-[#22c55e] px-3 py-1.5 text-xs font-extrabold text-[#052e16]"
                          >
                            {isEquipped ? 'Założone' : 'Załóż'}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'kiosk' && (
            <div>
              <h2 className="font-display text-lg font-extrabold text-[#fb7185]">
                Automat Zwrotny / Monopolowy
              </h2>
              <p className="text-xs text-[#9aa5b8]">
                Kup zapasy na walkę. W pojedynku możesz ich użyć w swojej turze, nie tracąc ciosu!
              </p>

              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                {(Object.keys(CONSUMABLES) as ConsumableId[]).map((cid) => {
                  const c = CONSUMABLES[cid];
                  const qty = player.consumables[cid];
                  const price = getDiscountedPrice(c.price, player);
                  return (
                    <div
                      key={cid}
                      className="flex flex-col justify-between rounded-xl border-2 border-[#090b0f] bg-[#121620] p-4"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-display text-base font-extrabold text-[#f8fafc]">
                            {c.name}
                          </span>
                          <span className="font-mono text-xs font-bold text-[#facc15] tabular-nums">
                            Masz: {qty}
                          </span>
                        </div>
                        <div className="mt-0.5 text-xs font-semibold text-[#38bdf8]">
                          {c.shortEffect}
                        </div>
                        <p className="mt-1.5 text-xs text-[#cbd5e1]">{c.desc}</p>
                      </div>

                      <div className="mt-3 flex flex-wrap gap-2">
                        <button
                          onClick={() => onBuyConsumable(cid)}
                          disabled={player.kaucja < price}
                          className="comic-btn flex-1 rounded-lg bg-[#facc15] px-3 py-1.5 text-xs font-extrabold text-[#090b0f]"
                        >
                          Kup ({price} PLN)
                        </button>
                        {(cid === 'soup' || cid === 'sauce') && qty > 0 && (
                          <button
                            onClick={() => onUseConsumableHub(cid)}
                            disabled={
                              (cid === 'soup' && player.hp >= player.maxHp) ||
                              (cid === 'sauce' && player.sauceActive)
                            }
                            className="comic-btn rounded-lg bg-[#22c55e] px-3 py-1.5 text-xs font-extrabold text-[#052e16]"
                          >
                            Użyj
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'gym' && (
            <div>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg font-extrabold text-[#a78bfa]">
                    Siłownia na Trzepaku
                  </h2>
                  <p className="text-xs text-[#9aa5b8]">
                    Wydawaj Kaucję na stałe podbicie statystyk albo rozdaj darmowe punkty za poziom!
                  </p>
                </div>
                {player.skillPoints > 0 && (
                  <span className="font-mono text-sm font-extrabold text-[#22c55e] tabular-nums">
                    Darmowe punkty za poziom: {player.skillPoints}
                  </span>
                )}
              </div>

              <div className="mt-4 space-y-2.5">
                {STAT_META.map((s) => {
                  const baseVal = player.stats[s.key];
                  const effVal = effStats[s.key];
                  const trainCost = 45 + baseVal * 22;
                  return (
                    <div
                      key={s.key}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-[#090b0f] bg-[#121620] px-4 py-3"
                    >
                      <div>
                        <div className="text-sm font-extrabold text-[#f8fafc]">
                          {s.label}:{' '}
                          <span className="font-mono text-[#facc15] tabular-nums">{effVal}</span>
                          {effVal > baseVal && (
                            <span className="ml-1.5 text-xs font-semibold text-[#4ade80]">
                              (+{effVal - baseVal} z ekwipunku)
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-[#9aa5b8]">{s.desc}</div>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {player.skillPoints > 0 && (
                          <button
                            onClick={() => onTrainStat(s.key, true)}
                            className="comic-btn rounded-lg bg-[#22c55e] px-3 py-1.5 text-xs font-extrabold text-[#052e16] whitespace-nowrap"
                          >
                            +1 (Za darmo)
                          </button>
                        )}
                        <button
                          onClick={() => onTrainStat(s.key, false)}
                          disabled={player.kaucja < trainCost}
                          className="comic-btn rounded-lg bg-[#a78bfa] px-3 py-1.5 text-xs font-extrabold text-[#090b0f] whitespace-nowrap"
                        >
                          Trenuj ({trainCost} PLN)
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'depot' && (
            <div>
              <h2 className="font-display text-lg font-extrabold text-[#22c55e]">
                Skup Puszek i Butelek
              </h2>
              <p className="text-xs text-[#9aa5b8]">
                Skup płaci równo <strong>40 PLN za każdą butelkę</strong>! Możesz też opylić rzadką
                Puszkę Plazmową za grubą gotówkę.
              </p>

              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="rounded-xl border-2 border-[#090b0f] bg-[#121620] p-4">
                  <div className="font-display text-base font-extrabold text-[#f8fafc]">
                    Zwrot butelek zwrotnych
                  </div>
                  <div className="mt-1 font-mono text-sm text-[#22c55e] tabular-nums">
                    Masz: {player.bottles} szt. = {player.bottles * GAME_CONSTANTS.BOTTLE_PRICE} PLN
                  </div>
                  <button
                    onClick={onSellBottles}
                    disabled={player.bottles <= 0}
                    className="comic-btn mt-3 w-full rounded-lg bg-[#22c55e] px-4 py-2.5 text-sm font-extrabold text-[#052e16]"
                  >
                    Sprzedaj wszystkie butelki
                  </button>
                </div>

                <div className="rounded-xl border-2 border-[#7c2d12] bg-[#1f130d] p-4">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border-2 border-[#7c2d12] bg-[#140c08]">
                      <PixelItemIcon kind="golden_copper" size={28} />
                    </div>
                    <div className="font-display text-base font-extrabold leading-tight text-[#fb923c]">
                      Miedziany Kabel (Rzadki surowiec)
                    </div>
                  </div>
                  <div className="mt-2 font-mono text-sm text-[#facc15] tabular-nums">
                    Masz: {player.rareMaterials ?? 0} szt. · 260 PLN / szt.
                  </div>
                  <button
                    onClick={onSellRareMaterial}
                    disabled={(player.rareMaterials ?? 0) <= 0}
                    className="comic-btn mt-3 w-full rounded-lg bg-[#fb923c] px-4 py-2.5 text-sm font-extrabold text-[#090b0f]"
                  >
                    {(player.rareMaterials ?? 0) > 0
                      ? 'Sprzedaj 1 szt. (+260 PLN)'
                      : 'Brak surowca (zlecenie nocne)'}
                  </button>
                </div>

                <div className="rounded-xl border-2 border-[#14532d] bg-[#0f1d18] p-4">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border-2 border-[#14532d] bg-[#0a1410]">
                      <PixelItemIcon kind="plasma_can" size={28} />
                    </div>
                    <div className="font-display text-base font-extrabold leading-tight text-[#4ade80]">
                      Wycena: Puszka Plazmowa
                    </div>
                  </div>
                  <div className="mt-2 font-mono text-sm text-[#facc15] tabular-nums">
                    Cena skupu: 320 PLN
                  </div>
                  <button
                    onClick={onSellPlasmaCan}
                    disabled={!player.ownedItems.includes('ufo_plasma_can')}
                    className="comic-btn mt-3 w-full rounded-lg bg-[#4ade80] px-4 py-2.5 text-sm font-extrabold text-[#052e16]"
                  >
                    {player.ownedItems.includes('ufo_plasma_can')
                      ? 'Sprzedaj Puszkę Plazmową (+320 PLN)'
                      : 'Nie posiadasz Puszki Plazmowej'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {tab === 'wardrobe' && (
            <div>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg font-extrabold text-[#facc15]">
                    Szafa na Klatce — Styl dresu i wzory za bossów
                  </h2>
                  <p className="text-xs text-[#9aa5b8]">
                    Pokonuj bossów na parkingu, aby odblokowywać unikalne kolory oraz wzory dresu.
                    Odblokowania zostają także w kolejnych nowych grach!
                  </p>
                </div>
                <span className="font-mono text-xs font-bold text-[#4ade80] tabular-nums">
                  Odblokowano:{' '}
                  {BOSS_TRACKSUIT_UNLOCKS.filter((u) => unlockedBossIds.includes(u.bossId)).length}/
                  {BOSS_TRACKSUIT_UNLOCKS.length} zestawów
                </span>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-[290px_1fr]">
                <div className="flex flex-col items-center">
                  <canvas
                    ref={wardrobeCanvasRef}
                    width={280}
                    height={250}
                    className="comic-border block w-full rounded-xl"
                  />
                  <div className="mt-2 text-center text-xs font-semibold text-[#cbd5e1]">
                    Aktualny styl: <span className="text-[#facc15]">{player.name}</span>
                  </div>
                </div>

                <div className="space-y-4">
                  <div>
                    <h3 className="mb-2 text-xs font-bold text-[#9aa5b8]">Kolory podstawowe</h3>
                    <div className="flex flex-wrap gap-2">
                      {TRACKSUIT_COLORS.map((c) => {
                        const active = player.appearance.tracksuit === c.value;
                        return (
                          <button
                            key={c.value}
                            onClick={() =>
                              onUpdateAppearance({ ...player.appearance, tracksuit: c.value })
                            }
                            className={`flex items-center gap-2 rounded-lg border-2 px-3 py-1.5 text-xs font-bold transition-colors ${
                              active
                                ? 'border-[#facc15] bg-[#242c3e] text-[#facc15]'
                                : 'border-[#090b0f] bg-[#121620] text-[#cbd5e1] hover:bg-[#1c2231]'
                            }`}
                          >
                            <span
                              className="h-3.5 w-3.5 rounded-sm border border-[#090b0f]"
                              style={{ backgroundColor: c.value }}
                            />
                            {c.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <h3 className="mb-2 text-xs font-bold text-[#9aa5b8]">
                      Kolory i wzory odblokowywane za bossów
                    </h3>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {BOSS_TRACKSUIT_UNLOCKS.map((u) => {
                        const unlocked = unlockedBossIds.includes(u.bossId);
                        const colorActive = player.appearance.tracksuit === u.color;
                        const patternActive = (player.appearance.pattern ?? 'classic') === u.pattern;
                        return (
                          <div
                            key={u.bossId}
                            className={`rounded-xl border-2 p-3 ${
                              unlocked
                                ? colorActive && patternActive
                                  ? 'border-[#facc15] bg-[#242c3e]'
                                  : 'border-[#090b0f] bg-[#121620]'
                                : 'border-[#090b0f] bg-[#0b0e15] opacity-70'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <span
                                  className="h-5 w-5 shrink-0 rounded border-2 border-[#090b0f]"
                                  style={{ backgroundColor: u.color }}
                                />
                                <div>
                                  <div className="font-display text-xs font-extrabold text-[#f8fafc]">
                                    {u.patternLabel}
                                  </div>
                                  <div className="text-[10.5px] font-semibold text-[#38bdf8]">
                                    {u.colorLabel}
                                  </div>
                                </div>
                              </div>
                              {!unlocked && <Lock className="h-3.5 w-3.5 text-[#64748b]" />}
                            </div>
                            <p className="mt-1.5 text-[11px] leading-snug text-[#cbd5e1]">
                              {unlocked ? u.patternDesc : `Pokonaj bossa: ${u.bossName}`}
                            </p>
                            {unlocked && (
                              <div className="mt-2 flex gap-1.5">
                                <button
                                  onClick={() =>
                                    onUpdateAppearance({
                                      ...player.appearance,
                                      tracksuit: u.color,
                                      stripes: u.stripeHint,
                                      pattern: u.pattern,
                                    })
                                  }
                                  className="comic-btn flex-1 rounded-lg bg-[#facc15] px-2.5 py-1 text-[11px] font-extrabold text-[#090b0f]"
                                >
                                  Załóż komplet
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <h3 className="mb-1.5 text-xs font-bold text-[#9aa5b8]">Wzór dresu</h3>
                      <div className="flex flex-wrap gap-1.5">
                        {TRACKSUIT_PATTERNS.map((p) => {
                          const unlocked = !p.bossId || unlockedBossIds.includes(p.bossId);
                          const active = (player.appearance.pattern ?? 'classic') === p.id;
                          return (
                            <button
                              key={p.id}
                              disabled={!unlocked}
                              onClick={() =>
                                onUpdateAppearance({ ...player.appearance, pattern: p.id })
                              }
                              className={`flex items-center gap-1 rounded-lg border-2 px-2.5 py-1 text-[11px] font-bold ${
                                active
                                  ? 'border-[#facc15] bg-[#242c3e] text-[#facc15]'
                                  : unlocked
                                    ? 'border-[#090b0f] bg-[#121620] text-[#cbd5e1]'
                                    : 'cursor-not-allowed border-[#090b0f] bg-[#0b0e15] text-[#64748b] opacity-65'
                              }`}
                            >
                              {p.label}
                              {!unlocked && <Lock className="h-3 w-3" />}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <h3 className="mb-1.5 text-xs font-bold text-[#9aa5b8]">Kolor pasków</h3>
                      <div className="flex flex-wrap gap-1.5">
                        {STRIPE_COLORS.map((s) => {
                          const active = player.appearance.stripes === s.value;
                          return (
                            <button
                              key={s.value}
                              onClick={() =>
                                onUpdateAppearance({ ...player.appearance, stripes: s.value })
                              }
                              className={`flex items-center gap-1.5 rounded-lg border-2 px-2.5 py-1 text-[11px] font-bold ${
                                active
                                  ? 'border-[#facc15] bg-[#242c3e] text-[#facc15]'
                                  : 'border-[#090b0f] bg-[#121620] text-[#cbd5e1]'
                              }`}
                            >
                              <span
                                className="h-3 w-3 rounded-sm border border-[#090b0f]"
                                style={{ backgroundColor: s.value }}
                              />
                              {s.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === 'police' && (
            <div>
              <h2 className="font-display text-lg font-extrabold text-[#38bdf8]">
                Komisariat Rewiru
              </h2>
              <p className="text-xs text-[#9aa5b8]">
                Po przegranej walce wracasz z połową HP i lądujesz tutaj. Kaucja wynosi{' '}
                <strong>{GAME_CONSTANTS.BAIL_COST} PLN</strong> — możesz zapłacić z ręki albo wziąć
                pożyczkę i spłacić ją z kolejnych nagród.
              </p>

              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-xl border-2 border-[#090b0f] bg-[#121620] p-4">
                  <div className="font-display text-base font-extrabold text-[#f8fafc]">
                    Status: {player.arrested ? 'Zatrzymany' : 'Wolny obywatel'}
                  </div>
                  <p className="mt-1 text-xs text-[#cbd5e1]">
                    {player.arrested
                      ? 'Wpłać kaucję, żeby ponownie wejść na parking pod dyskontem.'
                      : 'Nie masz teraz zatrzymania. Trzymaj gardę w górze!'}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      onClick={onPayBailCash}
                      disabled={!player.arrested || player.kaucja < GAME_CONSTANTS.BAIL_COST}
                      className="comic-btn flex-1 rounded-lg bg-[#22c55e] px-3 py-2 text-xs font-extrabold text-[#052e16]"
                    >
                      Wpłać kaucję (50 PLN)
                    </button>
                    <button
                      onClick={onPayBailLoan}
                      disabled={!player.arrested}
                      className="comic-btn flex-1 rounded-lg bg-[#ef4444] px-3 py-2 text-xs font-extrabold text-white"
                    >
                      Pożyczka (+50 PLN długu)
                    </button>
                  </div>
                </div>

                <div className="rounded-xl border-2 border-[#090b0f] bg-[#121620] p-4">
                  <div className="font-display text-base font-extrabold text-[#f8fafc]">
                    Aktualny dług: <span className="font-mono text-[#f87171] tabular-nums">{player.debt} PLN</span>
                  </div>
                  <p className="mt-1 text-xs text-[#cbd5e1]">
                    Spłata długu liczy się także do zlecenia „Kaucjomat”.
                  </p>
                  <button
                    onClick={() => onRepayDebt(Math.min(50, player.debt))}
                    disabled={player.debt <= 0 || player.kaucja < Math.min(50, player.debt)}
                    className="comic-btn mt-3 w-full rounded-lg bg-[#38bdf8] px-4 py-2 text-xs font-extrabold text-[#082f49]"
                  >
                    Spłać dług ({Math.min(50, player.debt || 50)} PLN)
                  </button>
                </div>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
