import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ClipboardList,
  Flag,
  Flame,
  Heart,
  Medal,
  Moon,
  PawPrint,
  RotateCcw,
  Shield,
  ShieldCheck,
  Soup,
  Sparkles,
  Swords,
  Timer,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { ASSET_URLS } from '../game/assets';
import { audioEngine } from '../game/audio';
import {
  createAmbientCars,
  createAmbientCart,
  createAmbientMotes,
  drawBeast,
  drawCritFlash,
  drawFighter,
  drawFloatTexts,
  drawParticles,
  drawProjectiles,
  drawRollingCart,
  drawShockwaves,
  drawSlashArcs,
  drawSpeedLines,
  drawStageBackdrop,
} from '../game/canvasDraw';
import { CLASSES, CONSUMABLES, DISTRICT_MEDALS, GAME_CONSTANTS, ITEMS } from '../game/data';
import {
  getBeastHitChance,
  getEffectiveStats,
  getPlayerDefense,
  getPlayerDodgeChance,
  getPlayerMoveStep,
  getPlayerWeaponDamage,
  isDualWielding,
} from '../game/persistence';
import type {
  ActiveBeastState,
  CombatFloatText,
  CombatParticle,
  CombatProjectile,
  CombatResultSummary,
  CombatShockwave,
  CombatSlashArc,
  CombatSpeedLine,
  ConsumableId,
  EnemyDef,
  FighterAnimState,
  GearItem,
  PlayerState,
} from '../game/types';
import { PixelItemIcon } from './PixelItemIcon';

interface CombatScreenProps {
  initialPlayer: PlayerState;
  enemy: EnemyDef;
  nightMode: boolean;
  activeContractId: string | null;
  streakInfo: {
    active: boolean;
    fightsWon: number;
    targetFights: number;
    noStaminaRegen?: boolean;
    timeLimitSec?: number;
    remainingSec?: number;
    timedChallenge?: boolean;
  };
  unlockedMedalIds?: string[];
  isTimedChallenge?: boolean;
  noStaminaRegen?: boolean;
  initialTimeLeftSec?: number | null;
  muted: boolean;
  onToggleMute: () => void;
  onFinishCombat: (payload: {
    won: boolean;
    playerHp: number;
    playerStamina: number;
    sauceUsed: boolean;
    consumablesUsed: Record<ConsumableId, number>;
    usedRest: boolean;
    shoutsUsed: number;
    enemy: EnemyDef;
    nightMode: boolean;
    wasBoss: boolean;
    remainingSec?: number | null;
    timedOut?: boolean;
    critsLanded?: number;
  }) => CombatResultSummary;
  onReturnToHub: () => void;
  onNextStreakFight: () => void;
}

function makeAnim(): FighterAnimState {
  return {
    lungeX: 0,
    shakeX: 0,
    hitFlash: 0,
    squashY: 1,
    actionPose: 'idle',
    poseTimer: 0,
  };
}

function clamp(v: number, min: number, max: number) {
  return Math.max(min, Math.min(max, v));
}

