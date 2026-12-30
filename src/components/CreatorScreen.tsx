import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Lock, Minus, Plus, Shuffle, Swords } from 'lucide-react';
import { drawFighter } from '../game/canvasDraw';
import {
  BEARD_OPTIONS,
  BOSS_TRACKSUIT_UNLOCKS,
  CLASSES,
  GAME_CONSTANTS,
  GLASSES_OPTIONS,
  HAT_OPTIONS,
  ITEMS,
  SKIN_TONES,
  STAT_META,
  STRIPE_COLORS,
  TRACKSUIT_COLORS,
  TRACKSUIT_PATTERNS,
} from '../game/data';
import { computeMaxHp, computeMaxStamina } from '../game/persistence';
import type { Appearance, ClassId, StatKey, Stats, TracksuitPattern } from '../game/types';

interface CreatorScreenProps {
  unlockedBossIds: string[];
  onBack: () => void;
  onStart: (name: string, classId: ClassId, appearance: Appearance, stats: Stats) => void;
}

const RANDOM_NAMES = [
  'Szybki Sławek',
  'Marek z Trzepaka',
  'Dresowy Daniel',
  'Gruby Roman',
  'Bartek Kaucja',
  'Kuba Butelka',
];

export const CreatorScreen: React.FC<CreatorScreenProps> = ({
  unlockedBossIds,
  onBack,
  onStart,
}) => {
  const [name, setName] = useState('Szybki Sławek');
  const [classId, setClassId] = useState<ClassId>('recykling');
  const [appearance, setAppearance] = useState<Appearance>({
    tracksuit: TRACKSUIT_COLORS[0].value,
    stripes: STRIPE_COLORS[1].value,
    pattern: 'classic',
    hat: 'pompon',
    beard: 'bushy',
    glasses: 'shades',
    skin: SKIN_TONES[0],
  });
  const [stats, setStats] = useState<Stats>({
    sila: GAME_CONSTANTS.STARTING_STAT_VALUE,
    zwinnosc: GAME_CONSTANTS.STARTING_STAT_VALUE,
    wytrzymalosc: GAME_CONSTANTS.STARTING_STAT_VALUE,
    celnosc: GAME_CONSTANTS.STARTING_STAT_VALUE,
    bajera: GAME_CONSTANTS.STARTING_STAT_VALUE,
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const totalBase = GAME_CONSTANTS.STARTING_STAT_VALUE * 5;
  const currentTotal =
    stats.sila + stats.zwinnosc + stats.wytrzymalosc + stats.celnosc + stats.bajera;
  const remaining = GAME_CONSTANTS.STARTING_SKILL_POINTS - (currentTotal - totalBase);
  const cls = CLASSES[classId];

  const finalPreviewStats: Stats = {
    sila: stats.sila + (cls.bonus.sila ?? 0),
    zwinnosc: stats.zwinnosc + (cls.bonus.zwinnosc ?? 0),
    wytrzymalosc: stats.wytrzymalosc + (cls.bonus.wytrzymalosc ?? 0),
    celnosc: stats.celnosc + (cls.bonus.celnosc ?? 0),
    bajera: stats.bajera + (cls.bonus.bajera ?? 0),
  };

  useEffect(() => {
    const canvas = canvasRef.current;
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
      bg.addColorStop(0.7, '#334155');
      bg.addColorStop(1, '#181c26');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Floor stripe
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, h - 38, w, 38);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(w * 0.25, h - 22, w * 0.5, 6);

      drawFighter(ctx, {
        x: w / 2,
        y: h - 26,
        scale: 1.28,
        facing: 1,
        appearance,
        anim,
        time: t,
        mainWeaponKind: ITEMS[cls.starterWeapon]?.visualKind ?? 'fist',
        offhandKind: cls.starterOffhand ? ITEMS[cls.starterOffhand]?.visualKind ?? null : null,
      });

      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [appearance, cls]);

  const adjustStat = (key: StatKey, delta: number) => {
    if (delta > 0 && remaining <= 0) return;
    if (delta < 0 && stats[key] <= 1) return;
    setStats((prev) => ({ ...prev, [key]: prev[key] + delta }));
  };

  const randomizeLook = () => {
    const availColors = [
      ...TRACKSUIT_COLORS.map((c) => c.value),
      ...BOSS_TRACKSUIT_UNLOCKS.filter((u) => unlockedBossIds.includes(u.bossId)).map((u) => u.color),
    ];
    const availPatterns: TracksuitPattern[] = [
      'classic',
      ...BOSS_TRACKSUIT_UNLOCKS.filter((u) => unlockedBossIds.includes(u.bossId)).map((u) => u.pattern),
    ];
    setName(RANDOM_NAMES[Math.floor(Math.random() * RANDOM_NAMES.length)]);
    setAppearance({
      tracksuit: availColors[Math.floor(Math.random() * availColors.length)],
      stripes: STRIPE_COLORS[Math.floor(Math.random() * STRIPE_COLORS.length)].value,
      pattern: availPatterns[Math.floor(Math.random() * availPatterns.length)],
      hat: HAT_OPTIONS[Math.floor(Math.random() * HAT_OPTIONS.length)].value,
      beard: BEARD_OPTIONS[Math.floor(Math.random() * BEARD_OPTIONS.length)].value,
      glasses: GLASSES_OPTIONS[Math.floor(Math.random() * GLASSES_OPTIONS.length)].value,
      skin: SKIN_TONES[Math.floor(Math.random() * SKIN_TONES.length)],
    });
  };

  return (
    <div className="min-h-screen bg-[#0e1117] px-4 py-6 sm:px-8">
      <div className="mx-auto max-w-6xl">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl font-extrabold text-[#facc15] sm:text-3xl">
              Kreator Zawodnika
            </h1>
            <p className="text-sm text-[#9aa5b8]">
              Dostosuj dres, wybierz klasę i rozdaj 10 startowych punktów statystyk.
            </p>
          </div>
          <button
            onClick={onBack}
            className="comic-btn flex items-center gap-2 rounded-lg bg-[#212736] px-4 py-2 text-sm font-bold text-[#f8fafc] hover:bg-[#2c3549] whitespace-nowrap"
          >
            <ArrowLeft className="h-4 w-4" />
            Wróć do menu
          </button>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[360px_1fr]">
          {/* Left column: live fighter preview & appearance */}
          <div className="comic-border-lg rounded-xl bg-[#181c26] p-4">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-[#f8fafc]">Podgląd</h2>
              <button
                onClick={randomizeLook}
                className="flex items-center gap-1.5 rounded-md bg-[#242b3d] px-2.5 py-1 text-xs font-bold text-[#facc15] hover:bg-[#313b54]"
              >
                <Shuffle className="h-3.5 w-3.5" />
                Losuj styl
              </button>
            </div>

            <canvas
              ref={canvasRef}
              width={328}
              height={255}
              className="comic-border mb-4 block w-full rounded-lg"
            />

            <div className="space-y-3 text-sm">
              <div>
                <label className="mb-1 block text-xs font-bold text-[#9aa5b8]">Pseudonim</label>
                <input
                  type="text"
                  maxLength={20}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-lg border-2 border-[#090b0f] bg-[#10131b] px-3 py-2 font-bold text-[#f8fafc] focus:border-[#facc15] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block text-xs font-bold text-[#9aa5b8]">Kolor dresu</label>
                  <select
                    value={appearance.tracksuit}
                    onChange={(e) =>
                      setAppearance((a) => ({ ...a, tracksuit: e.target.value }))
                    }
                    className="w-full rounded-lg border-2 border-[#090b0f] bg-[#10131b] px-2.5 py-2 text-xs font-bold text-[#f8fafc]"
                  >
                    {TRACKSUIT_COLORS.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                    {BOSS_TRACKSUIT_UNLOCKS.map((u) => {
                      const unlocked = unlockedBossIds.includes(u.bossId);
                      return (
                        <option key={u.color} value={u.color} disabled={!unlocked}>
                          {unlocked ? `★ ${u.colorLabel}` : `Zablok.: ${u.colorLabel} (${u.bossName})`}
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-[#9aa5b8]">Paski</label>
                  <select
                    value={appearance.stripes}
                    onChange={(e) =>
                      setAppearance((a) => ({ ...a, stripes: e.target.value }))
                    }
                    className="w-full rounded-lg border-2 border-[#090b0f] bg-[#10131b] px-2.5 py-2 text-xs font-bold text-[#f8fafc]"
                  >
                    {STRIPE_COLORS.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <label className="font-bold text-[#9aa5b8]">Wzór dresu (odblokowania za bossów)</label>
                  <span className="font-mono text-[10px] font-bold text-[#facc15] tabular-nums">
                    {BOSS_TRACKSUIT_UNLOCKS.filter((u) => unlockedBossIds.includes(u.bossId)).length}/
                    {BOSS_TRACKSUIT_UNLOCKS.length}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {TRACKSUIT_PATTERNS.map((p) => {
                    const unlocked = !p.bossId || unlockedBossIds.includes(p.bossId);
                    const active = (appearance.pattern ?? 'classic') === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        disabled={!unlocked}
                        onClick={() => setAppearance((a) => ({ ...a, pattern: p.id }))}
                        title={unlocked ? p.desc : `Pokonaj: ${p.bossName}`}
                        className={`flex items-center justify-between gap-1 rounded-lg border-2 px-2 py-1.5 text-left text-[11px] font-bold transition-colors ${
                          active
                            ? 'border-[#facc15] bg-[#242c3e] text-[#facc15]'
                            : unlocked
                              ? 'border-[#090b0f] bg-[#10131b] text-[#cbd5e1] hover:bg-[#1b2231]'
                              : 'cursor-not-allowed border-[#090b0f] bg-[#0b0e15] text-[#64748b] opacity-70'
                        }`}
                      >
                        <span className="truncate">{p.label}</span>
                        {!unlocked && <Lock className="h-3 w-3 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-[#9aa5b8]">Czapka</label>
                  <select
                    value={appearance.hat}
                    onChange={(e) =>
                      setAppearance((a) => ({
                        ...a,
                        hat: e.target.value as Appearance['hat'],
                      }))
                    }
                    className="w-full rounded-lg border-2 border-[#090b0f] bg-[#10131b] px-2 py-2 text-xs font-bold text-[#f8fafc]"
                  >
                    {HAT_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-[#9aa5b8]">Broda</label>
                  <select
                    value={appearance.beard}
                    onChange={(e) =>
                      setAppearance((a) => ({
                        ...a,
                        beard: e.target.value as Appearance['beard'],
                      }))
                    }
                    className="w-full rounded-lg border-2 border-[#090b0f] bg-[#10131b] px-2 py-2 text-xs font-bold text-[#f8fafc]"
                  >
                    {BEARD_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-[#9aa5b8]">Okulary</label>
                  <select
                    value={appearance.glasses}
                    onChange={(e) =>
                      setAppearance((a) => ({
                        ...a,
                        glasses: e.target.value as Appearance['glasses'],
                      }))
                    }
                    className="w-full rounded-lg border-2 border-[#090b0f] bg-[#10131b] px-2 py-2 text-xs font-bold text-[#f8fafc]"
                  >
                    {GLASSES_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          </div>

          {/* Right column: Class selection + 10 stat points */}
          <div className="flex flex-col gap-5">
            <div className="comic-border-lg rounded-xl bg-[#181c26] p-4 sm:p-5">
              <h2 className="font-display mb-3 text-lg font-bold text-[#f8fafc]">
                1. Wybierz klasę startową
              </h2>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                {(Object.keys(CLASSES) as ClassId[]).map((cid) => {
                  const item = CLASSES[cid];
                  const selected = cid === classId;
                  return (
                    <button
                      key={cid}
                      onClick={() => setClassId(cid)}
                      className={`flex flex-col justify-between rounded-xl border-3 p-3.5 text-left transition-colors ${
                        selected
                          ? 'border-[#facc15] bg-[#242c3e]'
                          : 'border-[#090b0f] bg-[#131722] hover:bg-[#1c2231]'
                      }`}
                    >
                      <div>
                        <div className="font-display text-base font-extrabold text-[#facc15]">
                          {item.name}
                        </div>
                        <div className="mt-0.5 text-xs font-semibold text-[#38bdf8]">
                          {item.role}
                        </div>
                        <p className="mt-2 text-xs leading-relaxed text-[#cbd5e1]">
                          {item.desc}
                        </p>
                      </div>
                      <div className="mt-3 border-t border-[#2d3548] pt-2 text-[11px] font-semibold text-[#9aa5b8]">
                        Bestia: <span className="text-[#f8fafc]">{item.beast.name}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="comic-border-lg rounded-xl bg-[#181c26] p-4 sm:p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-lg font-bold text-[#f8fafc]">
                  2. Rozdaj punkty statystyk
                </h2>
                <span className="font-mono text-sm font-bold text-[#facc15] tabular-nums">
                  Pozostało: {remaining} / {GAME_CONSTANTS.STARTING_SKILL_POINTS}
                </span>
              </div>

              <div className="space-y-2.5">
                {STAT_META.map((s) => {
                  const classBonus = cls.bonus[s.key] ?? 0;
                  const total = stats[s.key] + classBonus;
                  return (
                    <div
                      key={s.key}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-lg border-2 border-[#090b0f] bg-[#121620] px-3.5 py-2.5"
                    >
                      <div>
                        <div className="text-sm font-bold text-[#f8fafc]">
                          {s.label}
                          {classBonus > 0 && (
                            <span className="ml-2 text-xs font-semibold text-[#22c55e]">
                              +{classBonus} z klasy
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-[#9aa5b8]">{s.desc}</div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => adjustStat(s.key, -1)}
                          disabled={stats[s.key] <= 1}
                          className="comic-btn flex h-9 w-9 items-center justify-center rounded-lg bg-[#212736] text-[#f8fafc] hover:bg-[#2d364a]"
                          aria-label={`Zmniejsz ${s.label}`}
                        >
                          <Minus className="h-4 w-4" />
                        </button>
                        <span className="w-8 text-center font-mono text-lg font-extrabold text-[#facc15] tabular-nums">
                          {total}
                        </span>
                        <button
                          onClick={() => adjustStat(s.key, 1)}
                          disabled={remaining <= 0}
                          className="comic-btn flex h-9 w-9 items-center justify-center rounded-lg bg-[#212736] text-[#f8fafc] hover:bg-[#2d364a]"
                          aria-label={`Zwiększ ${s.label}`}
                        >
                          <Plus className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#2d3548] pt-4 text-xs text-[#cbd5e1] tabular-nums">
                <div>
                  HP: <strong className="text-[#22c55e]">{computeMaxHp(finalPreviewStats)}</strong>
                  <span className="mx-2 text-[#64748b]">·</span>
                  Kondycja:{' '}
                  <strong className="text-[#38bdf8]">{computeMaxStamina(finalPreviewStats)}</strong>
                  <span className="mx-2 text-[#64748b]">·</span>
                  Zniżka w sklepie:{' '}
                  <strong className="text-[#facc15]">{finalPreviewStats.bajera * 2}%</strong>
                </div>

                <button
                  onClick={() => onStart(name, classId, appearance, stats)}
                  className="comic-btn flex items-center gap-2 rounded-xl bg-[#facc15] px-6 py-3 text-sm font-extrabold text-[#090b0f] hover:bg-[#fde047] whitespace-nowrap"
                >
                  <Swords className="h-4 w-4" />
                  Wyjdź na osiedle
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
