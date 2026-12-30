export type ScreenId = 'menu' | 'creator' | 'hub' | 'combat';

export type ClassId = 'kierownik' | 'recykling' | 'miotacz';

export type StatKey = 'sila' | 'zwinnosc' | 'wytrzymalosc' | 'celnosc' | 'bajera';

export type HatStyle = 'pompon' | 'beanie' | 'cap' | 'none';
export type BeardStyle = 'bushy' | 'goatee' | 'mustache' | 'none';
export type GlassesStyle = 'shades' | 'visor' | 'nerd' | 'none';

export type ItemSlot = 'weapon' | 'offhand' | 'armor' | 'ammo' | 'accessory' | 'boots';

export type ItemOrigin = 'pawn' | 'ufo' | 'starter' | 'reward';

export type ConsumableId = 'energy' | 'soup' | 'sauce';

export type BeatTheme = 'chill' | 'lofi_synth' | 'trap' | 'night' | 'off';

export type TracksuitPattern = 'classic' | 'hazard' | 'neon_grid' | 'camo' | 'security_vest' | 'police_gold';

export type HubTab = 'board' | 'pawn' | 'ufo' | 'kiosk' | 'gym' | 'depot' | 'police' | 'wardrobe';

export interface Appearance {
  tracksuit: string;
  stripes: string;
  pattern?: TracksuitPattern;
  hat: HatStyle;
  beard: BeardStyle;
  glasses: GlassesStyle;
  skin: string;
}

export interface Stats {
  sila: number;
  zwinnosc: number;
  wytrzymalosc: number;
  celnosc: number;
  bajera: number;
}

export interface BeastDef {
  id: string;
  classId: ClassId;
  name: string;
  shortName: string;
  desc: string;
  color: string;
  accent: string;
  baseHitBonus: number;
}

export interface ClassDef {
  id: ClassId;
  name: string;
  role: string;
  desc: string;
  bonus: Partial<Stats>;
  beast: BeastDef;
  starterWeapon: string;
  starterOffhand?: string;
  starterAmmo?: string;
  starterBottles: number;
}

export interface GearItem {
  id: string;
  name: string;
  slot: ItemSlot;
  origin: ItemOrigin;
  oneHanded?: boolean;
  price: number;
  desc: string;
  damage?: number;
  defense?: number;
  rangedBonus?: number;
  hitBonus?: number;
  dodgeBonus?: number;
  moveBonus?: number;
  beastHitBonus?: number;
  kaucjaBonusPct?: number;
  stunChance?: number;
  extraHitChance?: number;
  statBonus?: Partial<Stats>;
  sellValue?: number;
  visualKind:
    | 'fist'
    | 'bottle'
    | 'pipe'
    | 'rebar'
    | 'crowbar_ufo'
    | 'shield_lid'
    | 'shield_cart'
    | 'shield_sign'
    | 'tracksuit_basic'
    | 'tracksuit_denim'
    | 'tracksuit_pro'
    | 'can'
    | 'brick'
    | 'plasma_can'
    | 'ufo_talisman'
    | 'antigrav_slides'
    | 'golden_copper'
    | 'stun_baton';
}

export interface ConsumableDef {
  id: ConsumableId;
  name: string;
  price: number;
  desc: string;
  shortEffect: string;
}

export interface EquippedGear {
  weapon: string;
  offhand: string | null;
  armor: string | null;
  ammo: string | null;
  accessory: string | null;
  boots: string | null;
}

export interface PlayerState {
  name: string;
  classId: ClassId;
  appearance: Appearance;
  stats: Stats;
  level: number;
  xp: number;
  xpToNext: number;
  skillPoints: number;
  hp: number;
  maxHp: number;
  stamina: number;
  maxStamina: number;
  kaucja: number;
  bottles: number;
  rareMaterials?: number;
  debt: number;
  arrested: boolean;
  wins: number;
  losses: number;
  noHealWins?: number;
  totalCrits?: number;
  activeTitle?: string | null;
  claimedAchievementIds?: string[];
  weaponVariants?: Record<string, string>;
  pawnDiscountPct: number;
  sauceActive: boolean;
  ownedItems: string[];
  equipped: EquippedGear;
  consumables: Record<ConsumableId, number>;
}

export interface EnemyDef {
  id: string;
  name: string;
  title: string;
  tier: number;
  isBoss: boolean;
  archetype: 'standard' | 'tank' | 'dj' | 'scraplord' | 'security' | 'komendant';
  desc: string;
  appearance: Appearance;
  stats: Stats;
  maxHp: number;
  maxStamina: number;
  damage: number;
  defense: number;
  rangedDamage: number;
  dualWield?: boolean;
  shieldKind?: 'shield_cart' | 'shield_lid' | 'shield_sign' | null;
  weaponKind?: 'fist' | 'bottle' | 'pipe' | 'rebar' | 'stun_baton';
  rewardKaucja: number;
  rewardBottles: number;
  rewardXp: number;
  taunts: string[];
}