function formatTimer(sec: number) {
  const s = Math.max(0, Math.floor(sec));
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

export const CombatScreen: React.FC<CombatScreenProps> = ({
  initialPlayer,
  enemy,
  nightMode,
  streakInfo,
  unlockedMedalIds = [],
  isTimedChallenge = false,
  noStaminaRegen = false,
  initialTimeLeftSec = null,
  muted,
  onToggleMute,
  onFinishCombat,
  onReturnToHub,
  onNextStreakFight,
}) => {
  const scaledMaxHp = nightMode ? Math.round(enemy.maxHp * 1.2) : enemy.maxHp;
  const scaledDmg = nightMode ? Math.round(enemy.damage * 1.2) : enemy.damage;

  const [playerHp, setPlayerHp] = useState(Math.max(1, initialPlayer.hp));
  const [playerGhostHp, setPlayerGhostHp] = useState(Math.max(1, initialPlayer.hp));
  const [playerStamina, setPlayerStamina] = useState(initialPlayer.stamina);
  const [enemyHp, setEnemyHp] = useState(scaledMaxHp);
  const [enemyGhostHp, setEnemyGhostHp] = useState(scaledMaxHp);
  const [enemyHpFlash, setEnemyHpFlash] = useState(0);
  const [playerHpFlash, setPlayerHpFlash] = useState(0);
  const [enemyStamina, setEnemyStamina] = useState(enemy.maxStamina);
  const [sauceActive, setSauceActive] = useState(initialPlayer.sauceActive);
  const [consumables, setConsumables] = useState<Record<ConsumableId, number>>({
    ...initialPlayer.consumables,
  });
  const [consumablesUsed, setConsumablesUsed] = useState<Record<ConsumableId, number>>({
    energy: 0,
    soup: 0,
    sauce: 0,
  });

  const [playerX, setPlayerX] = useState(290);
  const [enemyX, setEnemyX] = useState(770);
  const [turn, setTurn] = useState<'player' | 'enemy' | 'busy' | 'ended'>('player');
  const [beastTurnsLeft, setBeastTurnsLeft] = useState(0);
  const [enemyStunned, setEnemyStunned] = useState(false);
  const [playerStunned, setPlayerStunned] = useState(false);
  const [enemyGuardTurns, setEnemyGuardTurns] = useState(0);
  const [enemyPhase2, setEnemyPhase2] = useState(false);
  const [enemyScanBoost, setEnemyScanBoost] = useState(false);
  const [enemyTurnCount, setEnemyTurnCount] = useState(0);
  const [usedRest, setUsedRest] = useState(false);
  const [shoutsUsed, setShoutsUsed] = useState(0);
  const [timeLeftSec, setTimeLeftSec] = useState<number | null>(
    isTimedChallenge ? (initialTimeLeftSec ?? 90) : null
  );
  const [logs, setLogs] = useState<string[]>([
    isTimedChallenge
      ? `Wyzwanie czasowe! ${initialTimeLeftSec ?? 90} s na pokonanie 2 rywali — BRAK regeneracji kondycji między turami!`
      : nightMode
        ? `Nocny patrol! W ciemnej alejce czeka wzmocniony ${enemy.name}.`
        : `Pojedynek rozpoczęty: ${initialPlayer.name} kontra ${enemy.name}!`,
    enemy.taunts[0] ? `${enemy.name}: „${enemy.taunts[0]}”` : '',
  ].filter(Boolean));
  const [summary, setSummary] = useState<CombatResultSummary | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const arenaWrapRef = useRef<HTMLDivElement | null>(null);
  const worldRef = useRef({
    playerX: 290,
    enemyX: 770,
    pAnim: makeAnim(),
    eAnim: makeAnim(),
    beast: null as ActiveBeastState | null,
    floats: [] as CombatFloatText[],
    particles: [] as CombatParticle[],
    projectiles: [] as CombatProjectile[],
    shockwaves: [] as CombatShockwave[],
    slashArcs: [] as CombatSlashArc[],
    speedLines: [] as CombatSpeedLine[],
    shake: 0,
    shakeTilt: 0,
    critFlash: 0,
    hitstop: 0,
    floatId: 1,
    enemyStunned: false,
    enemyGuardTurns: 0,
    enemyPhase2: false,
  });

  const timeoutIdsRef = useRef<number[]>([]);
  const finishedRef = useRef(false);

  const dualWield = isDualWielding(initialPlayer);
  const effStats = getEffectiveStats(initialPlayer);
  const playerDefense = getPlayerDefense(initialPlayer);
  const playerDodge = getPlayerDodgeChance(initialPlayer);
  const playerMoveStep = getPlayerMoveStep(initialPlayer);
  const beastDef = CLASSES[initialPlayer.classId].beast;
  const mainItem = ITEMS[initialPlayer.equipped.weapon];
  const offItem = initialPlayer.equipped.offhand ? ITEMS[initialPlayer.equipped.offhand] : null;
  const ammoItem = initialPlayer.equipped.ammo ? ITEMS[initialPlayer.equipped.ammo] : null;
  const enemyDodge = clamp(5 + enemy.stats.zwinnosc * 3, 5, 42);
  const distance = Math.abs(enemyX - playerX);
  const inMelee = distance <= GAME_CONSTANTS.MELEE_RANGE;
  const dmgMult = sauceActive ? 1.3 : 1;

  // Keep animation world synced with React state
  useEffect(() => {
    worldRef.current.playerX = playerX;
    worldRef.current.enemyX = enemyX;
    worldRef.current.enemyStunned = enemyStunned;
    worldRef.current.enemyGuardTurns = enemyGuardTurns;
    worldRef.current.enemyPhase2 = enemyPhase2;
  }, [playerX, enemyX, enemyStunned, enemyGuardTurns, enemyPhase2]);

  // Smooth trailing ghost HP bars after damage (and instant catch-up on heal)
  useEffect(() => {
    if (playerHp >= playerGhostHp) {
      setPlayerGhostHp(playerHp);
      return;
    }
    const id = window.setTimeout(() => setPlayerGhostHp(playerHp), 220);
    return () => window.clearTimeout(id);
  }, [playerHp, playerGhostHp]);

  useEffect(() => {
    if (enemyHp >= enemyGhostHp) {
      setEnemyGhostHp(enemyHp);
      return;
    }
    const id = window.setTimeout(() => setEnemyGhostHp(enemyHp), 220);
    return () => window.clearTimeout(id);
  }, [enemyHp, enemyGhostHp]);

  // Clear pending timers on unmount
  useEffect(() => {
    return () => {
      timeoutIdsRef.current.forEach((id) => window.clearTimeout(id));
      timeoutIdsRef.current = [];
    };
  }, []);

  const schedule = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timeoutIdsRef.current.push(id);
    return id;
  }, []);

  const addLog = useCallback((msg: string) => {
    setLogs((prev) => [msg, ...prev].slice(0, 12));
  }, []);

  const spawnFloat = useCallback(
    (
      x: number,
      y: number,
      text: string,
      color: string,
      scale = 1,
      style: CombatFloatText['style'] = 'normal',
      rot?: number
    ) => {
      const w = worldRef.current;
      const isCrit = style === 'crit';
      w.floats.push({
        id: w.floatId++,
        x,
        y,
        vy: isCrit ? -44 : -56,
        text,
        color,
        scale,
        life: isCrit ? 1.38 : 1.05,
        maxLife: isCrit ? 1.38 : 1.05,
        style,
        rot,
      });
    },
    []
  );

  const spawnBurst = useCallback((x: number, y: number, color: string, count = 14) => {
    const w = worldRef.current;
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 70 + Math.random() * 210;
      w.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 60,
        size: 3 + Math.random() * 5,
        color,
        life: 0.4 + Math.random() * 0.35,
        maxLife: 0.75,
        gravity: 480,
      });
    }
  }, []);

  const spawnCritImpact = useCallback(
    (x: number, y: number, color = '#facc15', strong = true) => {
      const w = worldRef.current;
      w.shake = Math.max(w.shake, strong ? 28 : 16);
      w.shakeTilt = strong ? 0.022 : 0.009;
      w.critFlash = strong ? 1 : 0.48;
      w.hitstop = Math.max(w.hitstop, strong ? 0.09 : 0.045);
      if (strong && arenaWrapRef.current) {
        const el = arenaWrapRef.current;
        el.classList.remove('arena-crit-shake');
        void el.offsetWidth;
        el.classList.add('arena-crit-shake');
      }
      if (x >= (worldRef.current.playerX + worldRef.current.enemyX) / 2) {
        setEnemyHpFlash((k) => k + 1);
      } else {
        setPlayerHpFlash((k) => k + 1);
      }

      w.shockwaves.push({
        x,
        y,
        r: 12,
        maxR: strong ? 175 : 95,
        color,
        life: strong ? 0.42 : 0.28,
        maxLife: strong ? 0.42 : 0.28,
      });
      if (strong) {
        w.shockwaves.push({
          x,
          y,
          r: 6,
          maxR: 118,
          color: '#ffffff',
          life: 0.28,
          maxLife: 0.28,
        });
        w.shockwaves.push({
          x,
          y,
          r: 18,
          maxR: 210,
          color: '#ef4444',
          life: 0.48,
          maxLife: 0.48,
        });
      }

      const lineCount = strong ? 20 : 7;
      for (let i = 0; i < lineCount; i++) {
        const angle = (i / lineCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.22;
        w.speedLines.push({
          x,
          y,
          angle,
          len: 44 + Math.random() * 52,
          offset: 26 + Math.random() * 24,
          color: i % 3 === 0 ? '#ffffff' : i % 2 === 0 ? color : '#fef08a',
          life: 0.28 + Math.random() * 0.14,
          maxLife: 0.42,
        });
      }
      spawnBurst(x, y, color, strong ? 22 : 14);
      if (strong) {
        spawnBurst(x, y, '#ef4444', 12);
        // Dramatic elongated sparks & spinning comic stars
        for (let i = 0; i < 18; i++) {
          const angle = Math.random() * Math.PI * 2;
          const speed = 150 + Math.random() * 310;
          w.particles.push({
            x,
            y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - 90,
            size: 3.5 + Math.random() * 4.5,
            color: i % 3 === 0 ? '#ffffff' : i % 2 === 0 ? '#facc15' : '#fb923c',
            life: 0.55 + Math.random() * 0.35,
            maxLife: 0.9,
            gravity: 540,
            shape: 'spark',
          });
        }
        for (let i = 0; i < 8; i++) {
          const angle = Math.random() * Math.PI * 2;
          const speed = 90 + Math.random() * 190;
          w.particles.push({
            x,
            y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - 120,
            size: 4.5 + Math.random() * 4,
            color: i % 2 === 0 ? '#fef08a' : '#ef4444',
            life: 0.6 + Math.random() * 0.3,
            maxLife: 0.9,
            gravity: 340,
            shape: 'star',
          });
        }
      }
    },
    [spawnBurst]
  );

  const spawnDualComboFx = useCallback(
    (
      attackerX: number,
      targetX: number,
      weaponKind: GearItem['visualKind'],
      hitIndex: number,
      hitsCount: number
    ) => {
      const w = worldRef.current;
      const primaryColor =
        weaponKind === 'crowbar_ufo'
          ? '#4ade80'
          : weaponKind === 'stun_baton'
            ? '#38bdf8'
            : weaponKind === 'bottle'
              ? '#22c55e'
              : '#facc15';
      const secondaryColor =
        weaponKind === 'crowbar_ufo'
          ? '#bbf7d0'
          : weaponKind === 'stun_baton'
            ? '#facc15'
            : weaponKind === 'bottle'
              ? '#bbf7d0'
              : '#f97316';

      // Sweeping criss-cross slash arc on the target
      const angleSets = [
        { start: -Math.PI * 0.72, end: Math.PI * 0.12 },
        { start: Math.PI * 0.18, end: Math.PI * 0.92 },
        { start: -Math.PI * 0.95, end: -Math.PI * 0.05 },
      ];
      const arc = angleSets[hitIndex % angleSets.length];
      w.slashArcs.push({
        x: targetX - 10 + (hitIndex - 0.5) * 14,
        y: 222 - hitIndex * 8,
        radius: 54 + hitIndex * 10,
        startAngle: arc.start,
        endAngle: arc.end,
        color: primaryColor,
        coreColor: '#ffffff',
        life: 0.28 + hitIndex * 0.04,
        maxLife: 0.34,
        thickness: 12 + hitIndex * 2,
      });

      // Directional spark spray away from impact
      for (let i = 0; i < 16; i++) {
        const angle = -Math.PI * 0.45 + Math.random() * Math.PI * 0.9;
        const spd = 140 + Math.random() * 260;
        w.particles.push({
          x: targetX - 8,
          y: 220 + (Math.random() - 0.5) * 34,
          vx: Math.cos(angle) * spd,
          vy: Math.sin(angle) * spd - 70,
          size: 2.5 + Math.random() * 4.5,
          color: i % 3 === 0 ? '#ffffff' : i % 2 === 0 ? primaryColor : secondaryColor,
          life: 0.36 + Math.random() * 0.28,
          maxLife: 0.64,
          gravity: 520,
        });
      }

      // Attacker lunge dust puff
      for (let i = 0; i < 6; i++) {
        w.particles.push({
          x: attackerX + Math.random() * 28,
          y: 298 + Math.random() * 10,
          vx: -30 - Math.random() * 65,
          vy: -18 - Math.random() * 45,
          size: 4 + Math.random() * 5,
          color: '#cbd5e1',
          life: 0.32 + Math.random() * 0.2,
          maxLife: 0.52,
          gravity: 90,
        });
      }

      // Final hit burst ring & speed lines
      if (hitIndex === hitsCount - 1) {
        w.shockwaves.push({
          x: targetX,
          y: 224,
          r: 10,
          maxR: 118,
          color: primaryColor,
          life: 0.28,
          maxLife: 0.28,
        });
        for (let i = 0; i < 8; i++) {
          const ang = (i / 8) * Math.PI * 2 + 0.15;
          w.speedLines.push({
            x: targetX,
            y: 224,
            angle: ang,
            len: 28 + Math.random() * 26,
            offset: 24 + Math.random() * 14,
            color: i % 2 === 0 ? primaryColor : '#ffffff',
            life: 0.22,
            maxLife: 0.22,
          });
        }
      }
    },
    []
  );

  const spawnProjectile = useCallback(
    (
      startX: number,
      targetX: number,
      kind: CombatProjectile['kind'],
      color: string
    ) => {
      worldRef.current.projectiles.push({
        x: startX,
        y: 235,
        startX,
        targetX,
        startY: 235,
        targetY: 235,
        t: 0,
        speed: kind === 'shout' ? 2.6 : 2.2,
        kind,
        color,
        rotation: 0,
      });
    },
    []
  );

  // Hit chance calculations displayed on buttons
  const calcPlayerHitChance = (kind: 'quick' | 'normal' | 'heavy' | 'throw' | 'shout') => {
    const wpnBonus = (mainItem?.hitBonus ?? 0) + (offItem?.slot === 'weapon' ? offItem.hitBonus ?? 0 : 0);
    if (kind === 'shout') {
      return Math.round(clamp(74 + effStats.bajera * 3.5 - enemy.stats.bajera * 1.6, 48, 96));
    }
    if (kind === 'throw') {
      const distPenalty = distance < 130 ? 8 : 0;
      return Math.round(clamp(68 + effStats.celnosc * 4 - enemyDodge * 0.45 - distPenalty, 36, 95));
    }
    if (kind === 'quick') {
      return Math.round(clamp(82 + effStats.celnosc * 3.5 + wpnBonus - enemyDodge * 0.4, 42, 97));
    }
    if (kind === 'normal') {
      return Math.round(clamp(70 + effStats.celnosc * 3.8 + wpnBonus - enemyDodge * 0.55, 34, 94));
    }
    return Math.round(clamp(50 + effStats.celnosc * 3.6 + wpnBonus - enemyDodge * 0.65, 22, 86));
  };

  // Main 60fps Canvas Simulation & Render Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const bgImg = new Image();
    bgImg.src = nightMode ? ASSET_URLS.alleyNight : ASSET_URLS.parkingDay;
    const cars = createAmbientCars();
    const cart = createAmbientCart();
    const motes = createAmbientMotes(22);

    let raf = 0;
    let last = performance.now();
    let elapsed = 0;

    const decayAnim = (a: FighterAnimState, dt: number) => {
      a.lungeX *= Math.pow(0.002, dt);
      a.shakeX *= Math.pow(0.0005, dt);
      a.hitFlash = Math.max(0, a.hitFlash - dt * 4.5);
      a.squashY += (1 - a.squashY) * Math.min(1, dt * 14);
      if (a.poseTimer > 0) {
        a.poseTimer -= dt;
        if (a.poseTimer <= 0) a.actionPose = 'idle';
      }
    };

    const tick = (now: number) => {
      const rawDt = (now - last) / 1000;
      last = now;
      const dt = Math.min(0.05, rawDt);
      elapsed += dt;

      const world = worldRef.current;
      const simDt = world.hitstop > 0 ? 0 : dt;
      if (world.hitstop > 0) world.hitstop = Math.max(0, world.hitstop - dt);
      world.shake = Math.max(0, world.shake - dt * 36);
      world.shakeTilt = Math.max(0, world.shakeTilt - dt * 0.055);
      world.critFlash = Math.max(0, world.critFlash - dt * 4.5);

      decayAnim(world.pAnim, dt);
      decayAnim(world.eAnim, dt);

      if (world.beast) {
        world.beast.attackAnim = Math.max(0, world.beast.attackAnim - dt * 3.5);
        const targetX = world.beast.attackAnim > 0.2 ? world.enemyX - 64 : world.playerX + 68;
        world.beast.x += (targetX - world.beast.x) * Math.min(1, dt * 10);
      }

      // Update projectiles
      for (let i = world.projectiles.length - 1; i >= 0; i--) {
        const p = world.projectiles[i];
        p.t += simDt * p.speed;
        const arc = p.kind === 'shout' ? 0 : -Math.sin(Math.min(1, p.t) * Math.PI) * 78;
        p.x = p.startX + (p.targetX - p.startX) * Math.min(1, p.t);
        p.y = p.startY + (p.targetY - p.startY) * Math.min(1, p.t) + arc;
        p.rotation += p.kind === 'shout' ? 0 : simDt * 12;
        if (p.t >= 1) world.projectiles.splice(i, 1);
      }

      // Update shockwaves, slash arcs & speed lines
      for (let i = world.shockwaves.length - 1; i >= 0; i--) {
        world.shockwaves[i].life -= dt;
        if (world.shockwaves[i].life <= 0) world.shockwaves.splice(i, 1);
      }
      for (let i = world.slashArcs.length - 1; i >= 0; i--) {
        world.slashArcs[i].life -= dt;
        if (world.slashArcs[i].life <= 0) world.slashArcs.splice(i, 1);
      }
      for (let i = world.speedLines.length - 1; i >= 0; i--) {
        world.speedLines[i].life -= dt;
        world.speedLines[i].offset += dt * 210;
        if (world.speedLines[i].life <= 0) world.speedLines.splice(i, 1);
      }

      // Update particles
      for (let i = world.particles.length - 1; i >= 0; i--) {
        const pt = world.particles[i];
        pt.life -= simDt;
        pt.vy += pt.gravity * simDt;
        pt.x += pt.vx * simDt;
        pt.y += pt.vy * simDt;
        if (pt.life <= 0) world.particles.splice(i, 1);
      }

      // Update float texts
      for (let i = world.floats.length - 1; i >= 0; i--) {
        const f = world.floats[i];
        f.life -= dt;
        f.y += f.vy * dt;
        f.vy *= Math.pow(0.18, dt);
        if (f.life <= 0) world.floats.splice(i, 1);
      }

      const w = canvas.width;
      const h = canvas.height;
      const groundY = h - 46;

      ctx.save();
      if (world.shake > 0.2 || world.shakeTilt > 0.001) {
        ctx.translate(w / 2, h / 2);
        if (world.shakeTilt > 0.001) {
          ctx.rotate((Math.random() - 0.5) * world.shakeTilt * 2);
        }
        ctx.translate(
          -w / 2 + (Math.random() - 0.5) * world.shake * 2,
          -h / 2 + (Math.random() - 0.5) * world.shake * 1.5
        );
      }

      drawStageBackdrop(
        ctx,
        w,
        h,
        bgImg,
        nightMode ? 'night' : 'day',
        elapsed,
        cars,
        motes,
        simDt,
        { showTraffic: true, sirenActive: world.enemyPhase2 }
      );

      // Animated rolling shopping cart crossing the parking lot behind the fighters
      drawRollingCart(ctx, cart, w, groundY - 28, simDt, elapsed, nightMode);

      // Subtle range guide line between fighters
      const d = Math.abs(world.enemyX - world.playerX);
      ctx.save();
      ctx.strokeStyle = d <= GAME_CONSTANTS.MELEE_RANGE ? '#facc15' : 'rgba(248,250,252,0.28)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(world.playerX, groundY + 4);
      ctx.lineTo(world.enemyX, groundY + 4);
      ctx.stroke();
      ctx.restore();

      // Player
      drawFighter(ctx, {
        x: world.playerX,
        y: groundY,
        scale: 1.06,
        facing: 1,
        appearance: initialPlayer.appearance,
        anim: world.pAnim,
        time: elapsed,
        mainWeaponKind: mainItem?.visualKind ?? 'fist',
        offhandKind: offItem?.visualKind ?? null,
        hasTalisman: initialPlayer.equipped.accessory === 'ufo_talisman',
        hasAntigravSlides: initialPlayer.equipped.boots === 'ufo_slides',
      });

      // Enemy
      drawFighter(ctx, {
        x: world.enemyX,
        y: groundY,
        scale: enemy.isBoss ? 1.15 : 1.05,
        facing: -1,
        appearance: enemy.appearance,
        anim: world.eAnim,
        time: elapsed + 1.4,
        mainWeaponKind: enemy.weaponKind ?? 'pipe',
        offhandKind: enemy.shieldKind ?? (enemy.dualWield ? 'bottle' : null),
        enemyMeta: { archetype: enemy.archetype, isBoss: enemy.isBoss },
        stunned: world.enemyStunned,
        guardUp: world.enemyGuardTurns > 0,
        phase2: world.enemyPhase2,
      });

      // Alley Beast sprite (no badge covering the beast!)
      if (world.beast) {
        drawBeast(ctx, world.beast, elapsed);
      }

      drawProjectiles(ctx, world.projectiles);
      drawShockwaves(ctx, world.shockwaves);
      drawSlashArcs(ctx, world.slashArcs);
      drawSpeedLines(ctx, world.speedLines);
      drawParticles(ctx, world.particles);
      drawCritFlash(ctx, w, h, world.critFlash);
      drawFloatTexts(ctx, world.floats);

      ctx.restore();
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [enemy, initialPlayer, mainItem, nightMode, offItem]);

  const timeLeftRef = useRef<number | null>(timeLeftSec);
  const playerHpRef = useRef(playerHp);
  const playerStamRef = useRef(playerStamina);
  const usedRestRef = useRef(usedRest);
  const shoutsUsedRef = useRef(shoutsUsed);

  useEffect(() => {
    timeLeftRef.current = timeLeftSec;
    playerHpRef.current = playerHp;
    playerStamRef.current = playerStamina;
    usedRestRef.current = usedRest;
    shoutsUsedRef.current = shoutsUsed;
  }, [timeLeftSec, playerHp, playerStamina, usedRest, shoutsUsed]);

  const critsLandedRef = useRef(0);

  const finishFight = useCallback(
    (
      won: boolean,
      finalPHp: number,
      finalPStam: number,
      finalRest: boolean,
      finalShouts: number,
      timedOut = false
    ) => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      setTurn('ended');
      worldRef.current.beast = null;
      audioEngine.sfx(won && !timedOut ? 'win' : 'lose');

      const result = onFinishCombat({
        won: won && !timedOut,
        playerHp: finalPHp,
        playerStamina: finalPStam,
        sauceUsed: initialPlayer.sauceActive || sauceActive,
        consumablesUsed,
        usedRest: finalRest,
        shoutsUsed: finalShouts,
        enemy,
        nightMode,
        wasBoss: enemy.isBoss,
        remainingSec: isTimedChallenge ? timeLeftRef.current : null,
        timedOut,
        critsLanded: critsLandedRef.current,
      });
      setSummary(result);
    },
    [
      consumablesUsed,
      enemy,
      initialPlayer.sauceActive,
      isTimedChallenge,
      nightMode,
      onFinishCombat,
      sauceActive,
    ]
  );

  // Countdown timer for timed challenge
  useEffect(() => {
    if (!isTimedChallenge || turn === 'ended') return;
    const id = window.setInterval(() => {
      setTimeLeftSec((prev) => {
        if (prev === null) return null;
        if (prev <= 1) {
          window.clearInterval(id);
          if (!finishedRef.current) {
            addLog('Czas wyzwania minął! Porażka.');
            finishFight(
              false,
              playerHpRef.current,
              playerStamRef.current,
              usedRestRef.current,
              shoutsUsedRef.current,
              true
            );
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [addLog, finishFight, isTimedChallenge, turn]);

  const regenPlayerStamina = useCallback(() => {
    if (noStaminaRegen) return;
    setPlayerStamina((s) => Math.min(initialPlayer.maxStamina, s + 9));
  }, [initialPlayer.maxStamina, noStaminaRegen]);

  // Execute enemy AI turn (after player's turn and any active beast attack)
  const runEnemyTurn = useCallback(
    (curPlayerHp: number, curEnemyHp: number, curEnemyStam: number, curPlayerStam: number, curRest: boolean, curShouts: number) => {
      if (finishedRef.current) return;
      if (curEnemyHp <= 0) {
        finishFight(true, curPlayerHp, curPlayerStam, curRest, curShouts);
        return;
      }

      // Boss Komendant Phase 2 check
      let p2 = enemyPhase2;
      if (enemy.archetype === 'komendant' && !p2 && curEnemyHp <= scaledMaxHp * 0.5) {
        p2 = true;
        setEnemyPhase2(true);
        audioEngine.sfx('siren');
        addLog('Komendant Rewiru odpala syrenę! FAZA 2: mocniejsze ciosy i szybsza regeneracja!');
        spawnFloat(enemyX, 145, 'FAZA 2: SYRENA!', '#ef4444', 1.15);
      }

      const nextTurnCount = enemyTurnCount + 1;
      setEnemyTurnCount(nextTurnCount);

      if (enemyGuardTurns > 0) {
        setEnemyGuardTurns((g) => Math.max(0, g - 1));
      }

      if (enemyStunned) {
        setEnemyStunned(false);
        addLog(`${enemy.name} jest ogłuszony i traci turę!`);
        spawnFloat(enemyX, 175, 'OGŁUSZONY!', '#facc15', 1);
        regenPlayerStamina();
        setTurn('player');
        return;
      }

      // Scraplord periodic defense buff every 3rd turn
      if (enemy.archetype === 'scraplord' && nextTurnCount % 3 === 0) {
        setEnemyGuardTurns(2);
        addLog(`${enemy.name} stawia gardę z grubej blachy (+8 DEF na 2 tury)!`);
        spawnFloat(enemyX, 175, 'GARDA +8!', '#facc15', 1.05);
        audioEngine.sfx('rest');
        setEnemyStamina(Math.min(enemy.maxStamina, curEnemyStam + 22));
        regenPlayerStamina();
        setTurn('player');
        return;
      }

      // Security Boss ("Kierownik Ochrony Biedry") periodic radio scan every 2nd turn
      if (enemy.archetype === 'security' && nextTurnCount % 2 === 0 && !enemyScanBoost) {
        setEnemyScanBoost(true);
        addLog(`${enemy.name} wzywa centralę przez krótkofalówkę! Następny cios +30% i ryzyko porażenia!`);
        spawnFloat(enemyX, 155, 'SKAN +30%!', '#a3e635', 1.08);
        audioEngine.sfx('radio');
        setEnemyStamina(Math.min(enemy.maxStamina, curEnemyStam + 20));
        regenPlayerStamina();
        setTurn('player');
        return;
      }

      // Movement if too far
      const dist = Math.abs(enemyX - playerX);
      let newEnemyX = enemyX;
      if (dist > GAME_CONSTANTS.MELEE_RANGE && Math.random() < (p2 ? 0.85 : 0.65)) {
        const step = 110 + (enemy.archetype === 'dj' ? 35 : enemy.archetype === 'security' ? 20 : 0);
        newEnemyX = clamp(enemyX - step, playerX + 125, GAME_CONSTANTS.ARENA_MAX_X);
        setEnemyX(newEnemyX);
        addLog(`${enemy.name} podchodzi bliżej.`);
      }

      const inRangeNow = Math.abs(newEnemyX - playerX) <= GAME_CONSTANTS.MELEE_RANGE + 10;

      // Low stamina rest
      if (curEnemyStam < 18) {
        const gain = p2 ? 42 : 34;
        setEnemyStamina(Math.min(enemy.maxStamina, curEnemyStam + gain));
        setEnemyHp(Math.min(scaledMaxHp, curEnemyHp + 8));
        worldRef.current.eAnim.actionPose = 'rest';
        worldRef.current.eAnim.poseTimer = 0.45;
        spawnFloat(newEnemyX, 175, `+${gain} KOND`, '#38bdf8', 0.9);
        addLog(`${enemy.name} zbiera siły (+${gain} kondycji).`);
        audioEngine.sfx('rest');
        regenPlayerStamina();
        setTurn('player');
        return;
      }

      const scanMult = enemyScanBoost ? 1.3 : 1;
      const phaseMult = (p2 ? 1.25 : 1) * scanMult;
      if (enemyScanBoost && inRangeNow) setEnemyScanBoost(false);

      if (inRangeNow && enemy.dualWield) {
        // DJ z Puszki double hit!
        addLog(`${enemy.name} odpala podwójny beat!`);
        let totalTaken = 0;
        for (let h = 0; h < 2; h++) {
          const hitRoll = Math.random() * 100;
          const hitChance = clamp(76 - playerDodge * 0.45, 38, 90);
          if (hitRoll <= hitChance) {
            const raw = Math.round((scaledDmg * 0.78 + Math.random() * 5) * phaseMult);
            const dealt = Math.max(2, raw - Math.round(playerDefense * 0.55));
            totalTaken += dealt;
            worldRef.current.eAnim.lungeX = -46;
            worldRef.current.pAnim.hitFlash = 1;
            worldRef.current.pAnim.shakeX = -14;
            worldRef.current.pAnim.squashY = 0.85;
            worldRef.current.shake = 7;
            spawnBurst(playerX, 235, '#ef4444', 10);
            spawnFloat(playerX + (h === 0 ? -18 : 18), 165 - h * 26, `-${dealt}`, '#f87171', 1);
            audioEngine.sfx(h === 1 ? 'dual_combo' : 'dual_hit');
          } else {
            spawnFloat(playerX + (h === 0 ? -18 : 18), 165 - h * 24, 'UNIK!', '#38bdf8', 0.95);
            audioEngine.sfx('miss');
          }
        }
        const nextPHp = Math.max(0, curPlayerHp - totalTaken);
        setPlayerHp(nextPHp);
        setEnemyStamina(Math.max(0, curEnemyStam - 14));
        if (nextPHp <= 0) {
          schedule(() => finishFight(false, 0, curPlayerStam, curRest, curShouts), 550);
          return;
        }
      } else if (inRangeNow) {
        const isSecurityZap = enemy.archetype === 'security' && (enemyScanBoost || Math.random() < 0.45);
        const isHeavy = !isSecurityZap && Math.random() < (p2 ? 0.38 : 0.25);
        const hitChance = clamp(
          (isSecurityZap ? 86 : isHeavy ? 62 : 78) + enemy.stats.celnosc * 2.5 - playerDodge * 0.55,
          30,
          93
        );
        worldRef.current.eAnim.actionPose = isHeavy || isSecurityZap ? 'heavy' : 'punch';
        worldRef.current.eAnim.poseTimer = 0.4;
        worldRef.current.eAnim.lungeX = -56;
        setEnemyStamina(Math.max(0, curEnemyStam - (isHeavy ? 20 : 12)));

        if (Math.random() * 100 <= hitChance) {
          const raw = Math.round(
            (scaledDmg * (isHeavy ? 1.32 : isSecurityZap ? 1.15 : 1) + Math.random() * 6) * phaseMult
          );
          const dealt = Math.max(2, raw - Math.round(playerDefense * 0.6));
          const nextPHp = Math.max(0, curPlayerHp - dealt);
          setPlayerHp(nextPHp);
          worldRef.current.pAnim.hitFlash = 1;
          worldRef.current.pAnim.shakeX = -16;
          worldRef.current.pAnim.squashY = 0.82;
          worldRef.current.shake = isHeavy || isSecurityZap ? 14 : 7;
          worldRef.current.hitstop = isHeavy || isSecurityZap ? 0.055 : 0.03;
          if (isHeavy || isSecurityZap) {
            setPlayerHpFlash((k) => k + 1);
          }
          spawnBurst(playerX, 230, isSecurityZap ? '#38bdf8' : isHeavy ? '#facc15' : '#ef4444', isHeavy || isSecurityZap ? 20 : 12);
          spawnFloat(
            playerX,
            165,
            `${isSecurityZap ? 'ZAP! ' : ''}-${dealt}${isHeavy ? '!' : ''}`,
            isSecurityZap ? '#38bdf8' : '#f87171',
            isHeavy || isSecurityZap ? 1.25 : 1
          );
          addLog(
            isSecurityZap
              ? `${enemy.name} razi cię Paralizatorem za ${dealt} obrażeń!`
              : `${enemy.name} trafia ${isHeavy ? 'mocnym ciosem' : 'w zwarciu'} za ${dealt} obrażeń!`
          );
          audioEngine.sfx(
            isSecurityZap
              ? 'taser'
              : isHeavy
                ? 'heavy'
                : enemy.weaponKind === 'bottle'
                  ? 'glass'
                  : enemy.weaponKind === 'pipe' || enemy.weaponKind === 'rebar'
                    ? 'metal'
                    : 'hit'
          );
          if ((p2 && Math.random() < 0.22) || (isSecurityZap && Math.random() < 0.26)) {
            setPlayerStunned(true);
            addLog(isSecurityZap ? 'Prąd z paralizatora ogłusza cię na turę!' : 'Syrena ogłusza cię na moment!');
            audioEngine.sfx('stun');
          }
          if (nextPHp <= 0) {
            schedule(() => finishFight(false, 0, curPlayerStam, curRest, curShouts), 550);
            return;
          }
        } else {
          spawnFloat(playerX, 170, 'PUDŁO!', '#38bdf8', 1);
          addLog(`${enemy.name} pudłuje!`);
          audioEngine.sfx('miss');
        }
      } else {
        // Ranged throw or shout from distance
        const doShout = p2 || Math.random() < 0.45;
        worldRef.current.eAnim.actionPose = doShout ? 'shout' : 'throw';
        worldRef.current.eAnim.poseTimer = 0.42;
        spawnProjectile(newEnemyX - 24, playerX + 16, doShout ? 'shout' : 'can', '#ef4444');
        audioEngine.sfx(doShout ? 'shout' : 'throw');
        setEnemyStamina(Math.max(0, curEnemyStam - 13));

        const hitChance = clamp((doShout ? 74 : 68) - playerDodge * 0.35, 36, 90);
        schedule(() => {
          if (finishedRef.current) return;
          if (Math.random() * 100 <= hitChance) {
            const raw = Math.round((doShout ? 10 + enemy.stats.bajera * 2 : enemy.rangedDamage) * phaseMult);
            const dealt = Math.max(2, raw - Math.round(playerDefense * 0.35));
            const nextPHp = Math.max(0, curPlayerHp - dealt);
            setPlayerHp(nextPHp);
            worldRef.current.pAnim.hitFlash = 1;
            worldRef.current.pAnim.shakeX = -12;
            spawnBurst(playerX, 230, doShout ? '#facc15' : '#cbd5e1', 12);
            spawnFloat(playerX, 165, `-${dealt}`, '#f87171', 1);
            addLog(`${enemy.name} ${doShout ? 'rzuca pyskówkę' : 'rzuca puszką'} za ${dealt} obrażeń!`);
            audioEngine.sfx('hit');
            if (nextPHp <= 0) {
              schedule(() => finishFight(false, 0, curPlayerStam, curRest, curShouts), 550);
              return;
            }
          } else {
            spawnFloat(playerX, 170, 'PUDŁO!', '#38bdf8', 1);
            addLog(`Unikasz ataku ${enemy.name}!`);
            audioEngine.sfx('miss');
          }
          regenPlayerStamina();
          setTurn('player');
        }, 460);
        return;
      }

      regenPlayerStamina();
      setTurn('player');
    },
    [
      addLog,
      enemy,
      enemyGuardTurns,
      enemyPhase2,
      enemyScanBoost,
      enemyStunned,
      enemyTurnCount,
      enemyX,
      finishFight,
      playerDefense,
      playerDodge,
      playerX,
      regenPlayerStamina,
      scaledDmg,
      scaledMaxHp,
      schedule,
      spawnBurst,
      spawnFloat,
      spawnProjectile,
    ]
  );

  // Trigger alley beast attack (20 dmg per hit, high accuracy, runs after 2 player turns)
  const endPlayerTurnWithBeast = useCallback(
    (
      nextPHp: number,
      nextPStam: number,
      nextEHp: number,
      nextEStam: number,
      nextRest: boolean,
      nextShouts: number,
      currentBeastTurns: number,
      skipBeastThisTurn = false
    ) => {
      if (nextEHp <= 0) {
        schedule(() => finishFight(true, nextPHp, nextPStam, nextRest, nextShouts), 520);
        return;
      }

      if (!skipBeastThisTurn && currentBeastTurns > 0 && worldRef.current.beast) {
        schedule(() => {
          if (finishedRef.current) return;
          const beast = worldRef.current.beast;
          if (!beast) {
            runEnemyTurn(nextPHp, nextEHp, nextEStam, nextPStam, nextRest, nextShouts);
            return;
          }
          beast.attackAnim = 1;
          const hitChance = getBeastHitChance(initialPlayer, enemyDodge);
          let updatedEHp = nextEHp;

          if (Math.random() * 100 <= hitChance) {
            const dmg = GAME_CONSTANTS.BEAST_DAMAGE; // Exact 20 damage per hit
            updatedEHp = Math.max(0, nextEHp - dmg);
            setEnemyHp(updatedEHp);
            worldRef.current.eAnim.hitFlash = 1;
            worldRef.current.eAnim.shakeX = 14;
            worldRef.current.shake = 7;
            spawnBurst(enemyX, 235, '#f59e0b', 12);
            spawnFloat(enemyX, 145, `${beastDef.shortName}: -${dmg}`, '#facc15', 1.05);
            addLog(`${beastDef.name} trafia ${enemy.name} za ${dmg} obrażeń!`);
            audioEngine.sfx('bite');
          } else {
            spawnFloat(enemyX, 145, `${beastDef.shortName}: PUDŁO!`, '#cbd5e1', 0.9);
            addLog(`${beastDef.name} prawie dopadła rywala, ale pudłuje!`);
            audioEngine.sfx('miss');
          }

          const remaining = currentBeastTurns - 1;
          setBeastTurnsLeft(remaining);
          if (remaining <= 0) {
            schedule(() => {
              worldRef.current.beast = null;
              addLog(`${beastDef.name} zrobiła swoje i zwiała w krzaki!`);
            }, 380);
          }

          if (updatedEHp <= 0) {
            schedule(() => finishFight(true, nextPHp, nextPStam, nextRest, nextShouts), 520);
            return;
          }

          schedule(() => runEnemyTurn(nextPHp, updatedEHp, nextEStam, nextPStam, nextRest, nextShouts), 620);
        }, 420);
        return;
      }

      schedule(() => runEnemyTurn(nextPHp, nextEHp, nextEStam, nextPStam, nextRest, nextShouts), 580);
    },
    [
      addLog,
      beastDef,
      enemy.name,
      enemyDodge,
      enemyX,
      finishFight,
      initialPlayer,
      runEnemyTurn,
      schedule,
      spawnBurst,
      spawnFloat,
    ]
  );

  // Player actions
  const handleMove = (dir: -1 | 1) => {
    if (turn !== 'player') return;
    audioEngine.unlock();
    const nextX = clamp(
      playerX + dir * playerMoveStep,
      GAME_CONSTANTS.ARENA_MIN_X,
      enemyX - 115
    );
    if (Math.abs(nextX - playerX) < 5) return;
    setPlayerX(nextX);
    addLog(dir === 1 ? 'Podchodzisz bliżej rywala.' : 'Cofasz się, łapiąc dystans.');
    audioEngine.sfx('click');
  };

  const handleUseConsumable = (cid: ConsumableId) => {
    if (turn !== 'player' || consumables[cid] <= 0) return;
    audioEngine.unlock();
    setConsumables((prev) => ({ ...prev, [cid]: prev[cid] - 1 }));
    setConsumablesUsed((prev) => ({ ...prev, [cid]: prev[cid] + 1 }));

    if (cid === 'energy') {
      const next = Math.min(initialPlayer.maxStamina, playerStamina + 55);
      setPlayerStamina(next);
      spawnFloat(playerX, 165, '+55 KOND', '#38bdf8', 1.05);
      addLog('Wypijasz Napój Energetyczny (+55 Kondycji).');
      audioEngine.sfx('rest');
    } else if (cid === 'soup') {
      const next = Math.min(initialPlayer.maxHp, playerHp + 55);
      setPlayerHp(next);
      spawnFloat(playerX, 165, '+55 HP', '#22c55e', 1.05);
      addLog('Zajadasz Zupkę Chińską (+55 HP).');
      audioEngine.sfx('rest');
    } else {
      setSauceActive(true);
      spawnFloat(playerX, 165, 'SOSY +30%!', '#ef4444', 1.1);
      addLog('Wjeżdżają Ostre Sosy! +30% obrażeń do końca walki.');
      audioEngine.sfx('shout');
    }
  };

  const handlePlayerAction = (
    kind: 'quick' | 'normal' | 'heavy' | 'throw' | 'shout' | 'beast' | 'rest'
  ) => {
    if (turn !== 'player' || finishedRef.current) return;
    audioEngine.unlock();

    if (playerStunned) {
      setPlayerStunned(false);
      setTurn('busy');
      addLog('Otrząsasz się z ogłuszenia i tracisz turę!');
      spawnFloat(playerX, 165, 'OGŁUSZONY!', '#facc15', 1);
      endPlayerTurnWithBeast(playerHp, playerStamina, enemyHp, enemyStamina, usedRest, shoutsUsed, beastTurnsLeft);
      return;
    }

    const totalEnemyDef = enemy.defense + (enemyGuardTurns > 0 ? 8 : 0);

    if (kind === 'rest') {
      setTurn('busy');
      const gainStam = 40;
      const gainHp = 14;
      const nextStam = Math.min(initialPlayer.maxStamina, playerStamina + gainStam);
      const nextHp = Math.min(initialPlayer.maxHp, playerHp + gainHp);
      setPlayerStamina(nextStam);
      setPlayerHp(nextHp);
      setUsedRest(true);
      worldRef.current.pAnim.actionPose = 'rest';
      worldRef.current.pAnim.poseTimer = 0.5;
      spawnFloat(playerX, 165, `+${gainStam} KOND / +${gainHp} HP`, '#38bdf8', 0.95);
      addLog(`Łapiesz oddech (+${gainStam} kondycji, +${gainHp} HP).`);
      audioEngine.sfx('rest');
      endPlayerTurnWithBeast(nextHp, nextStam, enemyHp, enemyStamina, true, shoutsUsed, beastTurnsLeft);
      return;
    }

    if (kind === 'beast') {
      const cost = GAME_CONSTANTS.BEAST_STAMINA_COST; // 35 stamina
      if (playerStamina < cost) return;
      setTurn('busy');
      const nextStam = playerStamina - cost;
      setPlayerStamina(nextStam);
      setBeastTurnsLeft(GAME_CONSTANTS.BEAST_TURNS);
      worldRef.current.pAnim.actionPose = 'summon';
      worldRef.current.pAnim.poseTimer = 0.48;
      worldRef.current.beast = {
        def: beastDef,
        remainingAttacks: GAME_CONSTANTS.BEAST_TURNS,
        x: playerX + 68,
        y: 280,
        attackAnim: 0,
        side: 'player',
      };
      spawnBurst(playerX + 68, 250, '#f59e0b', 18);
      spawnFloat(playerX, 155, `WEZWANO: ${beastDef.shortName}!`, '#facc15', 1);
      addLog(`Wzywasz: ${beastDef.name} (koszt ${cost} kondycji, 2 tury ataków po 20 dmg)!`);
      audioEngine.sfx('beast');
      endPlayerTurnWithBeast(
        playerHp,
        nextStam,
        enemyHp,
        enemyStamina,
        usedRest,
        shoutsUsed,
        GAME_CONSTANTS.BEAST_TURNS,
        false
      );
      return;
    }

    if (kind === 'shout') {
      const cost = 14;
      if (playerStamina < cost) return;
      setTurn('busy');
      const nextStam = playerStamina - cost;
      const nextShouts = shoutsUsed + 1;
      setPlayerStamina(nextStam);
      setShoutsUsed(nextShouts);
      worldRef.current.pAnim.actionPose = 'shout';
      worldRef.current.pAnim.poseTimer = 0.45;
      spawnProjectile(playerX + 34, enemyX - 24, 'shout', '#facc15');
      audioEngine.sfx('shout');

      const hitChance = calcPlayerHitChance('shout');
      schedule(() => {
        let nextEHp = enemyHp;
        if (Math.random() * 100 <= hitChance) {
          const dmg = Math.max(
            4,
            Math.round((12 + effStats.bajera * 4.2 + Math.random() * 5) * dmgMult)
          );
          nextEHp = Math.max(0, enemyHp - dmg);
          setEnemyHp(nextEHp);
          worldRef.current.eAnim.hitFlash = 1;
          worldRef.current.eAnim.shakeX = 14;
          worldRef.current.shake = 7;
          spawnBurst(enemyX, 220, '#facc15', 14);
          spawnFloat(enemyX, 155, `PYSKÓWKA -${dmg}!`, '#facc15', 1.1);
          addLog(`Twoja pyskówka siada na morale ${enemy.name} za ${dmg} obrażeń!`);
          audioEngine.sfx('hit');
        } else {
          spawnFloat(enemyX, 165, 'IGNORUJE!', '#cbd5e1', 0.95);
          addLog(`${enemy.name} zatkał uszy — pudło!`);
          audioEngine.sfx('miss');
        }
        endPlayerTurnWithBeast(playerHp, nextStam, nextEHp, enemyStamina, usedRest, nextShouts, beastTurnsLeft);
      }, 420);
      return;
    }

    if (kind === 'throw') {
      const cost = 16;
      if (playerStamina < cost) return;
      setTurn('busy');
      const nextStam = playerStamina - cost;
      setPlayerStamina(nextStam);
      worldRef.current.pAnim.actionPose = 'throw';
      worldRef.current.pAnim.poseTimer = 0.42;
      const projKind =
        ammoItem?.visualKind === 'plasma_can'
          ? 'plasma_can'
          : ammoItem?.visualKind === 'brick'
            ? 'brick'
            : 'can';
      spawnProjectile(playerX + 26, enemyX - 18, projKind, projKind === 'plasma_can' ? '#4ade80' : '#cbd5e1');
      audioEngine.sfx('throw');

      const hitChance = calcPlayerHitChance('throw');
      schedule(() => {
        let nextEHp = enemyHp;
        if (Math.random() * 100 <= hitChance) {
          const raw =
            (10 + effStats.sila * 2.2 + (ammoItem?.rangedBonus ?? 5) + Math.random() * 6) *
            dmgMult;
          const dealt = Math.max(2, Math.round(raw - totalEnemyDef * 0.45));
          nextEHp = Math.max(0, enemyHp - dealt);
          setEnemyHp(nextEHp);
          worldRef.current.eAnim.hitFlash = 1;
          worldRef.current.eAnim.shakeX = 14;
          if (projKind === 'plasma_can') {
            spawnCritImpact(enemyX, 230, '#4ade80', true);
          } else {
            worldRef.current.shake = 7;
            spawnBurst(enemyX, 230, '#f97316', 16);
          }
          spawnFloat(enemyX, 155, `-${dealt}`, projKind === 'plasma_can' ? '#4ade80' : '#facc15', 1.12);
          addLog(`Trafiasz ${ammoItem?.name ?? 'puszką'} za ${dealt} obrażeń!`);
          audioEngine.sfx(projKind === 'plasma_can' ? 'heavy' : 'hit');

          if (ammoItem?.stunChance && Math.random() < ammoItem.stunChance) {
            setEnemyStunned(true);
            spawnFloat(enemyX, 125, 'OGŁUSZENIE!', '#4ade80', 1);
            addLog(`${ammoItem.name} ogłusza przeciwnika!`);
            audioEngine.sfx('stun');
          }
        } else {
          spawnFloat(enemyX, 165, 'PUDŁO!', '#94a3b8', 1);
          addLog('Rzut przeleciał obok rywala!');
          audioEngine.sfx('miss');
        }
        endPlayerTurnWithBeast(playerHp, nextStam, nextEHp, enemyStamina, usedRest, shoutsUsed, beastTurnsLeft);
      }, 450);
      return;
    }

    // Melee attacks (requires melee range)
    if (!inMelee) return;

    if (kind === 'quick' && dualWield) {
      const cost = GAME_CONSTANTS.DUAL_QUICK_STAMINA; // Exact 4 stamina!
      if (playerStamina < cost) return;
      setTurn('busy');
      const nextStam = playerStamina - cost;
      setPlayerStamina(nextStam);
      worldRef.current.pAnim.actionPose = 'punch';
      worldRef.current.pAnim.poseTimer = 0.45;
      worldRef.current.pAnim.lungeX = 56;

      const hitChance = calcPlayerHitChance('quick');
      let nextEHp = enemyHp;
      let totalDmg = 0;
      const hasUfoCrowbar =
        mainItem?.id === 'ufo_crowbar' || offItem?.id === 'ufo_crowbar';

      const hitsCount =
        hasUfoCrowbar && Math.random() < (ITEMS.ufo_crowbar.extraHitChance ?? 0.2) ? 3 : 2;
      if (hitsCount === 3) {
        addLog('Kosmiczny Łom Ufola daje dodatkowy, trzeci cios!');
      }

      let landedHits = 0;
      for (let i = 0; i < hitsCount; i++) {
        if (Math.random() * 100 <= hitChance) {
          landedHits += 1;
          // Exact 30 base damage BEFORE defense reduction per hit!
          const raw = Math.round(GAME_CONSTANTS.DUAL_QUICK_BASE_DMG * dmgMult);
          const dealt = Math.max(1, raw - totalEnemyDef);
          totalDmg += dealt;
          nextEHp = Math.max(0, nextEHp - dealt);
          worldRef.current.eAnim.hitFlash = 1;
          worldRef.current.eAnim.shakeX = 18;
          worldRef.current.eAnim.squashY = 0.8;
          const activeWpnKind = (i === 1 && offItem ? offItem.visualKind : mainItem?.visualKind) ?? 'pipe';
          spawnDualComboFx(playerX, enemyX, activeWpnKind, i, hitsCount);
          if (i === hitsCount - 1 && totalDmg >= 35) {
            spawnCritImpact(
              enemyX,
              226,
              hasUfoCrowbar ? '#4ade80' : activeWpnKind === 'stun_baton' ? '#38bdf8' : '#facc15',
              true
            );
          } else {
            worldRef.current.shake = 11;
            worldRef.current.hitstop = 0.035;
          }
          spawnFloat(enemyX + (i - 0.5) * 46, 155 - i * 26, `-${dealt}`, '#facc15', 1.15);
          audioEngine.sfx(
            activeWpnKind === 'stun_baton'
              ? 'taser'
              : activeWpnKind === 'bottle'
                ? 'glass'
                : i >= 1
                  ? 'dual_combo'
                  : 'dual_hit'
          );
        } else {
          spawnFloat(enemyX + (i - 0.5) * 44, 155 - i * 24, 'PUDŁO!', '#94a3b8', 0.95);
          audioEngine.sfx('miss');
        }
      }
      if (landedHits >= 2) {
        spawnFloat(enemyX, 118, `COMBO ×${landedHits}!`, '#facc15', 1.24);
      }

      const hasStunBaton =
        mainItem?.id === 'sec_baton' || offItem?.id === 'sec_baton';
      if (hasUfoCrowbar && totalDmg > 0 && Math.random() < 0.22) {
        setEnemyStunned(true);
        spawnFloat(enemyX, 98, 'OGŁUSZENIE!', '#4ade80', 1.05);
        addLog('Kosmiczny Łom Ufola ogłuszył przeciwnika!');
        audioEngine.sfx('stun');
      } else if (hasStunBaton && totalDmg > 0 && Math.random() < 0.28) {
        setEnemyStunned(true);
        spawnFloat(enemyX, 98, 'PORAŻENIE!', '#38bdf8', 1.05);
        addLog('Paralizator Ochroniarza ogłuszył przeciwnika!');
        audioEngine.sfx('taser');
      }

      setEnemyHp(nextEHp);
      addLog(
        `Podwójny Szybki Cios (${hitsCount} × 30 bazowo przed obroną ${totalEnemyDef}): łącznie ${totalDmg} obrażeń!`
      );
      endPlayerTurnWithBeast(playerHp, nextStam, nextEHp, enemyStamina, usedRest, shoutsUsed, beastTurnsLeft);
      return;
    }

    // Standard single melee attack
    const costMap = { quick: 8, normal: 14, heavy: 26 };
    const multMap = { quick: 0.95, normal: 1.35, heavy: 1.95 };
    const cost = costMap[kind];
    if (playerStamina < cost) return;

    setTurn('busy');
    const nextStam = playerStamina - cost;
    setPlayerStamina(nextStam);
    worldRef.current.pAnim.actionPose = kind === 'heavy' ? 'heavy' : 'punch';
    worldRef.current.pAnim.poseTimer = 0.42;
    worldRef.current.pAnim.lungeX = kind === 'heavy' ? 68 : 50;

    const hitChance = calcPlayerHitChance(kind);
    let nextEHp = enemyHp;

    if (Math.random() * 100 <= hitChance) {
      const weaponDmg = getPlayerWeaponDamage(initialPlayer);
      const isCrit = Math.random() < 0.14 + effStats.celnosc * 0.01;
      const raw =
        (weaponDmg + effStats.sila * 3.4 + Math.random() * 6) *
        multMap[kind] *
        (isCrit ? 1.35 : 1) *
        dmgMult;
      const dealt = Math.max(2, Math.round(raw - totalEnemyDef));
      nextEHp = Math.max(0, enemyHp - dealt);
      setEnemyHp(nextEHp);
      worldRef.current.eAnim.hitFlash = 1;
      worldRef.current.eAnim.shakeX = isCrit ? 26 : kind === 'heavy' ? 22 : 14;
      worldRef.current.eAnim.squashY = isCrit ? 0.72 : kind === 'heavy' ? 0.78 : 0.86;
      if (isCrit) {
        critsLandedRef.current += 1;
        spawnCritImpact(enemyX, 225, '#facc15', true);
        const callouts = ['MIAZGA!', 'BAM!', 'PETARDA!', 'SZOK!'];
        const callout = callouts[Math.floor(Math.random() * callouts.length)];
        spawnFloat(enemyX, 102, callout, '#facc15', 1.16, 'crit', (Math.random() - 0.5) * 0.22);
      } else if (kind === 'heavy') {
        spawnCritImpact(enemyX, 228, '#f97316', false);
      } else {
        worldRef.current.shake = 7;
        worldRef.current.hitstop = 0.03;
        spawnBurst(enemyX, 230, '#ef4444', 13);
      }
      spawnFloat(
        enemyX,
        148,
        `${isCrit ? 'KRYTYK! ' : ''}-${dealt}`,
        isCrit ? '#facc15' : '#f8fafc',
        isCrit ? 1.28 : kind === 'heavy' ? 1.22 : 1.05,
        isCrit ? 'crit' : 'normal'
      );
      const label = kind === 'quick' ? 'Szybki Cios' : kind === 'normal' ? 'Zwykły Lep' : 'Potężny Sierpowy';
      addLog(`${label} trafia za ${dealt} obrażeń${isCrit ? ' (KRYTYK!)' : ''}!`);
      audioEngine.sfx(
        isCrit
          ? 'crit'
          : mainItem?.visualKind === 'stun_baton'
            ? 'taser'
            : kind === 'heavy'
              ? 'heavy'
              : mainItem?.visualKind === 'bottle'
                ? 'glass'
                : mainItem?.visualKind === 'pipe' || mainItem?.visualKind === 'rebar'
                  ? 'metal'
                  : 'hit'
      );

      if (mainItem?.stunChance && Math.random() < mainItem.stunChance) {
        setEnemyStunned(true);
        spawnFloat(enemyX, 118, 'OGŁUSZENIE!', '#4ade80', 1);
        addLog(`${mainItem.name} ogłusza rywala!`);
        audioEngine.sfx('stun');
      }
    } else {
      spawnFloat(enemyX, 165, 'PUDŁO!', '#94a3b8', 1.05);
      addLog('Pudło! Rywal odskoczył.');
      audioEngine.sfx('miss');
    }

    endPlayerTurnWithBeast(playerHp, nextStam, nextEHp, enemyStamina, usedRest, shoutsUsed, beastTurnsLeft);
  };

  // Keyboard controls (A/D or arrows to move, 1-7 for actions, Q/E for quick consumables)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (turn !== 'player') return;
      if (e.key === 'a' || e.key === 'A' || e.key === 'ArrowLeft') handleMove(-1);
      else if (e.key === 'd' || e.key === 'D' || e.key === 'ArrowRight') handleMove(1);
      else if (e.key === '1') handlePlayerAction('quick');
      else if (e.key === '2') handlePlayerAction('normal');
      else if (e.key === '3') handlePlayerAction('heavy');
      else if (e.key === '4') handlePlayerAction('throw');
      else if (e.key === '5') handlePlayerAction('shout');
      else if (e.key === '6') handlePlayerAction('beast');
      else if (e.key === '7') handlePlayerAction('rest');
      else if (e.key === 'q' || e.key === 'Q') handleUseConsumable('soup');
      else if (e.key === 'e' || e.key === 'E') handleUseConsumable('energy');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const hpPct = Math.max(0, Math.min(100, (playerHp / initialPlayer.maxHp) * 100));
  const stamPct = Math.max(0, Math.min(100, (playerStamina / initialPlayer.maxStamina) * 100));
  const eHpPct = Math.max(0, Math.min(100, (enemyHp / scaledMaxHp) * 100));
  const eStamPct = Math.max(0, Math.min(100, (enemyStamina / enemy.maxStamina) * 100));

  return (
    <div className="flex min-h-screen flex-col bg-[#0e1117] px-2 py-2 sm:px-4 sm:py-3">
      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-2.5">
        {/* Compact Arena Header: Player stats + side-by-side Dres/Tarcza modifiers panel + Enemy stats */}
        {(() => {
          const armorItem = initialPlayer.equipped.armor
            ? ITEMS[initialPlayer.equipped.armor]
            : null;
          const armorBonusText = armorItem?.statBonus
            ? Object.entries(armorItem.statBonus)
                .map(([k, v]) => {
                  const map: Record<string, string> = {
                    sila: 'Siła',
                    zwinnosc: 'Zwin.',
                    wytrzymalosc: 'Wytrz.',
                    celnosc: 'Celn.',
                    bajera: 'Baj.',
                  };
                  return `+${v} ${map[k] ?? k}`;
                })
                .join(' · ')
            : null;

          return (
            <div className="comic-border-lg grid grid-cols-1 gap-3 rounded-xl bg-[#161a24] p-3 lg:grid-cols-[1.45fr_auto_0.95fr] lg:items-center">
              {/* Player Stats + Adjacent Tracksuit & Shield Modifiers Panel */}
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[1.25fr_0.95fr] sm:items-stretch">
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-display text-sm font-extrabold text-[#f8fafc] sm:text-base">
                        {initialPlayer.name}
                      </span>
                      {initialPlayer.activeTitle && (
                        <span className="rounded border border-[#facc15]/60 bg-[#2a220d] px-1.5 py-0.5 font-display text-[10px] font-extrabold text-[#facc15] whitespace-nowrap">
                          «{initialPlayer.activeTitle}»
                        </span>
                      )}
                      {/* LARGE Beast Attack Counter right next to Player HP */}
                      {beastTurnsLeft > 0 && (
                        <span className="comic-border flex items-center gap-1 rounded-lg bg-[#f59e0b] px-2.5 py-0.5 text-sm font-extrabold text-[#090b0f] tabular-nums whitespace-nowrap">
                          <PawPrint className="h-4 w-4" />
                          {beastDef.shortName}: {beastTurnsLeft} {beastTurnsLeft === 1 ? 'atak' : 'ataki'}
                        </span>
                      )}
                    </div>
                    <span className="font-mono text-xs font-bold text-[#22c55e] tabular-nums whitespace-nowrap">
                      {playerHp}/{initialPlayer.maxHp} HP
                    </span>
                  </div>
                  <div className="relative pt-1">
                    <div
                      key={`php-bar-${playerHpFlash}`}
                      className={`relative h-4 w-full overflow-hidden rounded-md border-2 border-[#090b0f] bg-[#0a0d13] ${
                        playerHpFlash > 0 ? 'hp-bar-crit-flash' : ''
                      }`}
                    >
                      <div
                        className="absolute inset-y-0 left-0 bg-gradient-to-r from-[#fef08a] to-[#f97316] opacity-90 transition-[width] duration-700 ease-out"
                        style={{
                          width: `${Math.max(0, Math.min(100, (playerGhostHp / initialPlayer.maxHp) * 100))}%`,
                        }}
                      />
                      <div
                        className="relative h-full bg-gradient-to-r from-[#dc2626] via-[#f59e0b] to-[#22c55e] transition-[width] duration-250 ease-out"
                        style={{ width: `${hpPct}%` }}
                      />
                      {playerHpFlash > 0 && (
                        <div className="hp-bar-crit-sweep pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/90 to-transparent" />
                      )}
                    </div>
                    {unlockedMedalIds.length > 0 && (
                      <div
                        className="absolute -bottom-1.5 right-1 flex items-center gap-0.5 rounded-full border border-[#090b0f] bg-[#0d111a]/95 px-1 py-0.5 shadow-[1px_1px_0_#090b0f]"
                        aria-label="Zdobyte Medale z Dzielnicy"
                      >
                        {DISTRICT_MEDALS.filter((m) => unlockedMedalIds.includes(m.id)).map((m) => {
                          const iconEl =
                            m.icon === 'contract' ? (
                              <ClipboardList className="h-2.5 w-2.5" />
                            ) : m.icon === 'night' ? (
                              <Moon className="h-2.5 w-2.5" />
                            ) : m.icon === 'no_heal' ? (
                              <ShieldCheck className="h-2.5 w-2.5" />
                            ) : m.icon === 'iron' ? (
                              <Flame className="h-2.5 w-2.5" />
                            ) : m.icon === 'boss' ? (
                              <Swords className="h-2.5 w-2.5" />
                            ) : (
                              <Medal className="h-2.5 w-2.5" />
                            );
                          return (
                            <span
                              key={m.id}
                              title={`${m.title} — ${m.desc}`}
                              className="flex h-4 w-4 items-center justify-center rounded-full border border-[#090b0f]"
                              style={{ backgroundColor: m.color, color: '#090b0f' }}
                            >
                              {iconEl}
                            </span>
                          );
                        })}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center justify-between pt-0.5 text-[11px] font-semibold text-[#9aa5b8] tabular-nums">
                    <span className="flex items-center gap-1.5">
                      <span>
                        Kondycja:{' '}
                        <strong className="text-[#38bdf8]">
                          {playerStamina}/{initialPlayer.maxStamina}
                        </strong>
                      </span>
                      {noStaminaRegen && (
                        <span className="rounded bg-[#0c273d] px-1.5 py-0.5 text-[9px] font-extrabold text-[#7dd3fc]">
                          BEZ REGEN.
                        </span>
                      )}
                      {sauceActive && <span className="text-[#fca5a5]">Sos +30%</span>}
                    </span>
                    <span>{inMelee ? 'ZWARCIE' : 'DALEKI'}</span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-md border-2 border-[#090b0f] bg-[#0a0d13]">
                    <div
                      className="h-full bg-gradient-to-r from-[#0284c7] to-[#38bdf8] transition-[width] duration-200"
                      style={{ width: `${stamPct}%` }}
                    />
                  </div>
                </div>

                {/* Quick Tracksuit & Shield Modifiers Panel directly beside player stats */}
                <div className="flex flex-col justify-between rounded-lg border-2 border-[#090b0f] bg-[#10141e] px-2.5 py-2 text-[10.5px] leading-snug text-[#cbd5e1] tabular-nums">
                  <div className="flex items-center justify-between gap-1 border-b border-[#242b3d] pb-1">
                    <span className="inline-flex items-center gap-1 font-bold text-[#38bdf8]">
                      <Shield className="h-3 w-3" />
                      Dres i tarcza
                    </span>
                    <span className="font-mono font-bold text-[#facc15]">DEF {playerDefense}</span>
                  </div>
                  <div className="mt-1 space-y-1">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="flex min-w-0 items-center gap-1.5 text-[#9aa5b8]" title={armorItem?.name ?? 'Brak'}>
                        {armorItem && <PixelItemIcon kind={armorItem.visualKind} size={18} />}
                        <span className="truncate">{armorItem?.name ?? 'Brak dresu'}</span>
                      </span>
                      <span className="shrink-0 font-mono font-bold text-[#22c55e]">
                        +{armorItem?.defense ?? 0}
                      </span>
                    </div>
                    {armorBonusText && (
                      <div className="font-mono text-[10px] text-[#4ade80]">{armorBonusText}</div>
                    )}
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="flex min-w-0 items-center gap-1.5 text-[#9aa5b8]" title={offItem?.name ?? 'Wolna ręka'}>
                        {offItem && (
                          <PixelItemIcon
                            kind={offItem.visualKind}
                            size={18}
                            variantId={initialPlayer.weaponVariants?.[offItem.id]}
                          />
                        )}
                        <span className="truncate">{offItem?.name ?? 'Wolna ręka'}</span>
                      </span>
                      <span
                        className={`shrink-0 font-mono font-bold ${
                          offItem?.defense
                            ? 'text-[#22c55e]'
                            : offItem?.slot === 'weapon'
                              ? 'text-[#facc15]'
                              : 'text-[#64748b]'
                        }`}
                      >
                        {offItem?.defense
                          ? `+${offItem.defense}`
                          : offItem?.slot === 'weapon'
                            ? '2×30'
                            : '+0'}
                      </span>
                    </div>
                  </div>
                  <div className="mt-1 flex items-center justify-between border-t border-[#242b3d] pt-1 font-mono text-[10px]">
                    <span className="text-[#38bdf8]">Unik {playerDodge}%</span>
                    {initialPlayer.equipped.accessory === 'ufo_talisman' && (
                      <span className="text-[#4ade80]">UFO +20%</span>
                    )}
                  </div>
                </div>
              </div>

              {/* Center round/mode & audio toggle */}
              <div className="flex items-center justify-center gap-2 lg:flex-col">
                <span className="font-display text-xs font-extrabold text-[#facc15] whitespace-nowrap">
                  {turn === 'player' ? 'TWOJA TURA' : turn === 'ended' ? 'KONIEC' : 'TURA RYWALA'}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={onToggleMute}
                    className="comic-btn flex h-8 w-8 items-center justify-center rounded-lg bg-[#212736] text-[#f8fafc]"
                    aria-label="Przełącz dźwięk"
                  >
                    {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                  </button>
                  <button
                    onClick={onReturnToHub}
                    className="comic-btn flex h-8 items-center gap-1 rounded-lg bg-[#212736] px-2.5 text-[11px] font-bold text-[#cbd5e1] whitespace-nowrap"
                    title="Ucieknij na Mapę Osiedla"
                  >
                    <Flag className="h-3.5 w-3.5" />
                    Osiedle
                  </button>
                </div>
              </div>

              {/* Enemy HUD */}
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-[#f87171] tabular-nums whitespace-nowrap">
                    {enemyHp}/{scaledMaxHp} HP
                  </span>
                  <span className="font-display text-sm font-extrabold text-[#f8fafc] sm:text-base">
                    {enemy.name}
                    {enemy.isBoss ? ' (BOSS)' : ''}
                  </span>
                </div>
                <div
                  key={`ehp-bar-${enemyHpFlash}`}
                  className={`relative h-4 w-full overflow-hidden rounded-md border-2 border-[#090b0f] bg-[#0a0d13] ${
                    enemyHpFlash > 0 ? 'hp-bar-crit-flash' : ''
                  }`}
                >
                  <div
                    className="absolute inset-y-0 right-0 bg-gradient-to-l from-[#fef08a] to-[#facc15] opacity-95 transition-[width] duration-700 ease-out"
                    style={{
                      width: `${Math.max(0, Math.min(100, (enemyGhostHp / scaledMaxHp) * 100))}%`,
                    }}
                  />
                  <div
                    className="relative ml-auto h-full bg-gradient-to-l from-[#dc2626] to-[#f97316] transition-[width] duration-250 ease-out"
                    style={{ width: `${eHpPct}%` }}
                  />
                  {enemyHpFlash > 0 && (
                    <div className="hp-bar-crit-sweep pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/95 to-transparent" />
                  )}
                </div>
                <div className="flex items-center justify-between text-[11px] font-semibold text-[#9aa5b8] tabular-nums">
                  <span>
                    {enemyGuardTurns > 0 && (
                      <span className="mr-2 inline-flex items-center gap-0.5 text-[#facc15]">
                        <Shield className="h-3 w-3" /> Garda +{8}
                      </span>
                    )}
                    {enemyScanBoost && (
                      <span className="mr-2 font-bold text-[#a3e635]">SKAN +30%</span>
                    )}
                    {enemyPhase2 && <span className="text-[#f87171]">FAZA 2!</span>}
                  </span>
                  <span>
                    DEF {enemy.defense + (enemyGuardTurns > 0 ? 8 : 0)} · Kond. {enemyStamina}
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-md border-2 border-[#090b0f] bg-[#0a0d13]">
                  <div
                    className="ml-auto h-full bg-gradient-to-l from-[#0284c7] to-[#38bdf8] transition-[width] duration-200"
                    style={{ width: `${eStamPct}%` }}
                  />
                </div>
              </div>
            </div>
          );
        })()}

        {/* Canvas Arena */}
        <div
          ref={arenaWrapRef}
          className="comic-border-lg relative overflow-hidden rounded-xl bg-[#11151f]"
        >
          <canvas
            ref={canvasRef}
            width={1060}
            height={360}
            className="block h-[260px] w-full object-cover sm:h-[340px] lg:h-[390px]"
          />
          {isTimedChallenge && timeLeftSec !== null ? (
            <div
              className={`comic-border pointer-events-none absolute left-3 top-3 flex items-center gap-1.5 rounded-lg px-2.5 py-1 font-mono text-xs font-extrabold tabular-nums ${
                timeLeftSec <= 15
                  ? 'animate-pulse bg-[#ef4444] text-white'
                  : 'bg-[#0ea5e9] text-[#082f49]'
              }`}
            >
              <Timer className="h-3.5 w-3.5" />
              {formatTimer(timeLeftSec)} · Walka {streakInfo.fightsWon + 1}/{streakInfo.targetFights} · BEZ REGEN.
            </div>
          ) : (
            streakInfo.active && (
              <div className="comic-border pointer-events-none absolute left-3 top-3 rounded-lg bg-[#f59e0b] px-2.5 py-1 text-xs font-extrabold text-[#090b0f] tabular-nums">
                Dług u Mietka: {streakInfo.fightsWon + 1}/{streakInfo.targetFights}
              </div>
            )
          )}
          {nightMode && (
            <div className="comic-border pointer-events-none absolute right-3 top-3 rounded-lg bg-[#312e81] px-2.5 py-1 text-xs font-extrabold text-[#facc15]">
              Nocny Patrol · 1.6× nagrody
            </div>
          )}

          {/* Always-visible on-arena quick-use dock for Zupka Chińska & Napój Energetyczny */}
          <div className="absolute bottom-2.5 left-2.5 z-10 flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleUseConsumable('soup')}
              disabled={turn !== 'player' || consumables.soup <= 0}
              title="Szybkie użycie: Zupka Chińska (+55 HP)"
              className="comic-btn flex items-center gap-1.5 rounded-lg bg-[#15803d]/95 px-2.5 py-1.5 text-[11px] font-extrabold text-white whitespace-nowrap disabled:bg-[#161a24]/85 disabled:text-[#64748b]"
            >
              <Soup className="h-3.5 w-3.5 shrink-0 text-[#bbf7d0]" />
              <span>Zupka (×{consumables.soup})</span>
            </button>
            <button
              type="button"
              onClick={() => handleUseConsumable('energy')}
              disabled={turn !== 'player' || consumables.energy <= 0}
              title="Szybkie użycie: Napój Energetyczny (+55 kondycji)"
              className="comic-btn flex items-center gap-1.5 rounded-lg bg-[#0284c7]/95 px-2.5 py-1.5 text-[11px] font-extrabold text-white whitespace-nowrap disabled:bg-[#161a24]/85 disabled:text-[#64748b]"
            >
              <Zap className="h-3.5 w-3.5 shrink-0 text-[#fef08a]" />
              <span>Energetyk (×{consumables.energy})</span>
            </button>
          </div>
        </div>

        {/* Combat Actions Grid */}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
          <button
            onClick={() => handleMove(-1)}
            disabled={turn !== 'player'}
            className="comic-btn flex items-center justify-center gap-1.5 rounded-lg bg-[#212736] px-3 py-2.5 text-xs font-bold text-[#f8fafc] whitespace-nowrap"
          >
            <ArrowLeft className="h-4 w-4" />
            Cofnij się (A)
          </button>

          <button
            onClick={() => handleMove(1)}
            disabled={turn !== 'player'}
            className="comic-btn flex items-center justify-center gap-1.5 rounded-lg bg-[#212736] px-3 py-2.5 text-xs font-bold text-[#f8fafc] whitespace-nowrap"
          >
            Podejdź (D)
            <ArrowRight className="h-4 w-4" />
          </button>

          <button
            onClick={() => handlePlayerAction('quick')}
            disabled={
              turn !== 'player' ||
              !inMelee ||
              playerStamina < (dualWield ? GAME_CONSTANTS.DUAL_QUICK_STAMINA : 8)
            }
            className="comic-btn flex items-center gap-2 rounded-lg bg-[#facc15] px-2.5 py-2 text-left text-[#090b0f]"
          >
            <PixelItemIcon
              kind={mainItem?.visualKind ?? 'fist'}
              size={24}
              variantId={initialPlayer.weaponVariants?.[mainItem?.id ?? '']}
            />
            <div className="min-w-0">
              <div className="text-xs font-extrabold whitespace-nowrap">
                1. {dualWield ? 'Podwójny Szybki' : 'Szybki Cios'} ({calcPlayerHitChance('quick')}%)
              </div>
              <div className="font-mono text-[10px] font-bold tabular-nums">
                {dualWield ? '2 × 30 bazowo · 4 kond.' : 'Zwarcie · 8 kond.'}
              </div>
            </div>
          </button>

          <button
            onClick={() => handlePlayerAction('normal')}
            disabled={turn !== 'player' || !inMelee || playerStamina < 14}
            className="comic-btn flex items-center gap-2 rounded-lg bg-[#f97316] px-2.5 py-2 text-left text-[#090b0f]"
          >
            <PixelItemIcon
              kind={mainItem?.visualKind ?? 'fist'}
              size={24}
              variantId={initialPlayer.weaponVariants?.[mainItem?.id ?? '']}
            />
            <div className="min-w-0">
              <div className="text-xs font-extrabold whitespace-nowrap">
                2. Zwykły Lep ({calcPlayerHitChance('normal')}%)
              </div>
              <div className="font-mono text-[10px] font-bold tabular-nums">Zwarcie · 14 kond.</div>
            </div>
          </button>

          <button
            onClick={() => handlePlayerAction('heavy')}
            disabled={turn !== 'player' || !inMelee || playerStamina < 26}
            className="comic-btn flex items-center gap-2 rounded-lg bg-[#ef4444] px-2.5 py-2 text-left text-white"
          >
            <PixelItemIcon
              kind={mainItem?.visualKind ?? 'fist'}
              size={24}
              variantId={initialPlayer.weaponVariants?.[mainItem?.id ?? '']}
            />
            <div className="min-w-0">
              <div className="text-xs font-extrabold whitespace-nowrap">
                3. Potężny Sierpowy ({calcPlayerHitChance('heavy')}%)
              </div>
              <div className="font-mono text-[10px] font-bold tabular-nums">Zwarcie · 26 kond.</div>
            </div>
          </button>

          <button
            onClick={() => handlePlayerAction('throw')}
            disabled={turn !== 'player' || playerStamina < 16}
            className="comic-btn flex items-center gap-2 rounded-lg bg-[#38bdf8] px-2.5 py-2 text-left text-[#082f49]"
          >
            <PixelItemIcon
              kind={ammoItem?.visualKind ?? 'can'}
              size={24}
              variantId={initialPlayer.weaponVariants?.[ammoItem?.id ?? '']}
            />
            <div className="min-w-0">
              <div className="text-xs font-extrabold whitespace-nowrap">
                4. Rzut Złomem ({calcPlayerHitChance('throw')}%)
              </div>
              <div className="font-mono text-[10px] font-bold truncate tabular-nums">
                {ammoItem?.name ?? 'Puszki'} · 16 kond.
              </div>
            </div>
          </button>

          <button
            onClick={() => handlePlayerAction('shout')}
            disabled={turn !== 'player' || playerStamina < 14}
            className="comic-btn rounded-lg bg-[#a78bfa] px-3 py-2 text-left text-[#090b0f]"
          >
            <div className="text-xs font-extrabold whitespace-nowrap">
              5. Pyskówka ({calcPlayerHitChance('shout')}%)
            </div>
            <div className="font-mono text-[10px] font-bold tabular-nums">Zasięg · 14 kond.</div>
          </button>

          <button
            onClick={() => handlePlayerAction('beast')}
            disabled={
              turn !== 'player' ||
              playerStamina < GAME_CONSTANTS.BEAST_STAMINA_COST ||
              beastTurnsLeft > 0
            }
            className="comic-btn rounded-lg bg-[#f59e0b] px-3 py-2 text-left text-[#090b0f]"
          >
            <div className="text-xs font-extrabold whitespace-nowrap">
              6. Wezwij Bestię ({Math.round(getBeastHitChance(initialPlayer, enemyDodge))}%)
            </div>
            <div className="font-mono text-[10px] font-bold tabular-nums">
              {beastDef.shortName} · 20 dmg · 35 kond.
            </div>
          </button>

          <button
            onClick={() => handlePlayerAction('rest')}
            disabled={turn !== 'player'}
            className="comic-btn col-span-2 rounded-lg bg-[#22c55e] px-3 py-2 text-left text-[#052e16] sm:col-span-1 lg:col-span-2"
          >
            <div className="text-xs font-extrabold whitespace-nowrap">7. Odpoczynek</div>
            <div className="font-mono text-[10px] font-bold tabular-nums">+40 kond. · +14 HP</div>
          </button>

          {/* Direct quick-use consumable buttons on combat action bar */}
          <div className="col-span-2 grid grid-cols-1 gap-1.5 sm:col-span-3 sm:grid-cols-3 lg:col-span-5">
            <button
              onClick={() => handleUseConsumable('soup')}
              disabled={turn !== 'player' || consumables.soup <= 0}
              title={CONSUMABLES.soup.name}
              className="comic-btn flex items-center justify-center gap-2 rounded-lg bg-[#15803d] px-3 py-2 text-left text-white disabled:bg-[#1a1f2d] disabled:text-[#64748b]"
            >
              <Soup className="h-4 w-4 shrink-0 text-[#bbf7d0]" />
              <div className="min-w-0 leading-tight">
                <div className="text-xs font-extrabold whitespace-nowrap">
                  Q. Zupka Chińska <span className="font-mono tabular-nums">(×{consumables.soup})</span>
                </div>
                <div className="font-mono text-[10px] opacity-90 tabular-nums">+55 HP</div>
              </div>
            </button>

            <button
              onClick={() => handleUseConsumable('energy')}
              disabled={turn !== 'player' || consumables.energy <= 0}
              title={CONSUMABLES.energy.name}
              className="comic-btn flex items-center justify-center gap-2 rounded-lg bg-[#0284c7] px-3 py-2 text-left text-white disabled:bg-[#1a1f2d] disabled:text-[#64748b]"
            >
              <Zap className="h-4 w-4 shrink-0 text-[#fef08a]" />
              <div className="min-w-0 leading-tight">
                <div className="text-xs font-extrabold whitespace-nowrap">
                  E. Energetyk <span className="font-mono tabular-nums">(×{consumables.energy})</span>
                </div>
                <div className="font-mono text-[10px] opacity-90 tabular-nums">+55 kondycji</div>
              </div>
            </button>

            <button
              onClick={() => handleUseConsumable('sauce')}
              disabled={turn !== 'player' || consumables.sauce <= 0 || sauceActive}
              title={CONSUMABLES.sauce.name}
              className="comic-btn flex items-center justify-center gap-2 rounded-lg bg-[#b91c1c] px-3 py-2 text-left text-white disabled:bg-[#1a1f2d] disabled:text-[#64748b]"
            >
              <Flame className="h-4 w-4 shrink-0 text-[#fde047]" />
              <div className="min-w-0 leading-tight">
                <div className="text-xs font-extrabold whitespace-nowrap">
                  Ostre Sosy <span className="font-mono tabular-nums">(×{consumables.sauce})</span>
                </div>
                <div className="font-mono text-[10px] opacity-90 tabular-nums">
                  {sauceActive ? 'AKTYWNE +30%' : '+30% dmg'}
                </div>
              </div>
            </button>
          </div>
        </div>

        {/* Combat log */}
        <div className="comic-border custom-scroll max-h-[110px] overflow-y-auto rounded-xl bg-[#0d1016] px-3.5 py-2 text-xs leading-relaxed text-[#cbd5e1]">
          {logs.map((line, i) => (
            <div key={i} className={i === 0 ? 'font-bold text-[#facc15]' : ''}>
              {line}
            </div>
          ))}
        </div>
      </div>

      {/* Victory / Defeat Modal */}
      {summary && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="comic-border-lg w-full max-w-lg rounded-2xl bg-[#181c26] p-6 text-center">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full border-3 border-[#090b0f] bg-[#facc15] text-[#090b0f]">
              {summary.won ? <Sparkles className="h-7 w-7" /> : <Heart className="h-7 w-7" />}
            </div>
            <h2
              className={`font-display text-3xl font-extrabold ${
                summary.won ? 'text-[#22c55e]' : 'text-[#ef4444]'
              }`}
            >
              {summary.won ? 'WYGRANA!' : 'PORAŻKA'}
            </h2>
            <p className="mt-1 text-sm text-[#cbd5e1]">{summary.message}</p>

            {summary.won ? (
              <div className="mt-4 space-y-1.5 rounded-xl border-2 border-[#090b0f] bg-[#121620] p-4 font-mono text-sm tabular-nums">
                <div className="text-[#facc15]">Kaucja zdobyta: +{summary.kaucjaEarned} PLN</div>
                <div className="text-[#22c55e]">Butelki zdobyte: +{summary.bottlesEarned} szt.</div>
                <div className="text-[#38bdf8]">XP: +{summary.xpEarned}</div>
                {summary.debtAutoPaid > 0 && (
                  <div className="text-[#f87171]">
                    Automatyczna spłata długu: -{summary.debtAutoPaid} PLN
                  </div>
                )}
                {summary.leveledUp && (
                  <div className="pt-1 font-bold text-[#4ade80]">
                    AWANS NA POZIOM {summary.newLevel}! (+2 punkty w Siłowni na Trzepaku)
                  </div>
                )}
                {summary.contractCompletedTitle && (
                  <div className="pt-1 font-bold text-[#facc15]">
                    Zlecenie ukończone: {summary.contractCompletedTitle} ({summary.contractBonusText})
                  </div>
                )}
              </div>
            ) : (
              <div className="mt-4 rounded-xl border-2 border-[#090b0f] bg-[#2a1419] p-4 text-xs leading-relaxed text-[#fee2e2]">
                Zachowujesz postać, ekwipunek i postępy! Wracasz na Mapę Osiedla z{' '}
                <strong>połową HP (50%)</strong>. Patrol zatrzymał cię jednak na{' '}
                <strong>Komisariacie</strong> — kaucja wynosi <strong>50 PLN</strong>.
              </div>
            )}

            <div className="mt-5 flex flex-wrap justify-center gap-3">
              {summary.won && summary.streakRemaining > 0 && (
                <button
                  onClick={onNextStreakFight}
                  className={`comic-btn flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-extrabold ${
                    isTimedChallenge
                      ? 'bg-[#38bdf8] text-[#082f49]'
                      : 'bg-[#f59e0b] text-[#090b0f]'
                  }`}
                >
                  {isTimedChallenge ? <Timer className="h-4 w-4" /> : <Swords className="h-4 w-4" />}
                  Walcz dalej (seria {streakInfo.fightsWon + 2}/{streakInfo.targetFights}
                  {typeof summary.timedRemainingSec === 'number'
                    ? ` · ${formatTimer(summary.timedRemainingSec)}`
                    : ''}
                  )
                </button>
              )}
              <button
                onClick={onReturnToHub}
                className="comic-btn flex items-center gap-2 rounded-xl bg-[#facc15] px-6 py-3 text-sm font-extrabold text-[#090b0f]"
              >
                <RotateCcw className="h-4 w-4" />
                Wróć na Mapę Osiedla
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
