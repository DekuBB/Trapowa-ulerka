import { CLASSES, ENEMIES, GAME_CONSTANTS, ITEMS } from './data';
import type {
  Appearance,
  AudioSettings,
  ClassId,
  PlayerState,
  SaveData,
  Stats,
} from './types';

export function computeMaxHp(stats: Stats, armorBonus = 0): number {
  return 80 + (stats.wytrzymalosc + armorBonus) * 14;
}

export function computeMaxStamina(stats: Stats): number {
  return 75 + stats.wytrzymalosc * 7 + stats.zwinnosc * 3;
}

export function getEffectiveStats(player: PlayerState): Stats {
  const out: Stats = { ...player.stats };
  const slots = [
    player.equipped.weapon,
    player.equipped.offhand,
    player.equipped.armor,
    player.equipped.ammo,
    player.equipped.accessory,
    player.equipped.boots,
  ];
  for (const id of slots) {
    if (!id) continue;
    const item = ITEMS[id];
    if (!item?.statBonus) continue;
    out.sila += item.statBonus.sila ?? 0;
    out.zwinnosc += item.statBonus.zwinnosc ?? 0;
    out.wytrzymalosc += item.statBonus.wytrzymalosc ?? 0;
    out.celnosc += item.statBonus.celnosc ?? 0;
    out.bajera += item.statBonus.bajera ?? 0;
  }
  return out;
}

export function isDualWielding(player: PlayerState): boolean {
  const main = ITEMS[player.equipped.weapon];
  const off = player.equipped.offhand ? ITEMS[player.equipped.offhand] : null;
  return Boolean(main?.oneHanded && off?.oneHanded && off.slot === 'weapon');
}

export function getPlayerDefense(player: PlayerState): number {
  let def = 0;
  const off = player.equipped.offhand ? ITEMS[player.equipped.offhand] : null;
  const arm = player.equipped.armor ? ITEMS[player.equipped.armor] : null;
  if (off?.defense) def += off.defense;
  if (arm?.defense) def += arm.defense;
  return def;
}

export function getPlayerWeaponDamage(player: PlayerState): number {
  const main = ITEMS[player.equipped.weapon];
  return main?.damage ?? 4;
}

export function getPlayerDodgeChance(player: PlayerState): number {
  const eff = getEffectiveStats(player);
  const boots = player.equipped.boots ? ITEMS[player.equipped.boots] : null;
  return Math.min(52, 6 + eff.zwinnosc * 3 + (boots?.dodgeBonus ?? 0));
}

export function getPlayerMoveStep(player: PlayerState): number {
  const eff = getEffectiveStats(player);
  const boots = player.equipped.boots ? ITEMS[player.equipped.boots] : null;
  return GAME_CONSTANTS.BASE_MOVE_STEP + eff.zwinnosc * 6 + (boots?.moveBonus ?? 0);
}

export function getShopDiscountPct(player: PlayerState): number {
  const eff = getEffectiveStats(player);
  return Math.min(40, Math.floor(eff.bajera * 2) + player.pawnDiscountPct);
}

export function getDiscountedPrice(basePrice: number, player: PlayerState): number {
  const pct = getShopDiscountPct(player);
  return Math.max(10, Math.round(basePrice * (1 - pct / 100)));
}

export function getKaucjaMultiplier(player: PlayerState): number {
  const acc = player.equipped.accessory ? ITEMS[player.equipped.accessory] : null;
  return 1 + (acc?.kaucjaBonusPct ?? 0) / 100;
}

export function getBeastHitChance(player: PlayerState, enemyDodge: number): number {
  const beast = CLASSES[player.classId].beast;
  const acc = player.equipped.accessory ? ITEMS[player.equipped.accessory] : null;
  const eff = getEffectiveStats(player);
  return Math.max(
    55,
    Math.min(96, 68 + beast.baseHitBonus + eff.bajera * 1.5 + (acc?.beastHitBonus ?? 0) - enemyDodge * 0.45)
  );
}

export function createNewSave(
  name: string,
  classId: ClassId,
  appearance: Appearance,
  allocatedStats: Stats,
  audio: AudioSettings
): SaveData {
  const cls = CLASSES[classId];
  const finalStats: Stats = {
    sila: allocatedStats.sila + (cls.bonus.sila ?? 0),
    zwinnosc: allocatedStats.zwinnosc + (cls.bonus.zwinnosc ?? 0),
    wytrzymalosc: allocatedStats.wytrzymalosc + (cls.bonus.wytrzymalosc ?? 0),
    celnosc: allocatedStats.celnosc + (cls.bonus.celnosc ?? 0),
    bajera: allocatedStats.bajera + (cls.bonus.bajera ?? 0),
  };

  const owned = new Set<string>(['wpn_fist', 'arm_basic', 'ammo_can', cls.starterWeapon]);
  if (cls.starterOffhand) owned.add(cls.starterOffhand);
  if (cls.starterAmmo) owned.add(cls.starterAmmo);

  const maxHp = computeMaxHp(finalStats);
  const maxStamina = computeMaxStamina(finalStats);

  const player: PlayerState = {
    name: name.trim() || 'Szybki Sławek',
    classId,
    appearance: {
      ...appearance,
      pattern: appearance.pattern ?? 'classic',
    },
    stats: finalStats,
    level: 1,
    xp: 0,
    xpToNext: 100,
    skillPoints: 0,
    hp: maxHp,
    maxHp,
    stamina: maxStamina,
    maxStamina,
    kaucja: 90,
    bottles: cls.starterBottles,
    rareMaterials: 0,
    debt: 0,
    arrested: false,
    wins: 0,
    losses: 0,
    noHealWins: 0,
    pawnDiscountPct: 0,
    sauceActive: false,
    ownedItems: Array.from(owned),
    equipped: {
      weapon: cls.starterWeapon,
      offhand: cls.starterOffhand ?? null,
      armor: 'arm_basic',
      ammo: cls.starterAmmo ?? 'ammo_can',
      accessory: null,
      boots: null,
    },
    consumables: {
      energy: 1,
      soup: 1,
      sauce: 0,
    },
  };

  return {
    version: 2,
    savedAt: new Date().toISOString(),
    player,
    nextEnemyIndex: 0,
    defeatedBossIds: [],
    activeContract: null,
    completedContractIds: [],
    contractHistory: [],
    encyclopedia: {
      unlockedBeasts: [cls.beast.id],
      unlockedEnemies: [],
      unlockedItems: Array.from(owned),
    },
    audio,
    streakMode: {
      active: false,
      fightsWon: 0,
      targetFights: 2,
    },
  };
}