export type ContractType =
  | 'delivery_guard'
  | 'mietek_debt'
  | 'night_patrol'
  | 'kaucjomat'
  | 'roast_master'
  | 'dual_frenzy'
  | 'night_bins'
  | 'timed_rush'
  | 'crit_king'
  | 'no_heal_iron';

export interface ContractDef {
  id: string;
  type: ContractType;
  title: string;
  desc: string;
  goalText: string;
  rewardKaucja: number;
  rewardBottles: number;
  rewardXp: number;
  rewardDiscountPct?: number;
  rewardItemId?: string;
  rewardRareMaterial?: number;
  nightMode?: boolean;
  streakRequired?: number;
  bottlesTarget?: number;
  debtPayTarget?: number;
  noStaminaRegen?: boolean;
  timeLimitSec?: number;
}

export interface ActiveContract {
  id: string;
  progress: number;
  secondaryProgress: number;
  completed: boolean;
  failed: boolean;
  note?: string;
}

export interface EncyclopediaState {
  unlockedBeasts: string[];
  unlockedEnemies: string[];
  unlockedItems: string[];
}

export interface AudioSettings {
  beatTheme: BeatTheme;
  musicVolume: number;
  sfxVolume: number;
}

export interface ContractHistoryEntry {
  id: string;
  contractId: string;
  title: string;
  completedAt: string;
  rewardText: string;
  isNight?: boolean;
  isRare?: boolean;
}

export interface SaveData {
  version: number;
  savedAt: string;
  player: PlayerState;
  nextEnemyIndex: number;
  defeatedBossIds: string[];
  activeContract: ActiveContract | null;
  completedContractIds: string[];
  contractHistory?: ContractHistoryEntry[];
  encyclopedia: EncyclopediaState;
  audio: AudioSettings;
  streakMode: {
    active: boolean;
    fightsWon: number;
    targetFights: number;
    noStaminaRegen?: boolean;
    timeLimitSec?: number;
    remainingSec?: number;
    timedChallenge?: boolean;
  };
}

export interface CombatFloatText {
  id: number;
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  scale: number;
  life: number;
  maxLife: number;
  style?: 'normal' | 'crit' | 'combo';
  rot?: number;
}

export interface CombatParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  gravity: number;
  shape?: 'dot' | 'spark' | 'star';
}

export interface CombatProjectile {
  x: number;
  y: number;
  startX: number;
  targetX: number;
  startY: number;
  targetY: number;
  t: number;
  speed: number;
  kind: 'can' | 'brick' | 'plasma_can' | 'shout';
  color: string;
  rotation: number;
}

export interface CombatShockwave {
  x: number;
  y: number;
  r: number;
  maxR: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface CombatSpeedLine {
  x: number;
  y: number;
  angle: number;
  len: number;
  offset: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface CombatSlashArc {
  x: number;
  y: number;
  radius: number;
  startAngle: number;
  endAngle: number;
  color: string;
  coreColor: string;
  life: number;
  maxLife: number;
  thickness: number;
}

export interface FighterAnimState {
  lungeX: number;
  shakeX: number;
  hitFlash: number;
  squashY: number;
  actionPose: 'idle' | 'punch' | 'heavy' | 'throw' | 'shout' | 'rest' | 'summon' | 'hurt';
  poseTimer: number;
}

export interface ActiveBeastState {
  def: BeastDef;
  remainingAttacks: number;
  x: number;
  y: number;
  attackAnim: number;
  side: 'player';
}

export interface CombatResultSummary {
  won: boolean;
  enemyName: string;
  enemyId: string;
  wasNightPatrol: boolean;
  wasBoss: boolean;
  kaucjaEarned: number;
  bottlesEarned: number;
  xpEarned: number;
  debtAutoPaid: number;
  leveledUp: boolean;
  newLevel: number;
  contractCompletedTitle: string | null;
  contractBonusText: string | null;
  streakRemaining: number;
  streakJustCompleted: boolean;
  timedRemainingSec?: number;
  timedOut?: boolean;
  message: string;
}

export interface CombatActionMeta {
  id: 'left' | 'right' | 'quick' | 'normal' | 'heavy' | 'throw' | 'shout' | 'beast' | 'rest';
  label: string;
  hitChance?: number;
  staminaCost: number;
  rangeLabel: string;
  hotkey: string;
  isDualWield?: boolean;
  disabled?: boolean;
  disabledReason?: string;
}
