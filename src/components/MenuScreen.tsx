import React, { useEffect, useRef } from 'react';
import { BookOpen, Music2, Play, RotateCcw, Volume2 } from 'lucide-react';
import { ASSET_URLS } from '../game/assets';
import {
  createAmbientCars,
  createAmbientMotes,
  drawFighter,
  drawStageBackdrop,
} from '../game/canvasDraw';
import { ENEMIES, ITEMS } from '../game/data';
import { getSaveSummaryText } from '../game/persistence';
import type { AudioSettings, BeatTheme, SaveData } from '../game/types';

interface MenuScreenProps {
  save: SaveData | null;
  audio: AudioSettings;
  onAudioChange: (next: AudioSettings) => void;
  onNewGame: () => void;
  onContinue: () => void;
  onOpenEncyclopedia: () => void;
  onUnlockAudio: () => void;
}

const BEAT_OPTIONS: { id: BeatTheme; label: string }[] = [
  { id: 'chill', label: 'Chill 85 BPM' },
  { id: 'lofi_synth', label: 'Lo-fi Synth 94' },
  { id: 'trap', label: 'Trap 116 BPM' },
  { id: 'night', label: 'Nocny Bass 132' },
  { id: 'off', label: 'Cisza' },
];

export const MenuScreen: React.FC<MenuScreenProps> = ({
  save,
  audio,
  onAudioChange,
  onNewGame,
  onContinue,
  onOpenEncyclopedia,
  onUnlockAudio,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const modeRef = useRef<'day' | 'night'>(audio.beatTheme === 'night' ? 'night' : 'day');

  useEffect(() => {
    modeRef.current = audio.beatTheme === 'night' ? 'night' : 'day';
  }, [audio.beatTheme]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dayImg = new Image();
    dayImg.src = ASSET_URLS.parkingDay;
    const nightImg = new Image();
    nightImg.src = ASSET_URLS.alleyNight;

    const cars = createAmbientCars();
    const motes = createAmbientMotes(28);

    let raf = 0;
    let last = performance.now();
    let elapsed = 0;

    const idleAnim = {
      lungeX: 0,
      shakeX: 0,
      hitFlash: 0,
      squashY: 1,
      actionPose: 'idle' as const,
      poseTimer: 0,
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      elapsed += dt;

      const w = canvas.width;
      const h = canvas.height;
      const mode = modeRef.current;
      const bgImg = mode === 'night' ? nightImg : dayImg;

      drawStageBackdrop(ctx, w, h, bgImg, mode, elapsed, cars, motes, dt, {
        showTraffic: true,
        sirenActive: false,
      });

      const leftAppearance = save?.player.appearance ?? {
        tracksuit: '#2563eb',
        stripes: '#facc15',
        hat: 'pompon' as const,
        beard: 'bushy' as const,
        glasses: 'shades' as const,
        skin: '#f1c27d',
      };
      const leftMain = save ? ITEMS[save.player.equipped.weapon]?.visualKind ?? 'pipe' : 'pipe';
      const leftOff = save?.player.equipped.offhand
        ? ITEMS[save.player.equipped.offhand]?.visualKind ?? 'bottle'
        : 'bottle';

      const rightEnemy = ENEMIES[save ? save.nextEnemyIndex % ENEMIES.length : 2];

      drawFighter(ctx, {
        x: w * 0.25,
        y: h * 0.88,
        scale: 1.12,
        facing: 1,
        appearance: leftAppearance,
        anim: idleAnim,
        time: elapsed,
        mainWeaponKind: leftMain,
        offhandKind: leftOff,
        hasTalisman: save?.player.equipped.accessory === 'ufo_talisman',
        hasAntigravSlides: save?.player.equipped.boots === 'ufo_slides',
      });

      drawFighter(ctx, {
        x: w * 0.75,
        y: h * 0.88,
        scale: 1.12,
        facing: -1,
        appearance: rightEnemy.appearance,
        anim: idleAnim,
        time: elapsed + 1.1,
        mainWeaponKind: rightEnemy.weaponKind ?? 'pipe',
        offhandKind: rightEnemy.shieldKind ?? (rightEnemy.dualWield ? 'bottle' : null),
        enemyMeta: { archetype: rightEnemy.archetype, isBoss: rightEnemy.isBoss },
      });

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [save]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onUnlockAudio();
        if (save) onContinue();
        else onNewGame();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [save, onContinue, onNewGame, onUnlockAudio]);

  const summary = save ? getSaveSummaryText(save) : null;

  return (
    <div className="relative h-screen w-full overflow-hidden bg-[#0e1117]">
      {/* Full-viewport live animated street stage */}
      <canvas
        ref={canvasRef}
        width={1440}
        height={810}
        className="absolute inset-0 h-full w-full object-cover"
      />

      {/* Contrast scrim keeping the brawlers visible */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#090b0f]/82 via-[#090b0f]/35 to-[#090b0f]/88" />

      {/* Game shell foreground */}
      <div className="relative z-10 flex h-full flex-col justify-between p-5 sm:p-8 lg:p-10">
        {/* Top title lockup in calm upper sky */}
        <div className="mx-auto flex w-full max-w-5xl flex-col items-center pt-2 text-center">
          <svg
            viewBox="0 0 760 150"
            className="w-full max-w-[660px] drop-shadow-[0_6px_0_rgba(9,11,15,0.95)]"
            role="img"
            aria-label="Trapowa Żulerka"
          >
            <defs>
              <linearGradient id="tzGold" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#fef08a" />
                <stop offset="55%" stopColor="#facc15" />
                <stop offset="100%" stopColor="#d97706" />
              </linearGradient>
            </defs>
            <rect
              x="212"
              y="6"
              width="336"
              height="28"
              rx="6"
              fill="#ef4444"
              stroke="#090b0f"
              strokeWidth="4"
            />
            <text
              x="380"
              y="25"
              textAnchor="middle"
              fill="#fff"
              fontFamily="Outfit, sans-serif"
              fontWeight="800"
              fontSize="14"
              letterSpacing="2"
            >
              TUROWY RPG OSIEDLOWY
            </text>
            <text
              x="380"
              y="108"
              textAnchor="middle"
              fontFamily="Bricolage Grotesque, sans-serif"
              fontWeight="800"
              fontSize="78"
              fill="url(#tzGold)"
              stroke="#090b0f"
              strokeWidth="12"
              paintOrder="stroke fill"
              letterSpacing="-1"
            >
              TRAPOWA ŻULERKA
            </text>
            <text
              x="380"
              y="138"
              textAnchor="middle"
              fill="#e2e8f0"
              fontFamily="Outfit, sans-serif"
              fontWeight="600"
              fontSize="16"
              stroke="#090b0f"
              strokeWidth="4"
              paintOrder="stroke fill"
            >
              Parking pod dyskontem · Dwie rury · Osiedlowe bestie · Kaucja 40 PLN
            </text>
          </svg>
        </div>

        {/* Bottom action dock & audio console */}
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-4">
          <div className="flex flex-col items-center justify-center gap-3 sm:flex-row">
            {summary && (
              <button
                onClick={() => {
                  onUnlockAudio();
                  onContinue();
                }}
                className="comic-btn flex min-w-[290px] flex-col items-start rounded-xl bg-[#22c55e] px-5 py-3 text-left text-[#090b0f] hover:bg-[#4ade80]"
              >
                <span className="flex w-full items-center justify-between gap-2 text-base font-extrabold whitespace-nowrap">
                  <span className="flex items-center gap-2">
                    <Play className="h-4 w-4 fill-current" />
                    Kontynuuj grę
                  </span>
                  <span className="font-mono text-xs tabular-nums">Poz. {summary.level}</span>
                </span>
                <span className="mt-0.5 text-xs font-semibold text-[#052e16] tabular-nums">
                  {summary.name} · Wygrane: {summary.wins} · {summary.kaucja} PLN
                </span>
                {summary.arrested && (
                  <span className="mt-0.5 text-xs font-extrabold text-[#7f1d1d]">
                    Zatrzymany na komisariacie (kaucja 50 PLN)
                  </span>
                )}
              </button>
            )}

            <button
              onClick={() => {
                onUnlockAudio();
                onNewGame();
              }}
              className={`comic-btn flex items-center justify-center gap-2 rounded-xl px-7 py-4 text-base font-extrabold whitespace-nowrap shrink-0 ${
                summary
                  ? 'bg-[#facc15] text-[#090b0f] hover:bg-[#fde047]'
                  : 'bg-[#facc15] text-[#090b0f] hover:bg-[#fde047]'
              }`}
            >
              <RotateCcw className="h-5 w-5" />
              Nowa gra
            </button>

            <button
              onClick={() => {
                onUnlockAudio();
                onOpenEncyclopedia();
              }}
              className="comic-btn flex items-center justify-center gap-2 rounded-xl bg-[#1e2433] px-5 py-4 text-sm font-bold text-[#f8fafc] hover:bg-[#2a3347] whitespace-nowrap shrink-0"
            >
              <BookOpen className="h-4 w-4 text-[#facc15]" />
              Osiągnięcia i Encyklopedia
            </button>
          </div>

          {/* Audio controls bar: beat theme switcher + separate Music & SFX sliders */}
          <div className="comic-border mx-auto flex w-full max-w-4xl flex-col gap-3 rounded-xl bg-[#131722]/94 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-1.5">
              <Music2 className="mr-1 h-4 w-4 text-[#facc15]" />
              {BEAT_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  onClick={() => {
                    onUnlockAudio();
                    onAudioChange({ ...audio, beatTheme: opt.id });
                  }}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                    audio.beatTheme === opt.id
                      ? 'bg-[#facc15] text-[#090b0f]'
                      : 'bg-[#1e2433] text-[#cbd5e1] hover:bg-[#2c3549]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs text-[#cbd5e1]">
              <label className="flex items-center gap-2 whitespace-nowrap">
                <span className="font-semibold text-[#9aa5b8]">Muzyka</span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(audio.musicVolume * 100)}
                  onChange={(e) => {
                    onUnlockAudio();
                    onAudioChange({
                      ...audio,
                      musicVolume: Number(e.target.value) / 100,
                    });
                  }}
                  className="h-1.5 w-20 accent-[#facc15]"
                />
                <span className="w-7 text-right font-mono tabular-nums">
                  {Math.round(audio.musicVolume * 100)}
                </span>
              </label>

              <label className="flex items-center gap-2 whitespace-nowrap">
                <Volume2 className="h-3.5 w-3.5 text-[#38bdf8]" />
                <span className="font-semibold text-[#9aa5b8]">Efekty</span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(audio.sfxVolume * 100)}
                  onChange={(e) => {
                    onUnlockAudio();
                    onAudioChange({
                      ...audio,
                      sfxVolume: Number(e.target.value) / 100,
                    });
                  }}
                  className="h-1.5 w-20 accent-[#38bdf8]"
                />
                <span className="w-7 text-right font-mono tabular-nums">
                  {Math.round(audio.sfxVolume * 100)}
                </span>
              </label>
            </div>
          </div>

          <p className="text-center text-xs font-medium text-[#cbd5e1]/85">
            A / D lub strzałki: ruch w walce · 1–7: akcje bojowe · Enter: szybki start
          </p>
        </div>
      </div>
    </div>
  );
};
