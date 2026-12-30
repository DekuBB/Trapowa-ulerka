import type {
  ActiveBeastState,
  Appearance,
  CombatFloatText,
  CombatParticle,
  CombatProjectile,
  CombatShockwave,
  CombatSlashArc,
  CombatSpeedLine,
  EnemyDef,
  FighterAnimState,
  GearItem,
} from './types';

export interface AmbientCar {
  x: number;
  speed: number;
  color: string;
  width: number;
  dir: 1 | -1;
}

export interface AmbientCart {
  x: number;
  speed: number;
  dir: 1 | -1;
  waitTimer: number;
  wheelAngle: number;
}

export interface AmbientMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  alpha: number;
  kind: 'smoke' | 'spark';
}

export function createAmbientCars(): AmbientCar[] {
  return [
    { x: 120, speed: 62, color: '#ef4444', width: 78, dir: 1 },
    { x: 640, speed: 48, color: '#38bdf8', width: 84, dir: -1 },
    { x: 960, speed: 74, color: '#facc15', width: 68, dir: 1 },
  ];
}

export function createAmbientCart(): AmbientCart {
  return {
    x: -110,
    speed: 98,
    dir: 1,
    waitTimer: 0.6,
    wheelAngle: 0,
  };
}

export function createAmbientMotes(count = 26): AmbientMote[] {
  const out: AmbientMote[] = [];
  for (let i = 0; i < count; i++) {
    const isSmoke = i < 12;
    out.push({
      x: Math.random() * 1060,
      y: isSmoke ? 120 + Math.random() * 140 : Math.random() * 340,
      vx: isSmoke ? 8 + Math.random() * 14 : (Math.random() - 0.5) * 18,
      vy: isSmoke ? -(10 + Math.random() * 16) : -(6 + Math.random() * 14),
      r: isSmoke ? 8 + Math.random() * 14 : 1.5 + Math.random() * 2.5,
      alpha: isSmoke ? 0.14 + Math.random() * 0.14 : 0.35 + Math.random() * 0.45,
      kind: isSmoke ? 'smoke' : 'spark',
    });
  }
  return out;
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  w: number,
  h: number
) {
  const iw = img.naturalWidth || 16;
  const ih = img.naturalHeight || 9;
  const scale = Math.max(w / iw, h / ih);
  const dw = iw * scale;
  const dh = ih * scale;
  const dx = (w - dw) / 2;
  const dy = (h - dh) / 2;
  ctx.drawImage(img, dx, dy, dw, dh);
}