export function loadSave(): SaveData | null {
  try {
    const raw = localStorage.getItem(GAME_CONSTANTS.SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SaveData;
    if (!parsed?.player?.name || !parsed?.player?.stats) return null;
    if (typeof parsed.player.rareMaterials !== 'number') {
      parsed.player.rareMaterials = 0;
    }
    if (typeof parsed.player.noHealWins !== 'number') {
      parsed.player.noHealWins = 0;
    }
    if (!Array.isArray(parsed.contractHistory)) {
      parsed.contractHistory = [];
    }
    if (!parsed.player.appearance.pattern) {
      parsed.player.appearance.pattern = 'classic';
    }
    return parsed;
  } catch {
    return null;
  }
}

export function loadGlobalDefeatedBosses(): string[] {
  try {
    const raw = localStorage.getItem(GAME_CONSTANTS.UNLOCKS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as { defeatedBossIds?: string[] };
    return Array.isArray(parsed?.defeatedBossIds) ? parsed.defeatedBossIds : [];
  } catch {
    return [];
  }
}

export function recordGlobalDefeatedBoss(bossId: string): string[] {
  const current = loadGlobalDefeatedBosses();
  if (current.includes(bossId)) return current;
  const next = [...current, bossId];
  try {
    localStorage.setItem(
      GAME_CONSTANTS.UNLOCKS_KEY,
      JSON.stringify({ defeatedBossIds: next })
    );
  } catch {
    // Ignore storage quota issues
  }
  return next;
}

export function persistSave(save: SaveData): SaveData {
  const stamped: SaveData = {
    ...save,
    savedAt: new Date().toISOString(),
  };
  try {
    localStorage.setItem(GAME_CONSTANTS.SAVE_KEY, JSON.stringify(stamped));
  } catch {
    // Ignore storage quota issues
  }
  return stamped;
}

export function clearSave() {
  try {
    localStorage.removeItem(GAME_CONSTANTS.SAVE_KEY);
  } catch {
    // ignore
  }
}

export function getNextEnemy(save: SaveData) {
  const idx = save.nextEnemyIndex % ENEMIES.length;
  return ENEMIES[idx];
}

export function recalcPlayerVitals(player: PlayerState, keepCurrentRatio = false): PlayerState {
  const eff = getEffectiveStats(player);
  const prevMaxHp = player.maxHp || 100;
  const maxHp = computeMaxHp(eff);
  const maxStamina = computeMaxStamina(eff);
  const hp = keepCurrentRatio
    ? Math.min(maxHp, Math.max(1, Math.round((player.hp / prevMaxHp) * maxHp)))
    : Math.min(maxHp, Math.max(player.hp, maxHp));
  return {
    ...player,
    maxHp,
    maxStamina,
    hp: Math.min(maxHp, hp),
    stamina: Math.min(maxStamina, Math.max(player.stamina, maxStamina)),
  };
}

export function getSaveSummaryText(save: SaveData) {
  return {
    name: save.player.name,
    level: save.player.level,
    wins: save.player.wins,
    arrested: save.player.arrested,
    kaucja: save.player.kaucja,
    className: CLASSES[save.player.classId].name,
  };
}

export function getUnlockedMedalIds(save: SaveData): string[] {
  const unlocked: string[] = [];
  const totalContracts = Math.max(
    save.contractHistory?.length ?? 0,
    save.completedContractIds.length
  );
  const noHealWins = save.player.noHealWins ?? 0;

  if (totalContracts >= 1) unlocked.push('medal_first_contract');
  if (totalContracts >= 3) unlocked.push('medal_three_contracts');
  if (
    save.completedContractIds.includes('c_night_bins') ||
    (save.contractHistory ?? []).some((e) => e.contractId === 'c_night_bins')
  ) {
    unlocked.push('medal_night_bins');
  }
  if (noHealWins >= 1) unlocked.push('medal_no_heal_1');
  if (noHealWins >= 3) unlocked.push('medal_no_heal_3');
  if (save.defeatedBossIds.length >= 2) unlocked.push('medal_boss_hunter');
  return unlocked;
}