export function drawStageBackdrop(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  img: HTMLImageElement | null,
  mode: 'day' | 'night',
  time: number,
  cars: AmbientCar[],
  motes: AmbientMote[],
  dt: number,
  options?: { sirenActive?: boolean; showTraffic?: boolean }
) {
  // Base fallback gradient
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  if (mode === 'day') {
    grad.addColorStop(0, '#473d5e');
    grad.addColorStop(0.55, '#d97706');
    grad.addColorStop(0.72, '#334155');
    grad.addColorStop(1, '#1e293b');
  } else {
    grad.addColorStop(0, '#0b1021');
    grad.addColorStop(0.55, '#1e293b');
    grad.addColorStop(0.72, '#111827');
    grad.addColorStop(1, '#090b0f');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  if (img && img.complete && img.naturalWidth > 0) {
    drawCoverImage(ctx, img, w, h);
  }

  // Native cartoon signage overlays to blend graffiti cleanly into Polish discount parody theme
  if (mode === 'day') {
    // Cover wall section seamlessly with a bold discount billboard mural
    const bx = w * 0.575;
    const by = h * 0.305;
    const bw = w * 0.255;
    const bh = h * 0.245;
    ctx.save();
    ctx.fillStyle = '#1f2937';
    ctx.strokeStyle = '#090b0f';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.roundRect(bx + 8, by + 8, bw - 16, bh * 0.36, 4);
    ctx.fill();

    ctx.fillStyle = '#090b0f';
    ctx.font = `800 ${Math.max(12, Math.round(w * 0.017))}px "Bricolage Grotesque", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SKUP KAUCJI 40 PLN', bx + bw / 2, by + 8 + bh * 0.18);

    const pulse = 0.72 + Math.sin(time * 4.2) * 0.28;
    ctx.globalAlpha = pulse;
    ctx.fillStyle = '#ef4444';
    ctx.font = `800 ${Math.max(11, Math.round(w * 0.015))}px "Outfit", sans-serif`;
    ctx.fillText('PROMOCJA: ZUPKI 2+1', bx + bw / 2, by + bh * 0.63);
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#94a3b8';
    ctx.font = `700 ${Math.max(10, Math.round(w * 0.011))}px "JetBrains Mono", monospace`;
    ctx.fillText('DYSKONT 24H · BEZ PARAGONU', bx + bw / 2, by + bh * 0.84);
    ctx.restore();

    // Blinking sign accent on store roof
    const neonOn = Math.sin(time * 5.2) > -0.35;
    if (neonOn) {
      ctx.save();
      ctx.globalAlpha = 0.26;
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.ellipse(w * 0.28, h * 0.38, w * 0.13, h * 0.06, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  } else {
    // Night alley: replace graffiti tags with comic Polish "TRAP 24/7" & flickering "MONOPOLOWY 24H"
    const tx = w * 0.54;
    const ty = h * 0.54;
    const tw = w * 0.145;
    const th = h * 0.16;
    ctx.save();
    ctx.fillStyle = '#18181b';
    ctx.strokeStyle = '#090b0f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(tx, ty, tw, th, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f59e0b';
    ctx.font = `800 ${Math.max(12, Math.round(w * 0.017))}px "Bricolage Grotesque", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('TRAP', tx + tw / 2, ty + th * 0.36);
    ctx.fillStyle = '#38bdf8';
    ctx.font = `700 ${Math.max(10, Math.round(w * 0.012))}px "JetBrains Mono", monospace`;
    ctx.fillText('OSIEDLE 24/7', tx + tw / 2, ty + th * 0.72);
    ctx.restore();

    const sx = w * 0.85;
    const sy = h * 0.435;
    const sw = w * 0.15;
    const sh = h * 0.07;
    const flicker = Math.sin(time * 9.5) > -0.65;
    ctx.save();
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#090b0f';
    ctx.lineWidth = 3;
    ctx.fillRect(sx, sy, sw, sh);
    ctx.strokeRect(sx, sy, sw, sh);
    ctx.fillStyle = flicker ? '#facc15' : '#713f12';
    ctx.font = `800 ${Math.max(9, Math.round(w * 0.0105))}px "Bricolage Grotesque", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('MONOPOLOWY 24H', sx + sw / 2, sy + sh / 2);
    ctx.restore();

    // Flickering sodium streetlamp halo
    const lampAlpha = 0.14 + Math.sin(time * 6.5) * 0.04;
    ctx.save();
    const lg = ctx.createRadialGradient(w * 0.79, h * 0.18, 12, w * 0.79, h * 0.48, h * 0.65);
    lg.addColorStop(0, `rgba(251, 191, 36, ${lampAlpha * 1.8})`);
    lg.addColorStop(1, 'rgba(251, 191, 36, 0)');
    ctx.fillStyle = lg;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  // Background passing cars along road lane
  if (options?.showTraffic !== false) {
    const roadY = mode === 'day' ? h * 0.725 : h * 0.75;
    for (const car of cars) {
      car.x += car.speed * car.dir * dt;
      if (car.dir === 1 && car.x > w + 120) car.x = -120;
      if (car.dir === -1 && car.x < -120) car.x = w + 120;
      drawMiniCar(ctx, car.x, roadY, car.width, car.color, car.dir, mode === 'night');
    }
  }

  // Rising smoke from dumpster & dust/spark motes
  const smokeOriginX = mode === 'day' ? w * 0.66 : w * 0.81;
  for (const m of motes) {
    m.x += m.vx * dt;
    m.y += m.vy * dt;
    if (m.kind === 'smoke') {
      if (m.y < h * 0.18) {
        m.y = mode === 'day' ? h * 0.56 : h * 0.6;
        m.x = smokeOriginX + (Math.random() - 0.5) * 55;
      }
      ctx.save();
      ctx.globalAlpha = m.alpha * 0.8;
      ctx.fillStyle = mode === 'day' ? '#cbd5e1' : '#94a3b8';
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else {
      if (m.y < -10) m.y = h + 10;
      if (m.x < -10) m.x = w + 10;
      if (m.x > w + 10) m.x = -10;
      ctx.save();
      ctx.globalAlpha = m.alpha * (0.65 + Math.sin(time * 5 + m.x) * 0.35);
      ctx.fillStyle = mode === 'day' ? '#fde68a' : '#f59e0b';
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // Ground contrast band for crisp fighter readability
  const groundGrad = ctx.createLinearGradient(0, h * 0.72, 0, h);
  groundGrad.addColorStop(0, 'rgba(9,11,15,0.08)');
  groundGrad.addColorStop(1, 'rgba(9,11,15,0.42)');
  ctx.fillStyle = groundGrad;
  ctx.fillRect(0, h * 0.72, w, h * 0.28);

  // Police siren red/blue flash in boss Phase 2
  if (options?.sirenActive) {
    const isRed = Math.floor(time * 8) % 2 === 0;
    ctx.save();
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = isRed ? '#ef4444' : '#3b82f6';
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }
}

function drawMiniCar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  color: string,
  dir: 1 | -1,
  headlights: boolean
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir, 1);
  ctx.globalAlpha = 0.88;

  if (headlights) {
    const beam = ctx.createLinearGradient(width * 0.5, -10, width * 0.5 + 80, -4);
    beam.addColorStop(0, 'rgba(254, 240, 138, 0.45)');
    beam.addColorStop(1, 'rgba(254, 240, 138, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(width * 0.48, -14);
    ctx.lineTo(width * 0.48 + 80, -30);
    ctx.lineTo(width * 0.48 + 80, 6);
    ctx.lineTo(width * 0.48, -4);
    ctx.closePath();
    ctx.fill();
  }

  ctx.fillStyle = color;
  ctx.strokeStyle = '#090b0f';
  ctx.lineWidth = 3;
  // Body
  ctx.beginPath();
  ctx.roundRect(-width / 2, -22, width, 18, 4);
  ctx.fill();
  ctx.stroke();
  // Cabin
  ctx.beginPath();
  ctx.moveTo(-width * 0.28, -22);
  ctx.lineTo(-width * 0.14, -36);
  ctx.lineTo(width * 0.18, -36);
  ctx.lineTo(width * 0.3, -22);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Windows
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(-width * 0.13, -32, width * 0.28, 9);
  // Wheels
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(-width * 0.28, -3, 7, 0, Math.PI * 2);
  ctx.arc(width * 0.28, -3, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function drawRollingCart(
  ctx: CanvasRenderingContext2D,
  cart: AmbientCart,
  w: number,
  groundY: number,
  dt: number,
  time: number,
  isNight: boolean
) {
  if (cart.waitTimer > 0) {
    cart.waitTimer -= dt;
    return;
  }

  cart.x += cart.speed * cart.dir * dt;
  cart.wheelAngle += cart.speed * dt * 0.14;

  if (cart.dir === 1 && cart.x > w + 120) {
    cart.dir = -1;
    cart.speed = 86 + Math.random() * 44;
    cart.waitTimer = 3.5 + Math.random() * 4;
    return;
  }
  if (cart.dir === -1 && cart.x < -120) {
    cart.dir = 1;
    cart.speed = 86 + Math.random() * 44;
    cart.waitTimer = 3.5 + Math.random() * 4;
    return;
  }

  const rattleY = Math.sin(time * 28) * 1.6;
  ctx.save();
  ctx.translate(cart.x, groundY - 22 + rattleY);
  ctx.scale(cart.dir, 1);
  ctx.globalAlpha = isNight ? 0.72 : 0.9;

  // Ground shadow
  ctx.fillStyle = 'rgba(9, 11, 15, 0.35)';
  ctx.beginPath();
  ctx.ellipse(2, 22 - rattleY, 34, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Trailing dust puff behind the wheels
  ctx.fillStyle = isNight ? 'rgba(148,163,184,0.3)' : 'rgba(226,232,240,0.5)';
  for (let i = 0; i < 2; i++) {
    const px = -34 - i * 14 - Math.sin(time * 12 + i) * 4;
    const py = 17 - i * 4;
    ctx.beginPath();
    ctx.arc(px, py, 4.5 - i * 1.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Push handle & vertical bar
  ctx.strokeStyle = '#090b0f';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-26, -24);
  ctx.lineTo(-18, 6);
  ctx.lineTo(24, 6);
  ctx.stroke();

  // Yellow handle grip
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.roundRect(-34, -29, 12, 8, 3);
  ctx.fill();
  ctx.stroke();

  // Wire basket frame
  ctx.fillStyle = isNight ? 'rgba(148, 163, 184, 0.22)' : 'rgba(241, 245, 249, 0.36)';
  ctx.beginPath();
  ctx.moveTo(-18, -22);
  ctx.lineTo(30, -18);
  ctx.lineTo(24, 6);
  ctx.lineTo(-14, 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Wire grid lines
  ctx.strokeStyle = isNight ? '#94a3b8' : '#e2e8f0';
  ctx.lineWidth = 1.6;
  for (let gx = -8; gx <= 20; gx += 7) {
    ctx.beginPath();
    ctx.moveTo(gx, -20);
    ctx.lineTo(gx - 2, 5);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(-16, -9);
  ctx.lineTo(27, -7);
  ctx.moveTo(-15, -1);
  ctx.lineTo(25, 0);
  ctx.stroke();

  // Discount bag & flying receipt inside the cart
  ctx.fillStyle = '#ef4444';
  ctx.strokeStyle = '#090b0f';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-4, -29, 14, 15, 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, -25, 6, 4);

  // Lower chassis rail
  ctx.strokeStyle = '#090b0f';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(-18, 6);
  ctx.lineTo(-22, 16);
  ctx.lineTo(20, 16);
  ctx.stroke();

  // Spinning wheels (front wobbly caster)
  const wheels = [
    { x: -16, y: 18, wob: 0 },
    { x: 17, y: 18, wob: Math.sin(time * 24) * 1.1 },
  ];
  for (const wh of wheels) {
    ctx.save();
    ctx.translate(wh.x, wh.y + wh.wob);
    ctx.rotate(cart.wheelAngle);
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#090b0f';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-4, 0);
    ctx.lineTo(4, 0);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

export interface DrawFighterOptions {
  x: number;
  y: number;
  scale?: number;
  facing: 1 | -1;
  appearance: Appearance;
  anim: FighterAnimState;
  time: number;
  mainWeaponKind?: GearItem['visualKind'];
  offhandKind?: GearItem['visualKind'] | null;
  hasTalisman?: boolean;
  hasAntigravSlides?: boolean;
  enemyMeta?: Pick<EnemyDef, 'archetype' | 'isBoss'>;
  stunned?: boolean;
  guardUp?: boolean;
  phase2?: boolean;
}

export function drawFighter(ctx: CanvasRenderingContext2D, opts: DrawFighterOptions) {
  const {
    x,
    y,
    scale = 1,
    facing,
    appearance,
    anim,
    time,
    mainWeaponKind = 'fist',
    offhandKind = null,
    hasTalisman = false,
    hasAntigravSlides = false,
    enemyMeta,
    stunned = false,
    guardUp = false,
    phase2 = false,
  } = opts;

  const bob = Math.sin(time * 4.5 + (facing === 1 ? 0 : 1.7)) * 3;
  const hoverOffset = hasAntigravSlides ? -5 + Math.sin(time * 6.5) * 2.5 : 0;

  ctx.save();
  ctx.translate(x + anim.lungeX + anim.shakeX, y);

  // Drop shadow on asphalt
  ctx.fillStyle = 'rgba(9, 11, 15, 0.45)';
  ctx.beginPath();
  ctx.ellipse(0, 6, 36 * scale, 10 * scale, 0, 0, Math.PI * 2);
  ctx.fill();

  // Antigrav glow ring
  if (hasAntigravSlides) {
    ctx.save();
    ctx.strokeStyle = '#4ade80';
    ctx.lineWidth = 3;
    ctx.globalAlpha = 0.65 + Math.sin(time * 8) * 0.25;
    ctx.beginPath();
    ctx.ellipse(0, 2, 32 * scale, 8 * scale, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Boss Phase 2 aura
  if (phase2) {
    ctx.save();
    ctx.globalAlpha = 0.28 + Math.sin(time * 12) * 0.1;
    ctx.fillStyle = Math.floor(time * 8) % 2 === 0 ? '#ef4444' : '#3b82f6';
    ctx.beginPath();
    ctx.ellipse(0, -64 * scale, 48 * scale, 72 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.translate(0, hoverOffset);
  ctx.scale(facing * scale * (1 + (1 - anim.squashY) * 0.4), scale * anim.squashY);
  ctx.strokeStyle = '#090b0f';
  ctx.lineWidth = 4;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const bodyFlash = anim.hitFlash > 0.05;
  const suitColor = bodyFlash ? '#fef08a' : appearance.tracksuit;
  const stripeColor = bodyFlash ? '#ffffff' : appearance.stripes;
  const skinColor = bodyFlash ? '#ffffff' : appearance.skin;

  const isPunching = anim.actionPose === 'punch' || anim.actionPose === 'heavy';
  const armAngle = isPunching ? -1.15 : anim.actionPose === 'shout' ? -0.45 : anim.actionPose === 'rest' ? 0.55 : -0.15 + Math.sin(time * 3.5) * 0.06;

  // Back leg
  drawLeg(ctx, -12, -44 + bob * 0.2, suitColor, stripeColor, hasAntigravSlides, -0.06);
  // Front leg
  drawLeg(ctx, 11, -44 + bob * 0.2, suitColor, stripeColor, hasAntigravSlides, 0.08);

  // Torso (exaggerated broad cartoon shoulders)
  ctx.save();
  ctx.translate(0, -78 + bob * 0.5);
  ctx.fillStyle = suitColor;
  ctx.beginPath();
  ctx.roundRect(-27, -26, 54, 62, 14);
  ctx.fill();

  // Boss-unlocked tracksuit pattern clipped to torso silhouette
  const pattern = appearance.pattern ?? 'classic';
  if (!bodyFlash && pattern !== 'classic') {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(-27, -26, 54, 62, 14);
    ctx.clip();

    if (pattern === 'hazard') {
      ctx.fillStyle = '#facc15';
      for (let i = -54; i < 66; i += 16) {
        ctx.beginPath();
        ctx.moveTo(i, -30);
        ctx.lineTo(i + 8, -30);
        ctx.lineTo(i - 16, 40);
        ctx.lineTo(i - 24, 40);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(9,11,15,0.28)';
      ctx.fillRect(-27, -26, 54, 22);
    } else if (pattern === 'neon_grid') {
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.72 + Math.sin(time * 7) * 0.2;
      for (let gx = -24; gx <= 24; gx += 12) {
        ctx.beginPath();
        ctx.moveTo(gx, -26);
        ctx.lineTo(gx, 36);
        ctx.stroke();
      }
      for (let gy = -20; gy <= 32; gy += 12) {
        ctx.beginPath();
        ctx.moveTo(-27, gy);
        ctx.lineTo(27, gy);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#f472b6';
      ctx.fillRect(-27, 4, 54, 4);
    } else if (pattern === 'camo') {
      const patches = [
        { x: -24, y: -22, w: 20, h: 14, c: '#3f6212' },
        { x: 4, y: -18, w: 20, h: 12, c: '#78350f' },
        { x: -16, y: -2, w: 24, h: 16, c: '#1c1917' },
        { x: 6, y: 10, w: 18, h: 14, c: '#3f6212' },
        { x: -26, y: 16, w: 16, h: 18, c: '#78350f' },
        { x: -4, y: 20, w: 14, h: 14, c: '#d97706' },
      ];
      for (const pt of patches) {
        ctx.fillStyle = pt.c;
        ctx.beginPath();
        ctx.roundRect(pt.x, pt.y, pt.w, pt.h, 5);
        ctx.fill();
      }
    } else if (pattern === 'security_vest') {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-27, -26, 54, 62);
      // High-vis lime vest body
      ctx.fillStyle = '#a3e635';
      ctx.fillRect(-21, -20, 42, 54);
      // V-neck collar revealing navy shirt
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.moveTo(-10, -22);
      ctx.lineTo(10, -22);
      ctx.lineTo(0, -4);
      ctx.closePath();
      ctx.fill();
      // Reflective silver strips
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(-21, 14, 42, 6);
      ctx.fillRect(-21, 24, 42, 4);
      ctx.fillRect(-15, -18, 5, 32);
      ctx.fillRect(10, -18, 5, 32);
      // Dark chest label stripe
      ctx.fillStyle = '#090b0f';
      ctx.fillRect(-19, 1, 38, 9);
      ctx.fillStyle = '#facc15';
      ctx.font = '800 6px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('OCHRONA', 0, 5.5);
    } else if (pattern === 'police_gold') {
      ctx.fillStyle = '#0b1020';
      ctx.fillRect(-27, -26, 54, 62);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(-27, 2, 54, 5);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(-27, -26, 15, 9);
      ctx.fillRect(12, -26, 15, 9);
      ctx.fillRect(-27, 25, 54, 4);
      // Small chest badge
      ctx.beginPath();
      ctx.arc(11, -10, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#090b0f';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    ctx.restore();
  }

  // Bold comic torso outline drawn over pattern
  ctx.strokeStyle = '#090b0f';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(-27, -26, 54, 62, 14);
  ctx.stroke();

  // Iconic tracksuit side stripes
  ctx.fillStyle = stripeColor;
  ctx.fillRect(-23, -18, 4, 48);
  ctx.fillRect(-16, -18, 3, 48);
  ctx.fillRect(19, -18, 4, 48);

  // Center zipper
  ctx.strokeStyle = '#090b0f';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, -24);
  ctx.lineTo(0, 34);
  ctx.stroke();

  // Boss Komendant epaulets & badge
  if (enemyMeta?.archetype === 'komendant') {
    ctx.fillStyle = '#facc15';
    ctx.fillRect(-27, -26, 12, 8);
    ctx.fillRect(15, -26, 12, 8);
    ctx.beginPath();
    ctx.arc(10, -8, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Boss Security walkie-talkie with blinking LED & antenna
  if (enemyMeta?.archetype === 'security') {
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#090b0f';
    ctx.lineWidth = 2;
    ctx.fillRect(-24, -22, 9, 16);
    ctx.strokeRect(-24, -22, 9, 16);
    ctx.beginPath();
    ctx.moveTo(-19.5, -22);
    ctx.lineTo(-19.5, -36);
    ctx.stroke();
    ctx.fillStyle = Math.floor(time * 6) % 2 === 0 ? '#ef4444' : '#38bdf8';
    ctx.beginPath();
    ctx.arc(-19.5, -18, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Scraplord apron
  if (enemyMeta?.archetype === 'scraplord') {
    ctx.fillStyle = '#475569';
    ctx.fillRect(-18, -4, 36, 40);
    ctx.strokeRect(-18, -4, 36, 40);
  }

  // UFO Talisman glowing pendant
  if (hasTalisman) {
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-8, -22);
    ctx.lineTo(0, -6);
    ctx.lineTo(8, -22);
    ctx.stroke();
    ctx.fillStyle = '#4ade80';
    ctx.strokeStyle = '#090b0f';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, -4, 9, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Back arm (offhand / shield)
  ctx.save();
  ctx.translate(-22, -16);
  ctx.rotate(isPunching ? 0.25 : -0.2);
  ctx.fillStyle = suitColor;
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#090b0f';
  ctx.beginPath();
  ctx.roundRect(-8, -6, 16, 36, 8);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = skinColor;
  ctx.beginPath();
  ctx.arc(0, 31, 8.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (offhandKind) {
    drawWeaponOrShield(ctx, 2, 28, offhandKind, time, true);
  }
  ctx.restore();

  // Head
  ctx.save();
  ctx.translate(2, -48 + bob * 0.35);
  ctx.fillStyle = skinColor;
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#090b0f';
  ctx.beginPath();
  ctx.arc(0, 0, 23, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Ears
  ctx.beginPath();
  ctx.arc(-22, 2, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Mouth (shouting / determined)
  if (anim.actionPose === 'shout') {
    ctx.fillStyle = '#090b0f';
    ctx.beginPath();
    ctx.ellipse(9, 10, 8, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f87171';
    ctx.beginPath();
    ctx.arc(9, 14, 4, 0, Math.PI);
    ctx.fill();
  } else {
    ctx.strokeStyle = '#090b0f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(2, 10);
    ctx.lineTo(13, 8);
    ctx.stroke();
  }

  // Beard
  if (appearance.beard === 'bushy') {
    ctx.fillStyle = '#451a03';
    ctx.beginPath();
    ctx.moveTo(-14, 6);
    ctx.quadraticCurveTo(4, 34, 22, 10);
    ctx.quadraticCurveTo(14, 4, 0, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (appearance.beard === 'goatee') {
    ctx.fillStyle = '#3f2c1f';
    ctx.beginPath();
    ctx.moveTo(2, 13);
    ctx.lineTo(14, 13);
    ctx.lineTo(9, 28);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (appearance.beard === 'mustache') {
    ctx.fillStyle = '#3f2c1f';
    ctx.beginPath();
    ctx.moveTo(-4, 7);
    ctx.quadraticCurveTo(8, 1, 18, 8);
    ctx.quadraticCurveTo(8, 12, -4, 7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Eyes / Glasses
  ctx.fillStyle = '#090b0f';
  ctx.beginPath();
  ctx.arc(4, -4, 2.8, 0, Math.PI * 2);
  ctx.arc(14, -4, 2.8, 0, Math.PI * 2);
  ctx.fill();

  if (appearance.glasses === 'shades') {
    ctx.fillStyle = '#090b0f';
    ctx.fillRect(-2, -9, 24, 10);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(1, -7, 6, 3);
    ctx.fillRect(12, -7, 6, 3);
  } else if (appearance.glasses === 'visor') {
    ctx.fillStyle = '#22d3ee';
    ctx.strokeStyle = '#090b0f';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(-2, -10, 26, 11, 5);
    ctx.fill();
    ctx.stroke();
  } else if (appearance.glasses === 'nerd') {
    ctx.strokeStyle = '#090b0f';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(-2, -10, 10, 9);
    ctx.strokeRect(10, -10, 10, 9);
  }

  // Hat
  if (appearance.hat === 'pompon' || appearance.hat === 'beanie') {
    ctx.fillStyle = appearance.tracksuit;
    ctx.strokeStyle = '#090b0f';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, -10, 23, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = appearance.stripes;
    ctx.fillRect(-23, -14, 46, 8);
    ctx.strokeRect(-23, -14, 46, 8);
    if (appearance.hat === 'pompon') {
      ctx.beginPath();
      ctx.arc(-2, -36, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else if (appearance.hat === 'cap') {
    ctx.fillStyle = enemyMeta?.archetype === 'komendant' ? '#1e3a8a' : appearance.tracksuit;
    ctx.strokeStyle = '#090b0f';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, -10, 23, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Visor brim
    ctx.fillStyle = '#090b0f';
    ctx.beginPath();
    ctx.roundRect(0, -14, 30, 8, 3);
    ctx.fill();
    if (enemyMeta?.archetype === 'komendant') {
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(2, -21, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // DJ Headphones
  if (enemyMeta?.archetype === 'dj') {
    ctx.fillStyle = '#22d3ee';
    ctx.strokeStyle = '#090b0f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-27, -11, 10, 20, 4);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore(); // end head

  // Front arm (main weapon)
  ctx.save();
  ctx.translate(22, -16);
  ctx.rotate(armAngle);
  ctx.fillStyle = suitColor;
  ctx.strokeStyle = '#090b0f';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(-8, -6, 17, 38, 8);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = skinColor;
  ctx.beginPath();
  ctx.arc(0, 32, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  drawWeaponOrShield(ctx, 2, 30, mainWeaponKind, time, false);
  ctx.restore();

  ctx.restore(); // end torso

  // Guard bubble for Scraplord defense stance
  if (guardUp) {
    ctx.save();
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 4;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.ellipse(6, -68, 44, 68, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Stunned orbiting stars
  if (stunned) {
    ctx.save();
    for (let i = 0; i < 3; i++) {
      const ang = time * 5 + (i * Math.PI * 2) / 3;
      const sx = Math.cos(ang) * 26;
      const sy = -152 + Math.sin(ang) * 8;
      ctx.fillStyle = '#facc15';
      ctx.strokeStyle = '#090b0f';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sx, sy, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.restore();
}

function drawLeg(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  suitColor: string,
  stripeColor: string,
  antigrav: boolean,
  rot: number
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = suitColor;
  ctx.strokeStyle = '#090b0f';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(-9, 0, 18, 38, 6);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = stripeColor;
  ctx.fillRect(-6, 4, 3, 28);
  // Shoe / Antigrav slides
  ctx.fillStyle = antigrav ? '#22c55e' : '#0f172a';
  ctx.beginPath();
  ctx.roundRect(-9, 34, 24, 11, 5);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawWeaponOrShield(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  kind: GearItem['visualKind'],
  time: number,
  isOffhand: boolean
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = '#090b0f';
  ctx.lineWidth = 3;

  if (kind === 'bottle') {
    ctx.rotate(isOffhand ? 0.5 : 1.15);
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.roundRect(-5, -2, 10, 26, 3);
    ctx.fill();
    ctx.stroke();
    // Broken jagged top
    ctx.fillStyle = '#bbf7d0';
    ctx.beginPath();
    ctx.moveTo(-5, 24);
    ctx.lineTo(-2, 33);
    ctx.lineTo(1, 25);
    ctx.lineTo(5, 34);
    ctx.lineTo(5, 24);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (kind === 'pipe') {
    ctx.rotate(isOffhand ? 0.4 : 1.2);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(-4.5, -2, 9, 44);
    ctx.strokeRect(-4.5, -2, 9, 44);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(-5, -2, 10, 12);
    ctx.strokeRect(-5, -2, 10, 12);
  } else if (kind === 'rebar') {
    ctx.rotate(isOffhand ? 0.35 : 1.22);
    ctx.fillStyle = '#78350f';
    ctx.fillRect(-5, -4, 10, 52);
    ctx.strokeRect(-5, -4, 10, 52);
    ctx.fillStyle = '#cbd5e1';
    for (let i = 6; i < 42; i += 8) {
      ctx.fillRect(-6, i, 12, 2.5);
    }
  } else if (kind === 'crowbar_ufo') {
    ctx.rotate(isOffhand ? 0.4 : 1.2);
    ctx.shadowColor = '#4ade80';
    ctx.shadowBlur = 8 + Math.sin(time * 9) * 4;
    ctx.fillStyle = '#4ade80';
    ctx.beginPath();
    ctx.roundRect(-5, -2, 10, 48, 4);
    ctx.fill();
    ctx.stroke();
    // Curved claw
    ctx.beginPath();
    ctx.arc(4, 46, 10, Math.PI * 0.5, Math.PI * 1.4, true);
    ctx.lineWidth = 7;
    ctx.strokeStyle = '#090b0f';
    ctx.stroke();
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = '#86efac';
    ctx.stroke();
  } else if (kind === 'shield_lid') {
    ctx.fillStyle = '#94a3b8';
    ctx.beginPath();
    ctx.arc(10, -10, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#475569';
    ctx.fillRect(4, -14, 12, 8);
    ctx.strokeRect(4, -14, 12, 8);
  } else if (kind === 'shield_cart') {
    ctx.fillStyle = 'rgba(203, 213, 225, 0.85)';
    ctx.fillRect(-6, -34, 30, 46);
    ctx.strokeRect(-6, -34, 30, 46);
    ctx.lineWidth = 2;
    for (let gy = -24; gy < 8; gy += 9) {
      ctx.beginPath();
      ctx.moveTo(-6, gy);
      ctx.lineTo(24, gy);
      ctx.stroke();
    }
    for (let gx = 4; gx < 22; gx += 9) {
      ctx.beginPath();
      ctx.moveTo(gx, -34);
      ctx.lineTo(gx, 12);
      ctx.stroke();
    }
  } else if (kind === 'shield_sign') {
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 + Math.PI / 8;
      const sx = 10 + Math.cos(a) * 24;
      const sy = -10 + Math.sin(a) * 24;
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 9px "Bricolage Grotesque", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('STOP', 10, -10);
  } else if (kind === 'stun_baton') {
    ctx.rotate(isOffhand ? 0.4 : 1.18);
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.roundRect(-4.5, -2, 9, 42, 3);
    ctx.fill();
    ctx.stroke();
    // High-vis grip band
    ctx.fillStyle = '#a3e635';
    ctx.fillRect(-5, 6, 10, 8);
    ctx.strokeRect(-5, 6, 10, 8);
    // Electric tip
    ctx.shadowColor = '#38bdf8';
    ctx.shadowBlur = 9 + Math.sin(time * 18) * 4;
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(-5.5, 34, 11, 10);
    ctx.strokeRect(-5.5, 34, 11, 10);
    // Crackling arc
    ctx.strokeStyle = Math.floor(time * 16) % 2 === 0 ? '#facc15' : '#f8fafc';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-6, 44);
    ctx.lineTo(0, 49);
    ctx.lineTo(6, 43);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawBeast(ctx: CanvasRenderingContext2D, beast: ActiveBeastState, time: number) {
  const { def, x, y, attackAnim } = beast;
  ctx.save();
  const hop = Math.abs(Math.sin(time * 9)) * 8;
  ctx.translate(x, y - hop - attackAnim * 20);
  ctx.strokeStyle = '#090b0f';
  ctx.lineWidth = 3;

  // Shadow
  ctx.fillStyle = 'rgba(9, 11, 15, 0.35)';
  ctx.beginPath();
  ctx.ellipse(0, hop + 18, 22, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  if (def.id === 'beast_pigeons') {
    // Flock of 3 angry pigeons
    const offsets = [
      { ox: -16, oy: -18 + Math.sin(time * 16) * 6 },
      { ox: 12, oy: -28 + Math.cos(time * 18) * 6 },
      { ox: 0, oy: -6 + Math.sin(time * 14 + 1) * 5 },
    ];
    for (const o of offsets) {
      ctx.save();
      ctx.translate(o.ox, o.oy);
      ctx.fillStyle = '#94a3b8';
      ctx.beginPath();
      ctx.ellipse(0, 0, 14, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Flapping wing
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.moveTo(-4, -2);
      ctx.lineTo(-14, -18 - Math.sin(time * 24) * 6);
      ctx.lineTo(6, -6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Angry beak & eye
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.moveTo(12, -3);
      ctx.lineTo(22, 0);
      ctx.lineTo(12, 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(8, -3, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  } else if (def.id === 'beast_raccoon') {
    // Striped tail
    ctx.fillStyle = '#475569';
    ctx.beginPath();
    ctx.ellipse(-20, -2, 16, 8, -0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Body
    ctx.fillStyle = '#64748b';
    ctx.beginPath();
    ctx.ellipse(0, 0, 20, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Head
    ctx.beginPath();
    ctx.arc(16, -12, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Bandit mask
    ctx.fillStyle = '#090b0f';
    ctx.beginPath();
    ctx.roundRect(10, -17, 16, 7, 3);
    ctx.fill();
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(20, -14, 2.4, 0, Math.PI * 2);
    ctx.fill();
    // Ears
    ctx.fillStyle = '#475569';
    ctx.beginPath();
    ctx.arc(9, -23, 5, 0, Math.PI * 2);
    ctx.arc(19, -24, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    // Hyperactive Chihuahua
    ctx.fillStyle = '#d97706';
    ctx.beginPath();
    ctx.ellipse(0, 2, 17, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Big ears
    ctx.beginPath();
    ctx.moveTo(8, -14);
    ctx.lineTo(2, -32);
    ctx.lineTo(14, -18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(18, -14);
    ctx.lineTo(24, -31);
    ctx.lineTo(25, -12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Head
    ctx.beginPath();
    ctx.arc(15, -9, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Fierce eyes & snout
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.arc(22, -6, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(17, -11, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawProjectiles(ctx: CanvasRenderingContext2D, projectiles: CombatProjectile[]) {
  for (const p of projectiles) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rotation);
    ctx.strokeStyle = '#090b0f';
    ctx.lineWidth = 3;

    if (p.kind === 'shout') {
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, 0, 18, -Math.PI * 0.35, Math.PI * 0.35);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-10, 0, 12, -Math.PI * 0.35, Math.PI * 0.35);
      ctx.stroke();
    } else if (p.kind === 'brick') {
      ctx.fillStyle = '#b91c1c';
      ctx.fillRect(-13, -7, 26, 14);
      ctx.strokeRect(-13, -7, 26, 14);
    } else if (p.kind === 'plasma_can') {
      ctx.shadowColor = '#4ade80';
      ctx.shadowBlur = 14;
      ctx.fillStyle = '#4ade80';
      ctx.beginPath();
      ctx.roundRect(-8, -12, 16, 24, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-4, -5, 8, 10);
    } else {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.roundRect(-7, -11, 14, 22, 3);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }
}

export function drawParticles(ctx: CanvasRenderingContext2D, particles: CombatParticle[]) {
  for (const pt of particles) {
    const alpha = Math.max(0, pt.life / pt.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(pt.x, pt.y);
    ctx.fillStyle = pt.color;
    ctx.strokeStyle = '#090b0f';

    if (pt.shape === 'spark') {
      const ang = Math.atan2(pt.vy, pt.vx);
      ctx.rotate(ang);
      ctx.lineWidth = 1.4;
      const len = pt.size * 3.1;
      const wid = Math.max(1.8, pt.size * 0.72);
      ctx.beginPath();
      ctx.moveTo(len, 0);
      ctx.lineTo(0, -wid);
      ctx.lineTo(-len * 0.55, 0);
      ctx.lineTo(0, wid);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (pt.shape === 'star') {
      ctx.rotate((1 - alpha) * 4.5);
      ctx.lineWidth = 1.6;
      const rOuter = pt.size * 1.9;
      const rInner = pt.size * 0.62;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const r = i % 2 === 0 ? rOuter : rInner;
        const a = (i / 8) * Math.PI * 2;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, pt.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }
}

export function drawShockwaves(ctx: CanvasRenderingContext2D, waves: CombatShockwave[]) {
  for (const w of waves) {
    const progress = 1 - w.life / w.maxLife;
    const alpha = Math.max(0, 1 - progress);
    const radius = w.r + (w.maxR - w.r) * (1 - Math.pow(1 - progress, 3));
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = '#090b0f';
    ctx.lineWidth = Math.max(2, 11 * (1 - progress));
    ctx.beginPath();
    ctx.arc(w.x, w.y, radius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = w.color;
    ctx.lineWidth = Math.max(1.5, 6 * (1 - progress));
    ctx.beginPath();
    ctx.arc(w.x, w.y, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

export function drawSpeedLines(ctx: CanvasRenderingContext2D, lines: CombatSpeedLine[]) {
  for (const l of lines) {
    const alpha = Math.max(0, l.life / l.maxLife);
    const x1 = l.x + Math.cos(l.angle) * l.offset;
    const y1 = l.y + Math.sin(l.angle) * l.offset;
    const x2 = l.x + Math.cos(l.angle) * (l.offset + l.len);
    const y2 = l.y + Math.sin(l.angle) * (l.offset + l.len);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = l.color;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.restore();
  }
}

export function drawSlashArcs(ctx: CanvasRenderingContext2D, arcs: CombatSlashArc[]) {
  for (const a of arcs) {
    const ratio = Math.max(0, a.life / a.maxLife);
    ctx.save();
    ctx.globalAlpha = Math.min(1, ratio * 1.25);
    ctx.lineCap = 'round';
    // Bold dark outline arc
    ctx.strokeStyle = '#090b0f';
    ctx.lineWidth = (a.thickness + 6) * ratio;
    ctx.beginPath();
    ctx.arc(a.x, a.y, a.radius, a.startAngle, a.endAngle);
    ctx.stroke();
    // Outer glow color arc
    ctx.strokeStyle = a.color;
    ctx.lineWidth = a.thickness * ratio;
    ctx.beginPath();
    ctx.arc(a.x, a.y, a.radius, a.startAngle, a.endAngle);
    ctx.stroke();
    // Bright white/yellow inner core
    ctx.strokeStyle = a.coreColor;
    ctx.lineWidth = Math.max(1.5, a.thickness * 0.38 * ratio);
    ctx.beginPath();
    ctx.arc(a.x, a.y, a.radius, a.startAngle + 0.08, a.endAngle - 0.08);
    ctx.stroke();
    ctx.restore();
  }
}

export function drawCritFlash(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  intensity: number
) {
  if (intensity <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = Math.min(0.45, intensity * 0.45);
  ctx.fillStyle = '#fef08a';
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

export function drawFloatTexts(ctx: CanvasRenderingContext2D, floats: CombatFloatText[]) {
  for (const f of floats) {
    const lifeRatio = Math.max(0, f.life / f.maxLife);
    const age = 1 - lifeRatio;
    const isCrit = f.style === 'crit';
    const isCombo = f.style === 'combo';
    const alpha = Math.min(1, lifeRatio * (isCrit ? 1.8 : 1.45));

    // Elastic pop-in bounce for crits & combos
    const pop = isCrit
      ? age < 0.14
        ? 0.55 + (age / 0.14) * 0.92
        : age < 0.28
          ? 1.47 - ((age - 0.14) / 0.14) * 0.34
          : 1.13
      : isCombo
        ? age < 0.14
          ? 0.7 + (age / 0.14) * 0.65
          : 1.12
        : lifeRatio > 0.82
          ? 1 + (lifeRatio - 0.82) * 2.2
          : 1;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(f.x, f.y);
    if (f.rot) ctx.rotate(f.rot);
    else if (isCrit) ctx.rotate(-0.08 + Math.sin(age * 24) * 0.03 * lifeRatio);

    const fontSize = Math.round((isCrit ? 30 : 26) * f.scale * pop);
    ctx.font = `900 ${fontSize}px "Bricolage Grotesque", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    if (isCrit) {
      const textW = Math.max(84, ctx.measureText(f.text).width);
      const rx = textW * 0.68;
      const ry = fontSize * 0.95;
      const spikes = 14;
      ctx.save();
      ctx.fillStyle = '#ef4444';
      ctx.strokeStyle = '#090b0f';
      ctx.lineWidth = 4;
      ctx.beginPath();
      for (let i = 0; i < spikes * 2; i++) {
        const ang = (i / (spikes * 2)) * Math.PI * 2;
        const mul = i % 2 === 0 ? 1.24 : 0.76;
        const px = Math.cos(ang) * rx * mul;
        const py = Math.sin(ang) * ry * mul;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Inner blazing gold star core
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      for (let i = 0; i < spikes * 2; i++) {
        const ang = (i / (spikes * 2)) * Math.PI * 2 + 0.1;
        const mul = i % 2 === 0 ? 0.92 : 0.58;
        const px = Math.cos(ang) * rx * mul;
        const py = Math.sin(ang) * ry * mul;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    ctx.lineJoin = 'round';
    ctx.lineWidth = isCrit ? 8.5 : 6.5;
    ctx.strokeStyle = '#090b0f';
    ctx.strokeText(f.text, 0, 0);

    if (isCrit) {
      const grad = ctx.createLinearGradient(0, -fontSize * 0.55, 0, fontSize * 0.55);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.45, '#fef08a');
      grad.addColorStop(1, '#f97316');
      ctx.fillStyle = grad;
    } else if (isCombo) {
      const grad = ctx.createLinearGradient(0, -fontSize * 0.5, 0, fontSize * 0.5);
      grad.addColorStop(0, '#fef9c3');
      grad.addColorStop(1, '#facc15');
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = f.color;
    }
    ctx.fillText(f.text, 0, 0);
    ctx.restore();
  }
}
