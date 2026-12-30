import { useCallback, useEffect, useRef, useState } from 'react';
import { CombatScreen } from './components/CombatScreen';
import { CreatorScreen } from './components/CreatorScreen';
import { EncyclopediaModal } from './components/EncyclopediaModal';
import { HubScreen } from './components/HubScreen';
import { MenuScreen } from './components/MenuScreen';
import { audioEngine } from './game/audio';
import {
  BOSS_TRACKSUIT_UNLOCKS,
  CONSUMABLES,
  CONTRACTS,
  DISTRICT_ACHIEVEMENTS,
  DISTRICT_MEDALS,
  GAME_CONSTANTS,
  ITEMS,
  WEAPON_COLOR_VARIANTS,
} from './game/data';
import {
  createNewSave,
  getAchievementProgress,
  getDiscountedPrice,
  getKaucjaMultiplier,
  getNextEnemy,
  getUnlockedMedalIds,
  loadGlobalDefeatedBosses,
  loadSave,
  persistSave,
  recalcPlayerVitals,
  recordGlobalDefeatedBoss,
  upsertHallOfFame,
} from './game/persistence';
import type {
  Appearance,
  AudioSettings,
  ClassId,
  CombatResultSummary,
  ConsumableId,
  ContractHistoryEntry,
  EnemyDef,
  SaveData,
  ScreenId,
  StatKey,
  Stats,
} from './game/types';

export default function App() {
  const [screen, setScreen] = useState<ScreenId>('menu');
  const [save, setSave] = useState<SaveData | null>(() => loadSave());
  const [globalBossIds, setGlobalBossIds] = useState<string[]>(() => loadGlobalDefeatedBosses());
  const [audio, setAudio] = useState<AudioSettings>(() => {
    const existing = loadSave();
    return (
      existing?.audio ?? {
        beatTheme: 'trap',
        musicVolume: 0.35,
        sfxVolume: 0.55,
      }
    );
  });
  const [showEncyclopedia, setShowEncyclopedia] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [combatSession, setCombatSession] = useState<{
    key: number;
    nightMode: boolean;
    enemy: EnemyDef;
    timedChallenge: boolean;
    noStaminaRegen: boolean;
    initialTimeLeftSec: number | null;
  } | null>(null);

  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 3200);
  }, []);

  useEffect(() => {
    audioEngine.configure(audio);
  }, [audio]);

  useEffect(() => {
    return () => {
      audioEngine.stopBeat();
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const unlockedBossIds = Array.from(
    new Set([...globalBossIds, ...(save?.defeatedBossIds ?? [])])
  );

  const commitSave = useCallback((next: SaveData) => {
    const stored = persistSave(next);
    upsertHallOfFame(stored);
    setSave(stored);
    return stored;
  }, []);

  const handleUpdateAppearance = useCallback(
    (nextAppearance: Appearance) => {
      if (!save) return;
      audioEngine.sfx('click');
      commitSave({
        ...save,
        player: {
          ...save.player,
          appearance: nextAppearance,
        },
      });
      showToast('Zaktualizowano styl dresu!');
    },
    [commitSave, save, showToast]
  );

  const handleAudioChange = useCallback(
    (next: AudioSettings) => {
      setAudio(next);
      if (save) {
        commitSave({ ...save, audio: next });
      }
    },
    [commitSave, save]
  );

  const handleToggleMute = useCallback(() => {
    audioEngine.unlock();
    const nextTheme = audio.beatTheme === 'off' ? 'trap' : 'off';
    handleAudioChange({ ...audio, beatTheme: nextTheme });
  }, [audio, handleAudioChange]);

  const handleCreateCharacter = useCallback(
    (name: string, classId: ClassId, appearance: Appearance, stats: Stats) => {
      audioEngine.unlock();
      audioEngine.sfx('win');
      const fresh = createNewSave(name, classId, appearance, stats, audio);
      commitSave(fresh);
      setScreen('hub');
      showToast(`Witaj na osiedlu, ${fresh.player.name}!`);
    },
    [audio, commitSave, showToast]
  );

  const handleStartFight = useCallback(
    (options: { nightMode: boolean; isStreakContinuation?: boolean; timedChallenge?: boolean }) => {
      if (!save) return;
      if (save.player.arrested && !options.isStreakContinuation) {
        showToast('Najpierw wpłać kaucję na Komisariacie (50 PLN)!');
        return;
      }
      audioEngine.unlock();
      audioEngine.sfx('click');

      const enemy = getNextEnemy(save);
      const isDebtContract = save.activeContract?.id === 'c_mietek_debt';
      const isTimedContract =
        Boolean(options.timedChallenge) ||
        save.activeContract?.id === 'c_timed_rush' ||
        (Boolean(options.isStreakContinuation) && Boolean(save.streakMode.timedChallenge));

      let activeContract = save.activeContract;
      let nextStreak = save.streakMode;
      let initialTimeLeftSec: number | null = null;

      if (options.timedChallenge && save.activeContract?.id !== 'c_timed_rush') {
        activeContract = {
          id: 'c_timed_rush',
          progress: 0,
          secondaryProgress: 0,
          completed: false,
          failed: false,
        };
      }

      if (!options.isStreakContinuation) {
        nextStreak = isTimedContract
          ? {
              active: true,
              fightsWon: 0,
              targetFights: 2,
              timedChallenge: true,
              noStaminaRegen: true,
              timeLimitSec: 90,
              remainingSec: 90,
            }
          : isDebtContract
            ? { active: true, fightsWon: 0, targetFights: 2 }
            : { active: false, fightsWon: 0, targetFights: 2 };
        initialTimeLeftSec = isTimedContract ? 90 : null;
        commitSave({
          ...save,
          activeContract,
          streakMode: nextStreak,
        });
      } else if (isTimedContract) {
        initialTimeLeftSec = save.streakMode.remainingSec ?? 90;
      }

      setCombatSession({
        key: Date.now(),
        nightMode: options.nightMode,
        enemy,
        timedChallenge: isTimedContract,
        noStaminaRegen: isTimedContract,
        initialTimeLeftSec,
      });
      setScreen('combat');
    },
    [commitSave, save, showToast]
  );

  const handleBuyItem = useCallback(
    (itemId: string) => {
      if (!save) return;
      const item = ITEMS[itemId];
      if (!item || save.player.ownedItems.includes(itemId)) return;
      const price = getDiscountedPrice(item.price, save.player);
      if (save.player.kaucja < price) return;

      audioEngine.sfx('pawn_buy');
      const nextOwned = [...save.player.ownedItems, itemId];
      const nextUnlockedItems = save.encyclopedia.unlockedItems.includes(itemId)
        ? save.encyclopedia.unlockedItems
        : [...save.encyclopedia.unlockedItems, itemId];

      let nextEquipped = { ...save.player.equipped };
      if (item.slot === 'weapon' && !nextEquipped.offhand && item.oneHanded && nextEquipped.weapon !== 'wpn_fist') {
        nextEquipped.offhand = itemId;
      } else if (item.slot === 'weapon') {
        nextEquipped.weapon = itemId;
      } else if (item.slot === 'offhand') {
        nextEquipped.offhand = itemId;
      } else if (item.slot === 'armor') {
        nextEquipped.armor = itemId;
      } else if (item.slot === 'ammo') {
        nextEquipped.ammo = itemId;
      } else if (item.slot === 'accessory') {
        nextEquipped.accessory = itemId;
      } else if (item.slot === 'boots') {
        nextEquipped.boots = itemId;
      }

      const updatedPlayer = recalcPlayerVitals(
        {
          ...save.player,
          kaucja: save.player.kaucja - price,
          ownedItems: nextOwned,
          equipped: nextEquipped,
        },
        true
      );

      commitSave({
        ...save,
        player: updatedPlayer,
        encyclopedia: { ...save.encyclopedia, unlockedItems: nextUnlockedItems },
      });
      showToast(`Kupiono i założono: ${item.name}!`);
    },
    [commitSave, save, showToast]
  );

  const handleEquipItem = useCallback(
    (itemId: string, asOffhand = false) => {
      if (!save) return;
      const item = ITEMS[itemId];
      if (!item || !save.player.ownedItems.includes(itemId)) return;

      audioEngine.sfx('click');
      const nextEquipped = { ...save.player.equipped };
      if (item.slot === 'weapon') {
        if (asOffhand && item.oneHanded) {
          nextEquipped.offhand = itemId;
        } else {
          nextEquipped.weapon = itemId;
        }
      } else if (item.slot === 'offhand') {
        nextEquipped.offhand = itemId;
      } else if (item.slot === 'armor') {
        nextEquipped.armor = itemId;
      } else if (item.slot === 'ammo') {
        nextEquipped.ammo = itemId;
      } else if (item.slot === 'accessory') {
        nextEquipped.accessory = itemId;
      } else if (item.slot === 'boots') {
        nextEquipped.boots = itemId;
      }

      const updatedPlayer = recalcPlayerVitals(
        { ...save.player, equipped: nextEquipped },
        true
      );
      commitSave({ ...save, player: updatedPlayer });
      showToast(`Założono: ${item.name}`);
    },
    [commitSave, save, showToast]
  );

  const handleSellPlasmaCan = useCallback(() => {
    if (!save || !save.player.ownedItems.includes('ufo_plasma_can')) return;
    audioEngine.sfx('cash');
    const payout = ITEMS.ufo_plasma_can.sellValue ?? 320;
    const nextOwned = save.player.ownedItems.filter((id) => id !== 'ufo_plasma_can');
    const nextEquipped = { ...save.player.equipped };
    if (nextEquipped.ammo === 'ufo_plasma_can') nextEquipped.ammo = 'ammo_can';

    commitSave({
      ...save,
      player: {
        ...save.player,
        kaucja: save.player.kaucja + payout,
        ownedItems: nextOwned,
        equipped: nextEquipped,
      },
    });
    showToast(`Sprzedano Puszkę Plazmową za ${payout} PLN!`);
  }, [commitSave, save, showToast]);

  const handleSellRareMaterial = useCallback(() => {
    if (!save || (save.player.rareMaterials ?? 0) <= 0) return;
    audioEngine.sfx('cash');
    const payout = ITEMS.rare_copper.sellValue ?? 260;
    commitSave({
      ...save,
      player: {
        ...save.player,
        rareMaterials: Math.max(0, (save.player.rareMaterials ?? 0) - 1),
        kaucja: save.player.kaucja + payout,
      },
    });
    showToast(`Sprzedano Miedziany Kabel za ${payout} PLN!`);
  }, [commitSave, save, showToast]);

  const handleBuyConsumable = useCallback(
    (id: ConsumableId) => {
      if (!save) return;
      const c = CONSUMABLES[id];
      const price = getDiscountedPrice(c.price, save.player);
      if (save.player.kaucja < price) return;
      audioEngine.sfx('vending_buy');
      commitSave({
        ...save,
        player: {
          ...save.player,
          kaucja: save.player.kaucja - price,
          consumables: {
            ...save.player.consumables,
            [id]: save.player.consumables[id] + 1,
          },
        },
      });
      showToast(`Kupiono: ${c.name}`);
    },
    [commitSave, save, showToast]
  );

  const handleUseConsumableHub = useCallback(
    (id: ConsumableId) => {
      if (!save || save.player.consumables[id] <= 0) return;
      audioEngine.sfx('rest');
      if (id === 'soup') {
        const hp = Math.min(save.player.maxHp, save.player.hp + 55);
        commitSave({
          ...save,
          player: {
            ...save.player,
            hp,
            consumables: {
              ...save.player.consumables,
              soup: save.player.consumables.soup - 1,
            },
          },
        });
        showToast('Zjedzono Zupkę Chińską (+55 HP).');
      } else if (id === 'sauce') {
        commitSave({
          ...save,
          player: {
            ...save.player,
            sauceActive: true,
            consumables: {
              ...save.player.consumables,
              sauce: save.player.consumables.sauce - 1,
            },
          },
        });
        showToast('Ostre Sosy aktywne na kolejną walkę (+30% obrażeń)!');
      }
    },
    [commitSave, save, showToast]
  );

  const handleTrainStat = useCallback(
    (stat: StatKey, useFreePoint: boolean) => {
      if (!save) return;
      const cost = 45 + save.player.stats[stat] * 22;
      if (useFreePoint && save.player.skillPoints <= 0) return;
      if (!useFreePoint && save.player.kaucja < cost) return;

      audioEngine.sfx('cash');
      const nextStats = { ...save.player.stats, [stat]: save.player.stats[stat] + 1 };
      const updated = recalcPlayerVitals(
        {
          ...save.player,
          stats: nextStats,
          skillPoints: useFreePoint ? save.player.skillPoints - 1 : save.player.skillPoints,
          kaucja: useFreePoint ? save.player.kaucja : save.player.kaucja - cost,
        },
        false
      );
      commitSave({ ...save, player: updated });
      showToast(`Trening zaliczony! +1 do statystyki.`);
    },
    [commitSave, save, showToast]
  );

  const checkKaucjomatComplete = (s: SaveData): SaveData => {
    if (!s.activeContract || s.activeContract.id !== 'c_kaucjomat') return s;
    const def = CONTRACTS.find((c) => c.id === 'c_kaucjomat');
    if (!def) return s;
    const targetB = def.bottlesTarget ?? 3;
    const targetD = def.debtPayTarget ?? 50;
    if (
      s.activeContract.progress >= targetB &&
      s.activeContract.secondaryProgress >= targetD
    ) {
      audioEngine.sfx('win');
      const rewardText = `+${def.rewardKaucja} PLN, +${def.rewardBottles} but., +${def.rewardXp} XP`;
      const entry: ContractHistoryEntry = {
        id: `${def.id}_${Date.now()}`,
        contractId: def.id,
        title: def.title,
        completedAt: new Date().toISOString(),
        rewardText,
      };
      showToast(`Zlecenie „Kaucjomat” ukończone! +${def.rewardKaucja} PLN i +${def.rewardBottles} butelek.`);
      return {
        ...s,
        player: {
          ...s.player,
          kaucja: s.player.kaucja + def.rewardKaucja,
          bottles: s.player.bottles + def.rewardBottles,
          xp: s.player.xp + def.rewardXp,
        },
        activeContract: null,
        completedContractIds: s.completedContractIds.includes(def.id)
          ? s.completedContractIds
          : [...s.completedContractIds, def.id],
        contractHistory: [entry, ...(s.contractHistory ?? [])],
      };
    }
    return s;
  };

  const handleSellBottles = useCallback(() => {
    if (!save || save.player.bottles <= 0) return;
    audioEngine.sfx('cash');
    const sold = save.player.bottles;
    const gain = sold * GAME_CONSTANTS.BOTTLE_PRICE; // Exact 40 PLN per bottle!

    let nextSave: SaveData = {
      ...save,
      player: {
        ...save.player,
        bottles: 0,
        kaucja: save.player.kaucja + gain,
      },
    };

    if (save.activeContract?.id === 'c_kaucjomat') {
      const addSecondary = save.player.debt === 0 ? 25 * sold : 0;
      nextSave.activeContract = {
        ...save.activeContract,
        progress: save.activeContract.progress + sold,
        secondaryProgress: save.activeContract.secondaryProgress + addSecondary,
      };
      nextSave = checkKaucjomatComplete(nextSave);
    }

    commitSave(nextSave);
    showToast(`Sprzedano ${sold} butelek za ${gain} PLN (40 PLN / szt.)!`);
  }, [commitSave, save, showToast]);

  const handlePayBailCash = useCallback(() => {
    if (!save || !save.player.arrested || save.player.kaucja < GAME_CONSTANTS.BAIL_COST) return;
    audioEngine.sfx('cash');
    commitSave({
      ...save,
      player: {
        ...save.player,
        arrested: false,
        kaucja: save.player.kaucja - GAME_CONSTANTS.BAIL_COST,
      },
    });
    showToast('Kaucja 50 PLN wpłacona! Możesz wracać na parking.');
  }, [commitSave, save, showToast]);

  const handlePayBailLoan = useCallback(() => {
    if (!save || !save.player.arrested) return;
    audioEngine.sfx('siren');
    commitSave({
      ...save,
      player: {
        ...save.player,
        arrested: false,
        debt: save.player.debt + GAME_CONSTANTS.BAIL_COST,
      },
    });
    showToast('Wyszedłeś na pożyczkę (+50 PLN długu na Komisariacie).');
  }, [commitSave, save, showToast]);

  const handleRepayDebt = useCallback(
    (amount: number) => {
      if (!save || amount <= 0 || save.player.debt <= 0 || save.player.kaucja < amount) return;
      audioEngine.sfx('cash');
      let nextSave: SaveData = {
        ...save,
        player: {
          ...save.player,
          debt: Math.max(0, save.player.debt - amount),
          kaucja: save.player.kaucja - amount,
        },
      };
      if (save.activeContract?.id === 'c_kaucjomat') {
        nextSave.activeContract = {
          ...save.activeContract,
          secondaryProgress: save.activeContract.secondaryProgress + amount,
        };
        nextSave = checkKaucjomatComplete(nextSave);
      }
      commitSave(nextSave);
      showToast(`Spłacono ${amount} PLN długu na Komisariacie.`);
    },
    [commitSave, save, showToast]
  );

  const handleSelectContract = useCallback(
    (contractId: string) => {
      if (!save) return;
      audioEngine.sfx('click');
      const def = CONTRACTS.find((c) => c.id === contractId);
      if (!def) return;
      commitSave({
        ...save,
        activeContract: {
          id: contractId,
          progress: 0,
          secondaryProgress: 0,
          completed: false,
          failed: false,
        },
        streakMode:
          contractId === 'c_mietek_debt'
            ? { active: false, fightsWon: 0, targetFights: 2 }
            : { active: false, fightsWon: 0, targetFights: 2 },
      });
      showToast(`Przyjęto zlecenie: „${def.title}”`);
    },
    [commitSave, save, showToast]
  );

  const handleFinishCombat = useCallback(
    (payload: {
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
    }): CombatResultSummary => {
      const s = save!;
      const nextConsumables: Record<ConsumableId, number> = {
        energy: Math.max(0, s.player.consumables.energy - payload.consumablesUsed.energy),
        soup: Math.max(0, s.player.consumables.soup - payload.consumablesUsed.soup),
        sauce: Math.max(0, s.player.consumables.sauce - payload.consumablesUsed.sauce),
      };

      if (!payload.won || payload.timedOut) {
        // Defeat: Keep character & gear, return to Mapa Osiedla with EXACTLY 50% HP and arrested (50 PLN bail)!
        const halfHp = Math.max(1, Math.round(s.player.maxHp * 0.5));
        const partialStam = Math.max(20, Math.round(s.player.maxStamina * 0.6));
        const updated: SaveData = {
          ...s,
          player: {
            ...s.player,
            hp: halfHp,
            stamina: partialStam,
            losses: s.player.losses + 1,
            totalCrits: (s.player.totalCrits ?? 0) + (payload.critsLanded ?? 0),
            arrested: true,
            sauceActive: false,
            consumables: nextConsumables,
          },
          streakMode: { active: false, fightsWon: 0, targetFights: 2 },
        };
        commitSave(updated);

        return {
          won: false,
          enemyName: payload.enemy.name,
          enemyId: payload.enemy.id,
          wasNightPatrol: payload.nightMode,
          wasBoss: payload.wasBoss,
          kaucjaEarned: 0,
          bottlesEarned: 0,
          xpEarned: 0,
          debtAutoPaid: 0,
          leveledUp: false,
          newLevel: s.player.level,
          contractCompletedTitle: null,
          contractBonusText: null,
          streakRemaining: 0,
          streakJustCompleted: false,
          timedOut: Boolean(payload.timedOut),
          message: payload.timedOut
            ? 'Czas wyzwania upłynął! Brak kondycji i presja czasu dały o sobie znać.'
            : `${payload.enemy.name} okazał się tym razem za mocny. Zgarnął cię patrol!`,
        };
      }

      // Victory rewards!
      const nightMult = payload.nightMode ? 1.6 : 1;
      const kaucjaMult = getKaucjaMultiplier(s.player);
      const rawKaucja = Math.round(payload.enemy.rewardKaucja * nightMult * kaucjaMult);
      const bottlesEarned = payload.enemy.rewardBottles + (payload.nightMode ? 1 : 0);
      const xpEarned = Math.round(payload.enemy.rewardXp * nightMult);

      // Auto-repay police debt from winnings
      const debtAutoPaid = Math.min(s.player.debt, Math.round(rawKaucja * 0.5));
      let nextKaucja = s.player.kaucja + rawKaucja - debtAutoPaid;
      let nextDebt = s.player.debt - debtAutoPaid;
      let nextBottles = s.player.bottles + bottlesEarned;
      let nextXp = s.player.xp + xpEarned;
      let nextDiscount = s.player.pawnDiscountPct;
      let nextRareMaterials = s.player.rareMaterials ?? 0;
      let nextUnlockedItems = [...s.encyclopedia.unlockedItems];

      // Check active contract completion
      let contractCompletedTitle: string | null = null;
      let contractBonusText: string | null = null;
      let nextActiveContract = s.activeContract;
      let nextCompletedIds = [...s.completedContractIds];
      let nextHistory = [...(s.contractHistory ?? [])];
      let nextStreak = { ...s.streakMode };
      let streakRemaining = 0;
      let streakJustCompleted = false;

      if (s.activeContract) {
        const def = CONTRACTS.find((c) => c.id === s.activeContract?.id);
        if (def) {
          let done = false;
          if (def.type === 'delivery_guard') {
            if (!payload.usedRest || payload.playerHp > s.player.maxHp * 0.5) done = true;
          } else if (def.type === 'night_patrol' || def.type === 'night_bins') {
            if (payload.nightMode) done = true;
          } else if (def.type === 'roast_master') {
            if (payload.shoutsUsed >= 2) done = true;
          } else if (def.type === 'crit_king') {
            if ((payload.critsLanded ?? 0) >= 2) done = true;
          } else if (def.type === 'no_heal_iron') {
            if (
              payload.consumablesUsed.soup === 0 &&
              !payload.usedRest &&
              payload.playerHp >= s.player.maxHp * 0.4
            ) {
              done = true;
            }
          } else if (def.type === 'mietek_debt') {
            const newWon = s.streakMode.fightsWon + 1;
            if (newWon >= 2) {
              done = true;
              streakJustCompleted = true;
              nextStreak = { active: false, fightsWon: 0, targetFights: 2 };
            } else {
              nextStreak = { active: true, fightsWon: newWon, targetFights: 2 };
              streakRemaining = 2 - newWon;
            }
          } else if (def.type === 'timed_rush') {
            const newWon = s.streakMode.fightsWon + 1;
            if (newWon >= 2) {
              done = true;
              streakJustCompleted = true;
              nextStreak = { active: false, fightsWon: 0, targetFights: 2 };
            } else {
              nextStreak = {
                active: true,
                fightsWon: newWon,
                targetFights: 2,
                timedChallenge: true,
                noStaminaRegen: true,
                timeLimitSec: def.timeLimitSec ?? 90,
                remainingSec: payload.remainingSec ?? 45,
              };
              streakRemaining = 2 - newWon;
            }
          }

          if (done) {
            contractCompletedTitle = def.title;
            nextKaucja += def.rewardKaucja;
            nextBottles += def.rewardBottles;
            nextXp += def.rewardXp;
            if (def.rewardDiscountPct) {
              nextDiscount = Math.min(25, nextDiscount + def.rewardDiscountPct);
            }
            if (def.rewardRareMaterial) {
              nextRareMaterials += def.rewardRareMaterial;
            }
            if (def.rewardItemId && !nextUnlockedItems.includes(def.rewardItemId)) {
              nextUnlockedItems.push(def.rewardItemId);
            }
            contractBonusText = `+${def.rewardKaucja} PLN, +${def.rewardBottles} but.${
              def.rewardDiscountPct ? `, -${def.rewardDiscountPct}% w Lombardzie` : ''
            }${def.rewardRareMaterial ? `, +${def.rewardRareMaterial}× Miedziany Kabel` : ''}`;
            nextActiveContract = null;
            if (!nextCompletedIds.includes(def.id)) nextCompletedIds.push(def.id);
            nextHistory = [
              {
                id: `${def.id}_${Date.now()}`,
                contractId: def.id,
                title: def.title,
                completedAt: new Date().toISOString(),
                rewardText: contractBonusText,
                isNight: Boolean(def.nightMode),
                isRare: Boolean(def.rewardRareMaterial),
              },
              ...nextHistory,
            ];
          }
        }
      }

      // Level-up calculation
      let level = s.player.level;
      let xpToNext = s.player.xpToNext;
      let skillPoints = s.player.skillPoints;
      let leveledUp = false;
      while (nextXp >= xpToNext) {
        nextXp -= xpToNext;
        level += 1;
        xpToNext = Math.round(xpToNext * 1.35);
        skillPoints += 2;
        leveledUp = true;
      }
      if (leveledUp) {
        window.setTimeout(() => {
          audioEngine.sfx('level_up');
        }, 420);
      }

      const unlockedEnemies = s.encyclopedia.unlockedEnemies.includes(payload.enemy.id)
        ? s.encyclopedia.unlockedEnemies
        : [...s.encyclopedia.unlockedEnemies, payload.enemy.id];

      const isNewBossKill = payload.wasBoss && !s.defeatedBossIds.includes(payload.enemy.id);
      const defeatedBossIds = isNewBossKill
        ? [...s.defeatedBossIds, payload.enemy.id]
        : s.defeatedBossIds;
      let nextOwnedItems = [...s.player.ownedItems];
      let rewardWeaponName: string | null = null;
      if (isNewBossKill && payload.enemy.id === 'kierownik_ochrony') {
        if (!nextOwnedItems.includes('sec_baton')) {
          nextOwnedItems.push('sec_baton');
        }
        if (!nextUnlockedItems.includes('sec_baton')) {
          nextUnlockedItems.push('sec_baton');
        }
        rewardWeaponName = ITEMS.sec_baton.name;
      }
      if (payload.wasBoss) {
        const updatedGlobal = recordGlobalDefeatedBoss(payload.enemy.id);
        setGlobalBossIds(updatedGlobal);
        const bossUnlock = BOSS_TRACKSUIT_UNLOCKS.find((u) => u.bossId === payload.enemy.id);
        if (isNewBossKill && rewardWeaponName) {
          showToast(
            `Zdobyto nagrodę bossa: ${rewardWeaponName}!`
          );
        } else if (isNewBossKill && bossUnlock) {
          showToast(
            `Odblokowano nowy styl dresu: ${bossUnlock.patternLabel} (${bossUnlock.colorLabel})!`
          );
        }
      }

      const prevMedals = getUnlockedMedalIds(s);
      const nextNoHealWins =
        (s.player.noHealWins ?? 0) + (payload.consumablesUsed.soup === 0 ? 1 : 0);

      const updatedSave: SaveData = {
        ...s,
        nextEnemyIndex: s.nextEnemyIndex + 1,
        defeatedBossIds,
        activeContract: nextActiveContract,
        completedContractIds: nextCompletedIds,
        contractHistory: nextHistory,
        streakMode: nextStreak,
        encyclopedia: {
          ...s.encyclopedia,
          unlockedEnemies,
          unlockedItems: nextUnlockedItems,
        },
        player: {
          ...s.player,
          level,
          xp: nextXp,
          xpToNext,
          skillPoints,
          hp: Math.min(
            s.player.maxHp,
            streakRemaining > 0 ? Math.max(payload.playerHp, Math.round(s.player.maxHp * 0.45)) : s.player.maxHp
          ),
          stamina:
            streakRemaining > 0 && nextStreak.noStaminaRegen
              ? Math.max(0, Math.min(s.player.maxStamina, payload.playerStamina))
              : s.player.maxStamina,
          kaucja: nextKaucja,
          bottles: nextBottles,
          rareMaterials: nextRareMaterials,
          debt: nextDebt,
          wins: s.player.wins + 1,
          totalCrits: (s.player.totalCrits ?? 0) + (payload.critsLanded ?? 0),
          noHealWins: nextNoHealWins,
          pawnDiscountPct: nextDiscount,
          sauceActive: false,
          ownedItems: nextOwnedItems,
          consumables: nextConsumables,
        },
      };

      const newMedals = getUnlockedMedalIds(updatedSave).filter((id) => !prevMedals.includes(id));
      if (newMedals.length > 0 && !rewardWeaponName) {
        const firstMedal = DISTRICT_MEDALS.find((m) => m.id === newMedals[0]);
        if (firstMedal) {
          showToast(`Nowy Medal z Dzielnicy: „${firstMedal.title}”!`);
        }
      }

      commitSave(updatedSave);

      return {
        won: true,
        enemyName: payload.enemy.name,
        enemyId: payload.enemy.id,
        wasNightPatrol: payload.nightMode,
        wasBoss: payload.wasBoss,
        kaucjaEarned: rawKaucja,
        bottlesEarned,
        xpEarned,
        debtAutoPaid,
        leveledUp,
        newLevel: level,
        contractCompletedTitle,
        contractBonusText,
        streakRemaining,
        streakJustCompleted,
        timedRemainingSec:
          streakRemaining > 0 && nextStreak.timedChallenge
            ? (nextStreak.remainingSec ?? undefined)
            : undefined,
        message:
          payload.enemy.id === 'komendant_rewiru'
            ? 'Pokonałeś Komendanta Rewiru! Całe osiedle należy do ciebie!'
            : rewardWeaponName
              ? `Pokonałeś ${payload.enemy.name}! W nagrodę otrzymujesz broń: ${rewardWeaponName}!`
              : `Zwycięstwo nad rywalem: ${payload.enemy.name}!`,
      };
    },
    [commitSave, save, showToast]
  );

  const handleClaimAchievement = useCallback(
    (achId: string) => {
      if (!save) return;
      const def = DISTRICT_ACHIEVEMENTS.find((d) => d.id === achId);
      if (!def) return;
      const prog = getAchievementProgress(save, def);
      if (!prog.unlocked || prog.claimed) return;
      const nextClaimed = [...(save.player.claimedAchievementIds ?? []), def.id];
      const nextTitle = save.player.activeTitle ? save.player.activeTitle : def.rewardTitle;
      audioEngine.sfx('level_up');
      commitSave({
        ...save,
        player: {
          ...save.player,
          bottles: save.player.bottles + def.rewardBottles,
          claimedAchievementIds: nextClaimed,
          activeTitle: nextTitle,
        },
      });
      showToast(
        `Odebrano osiągnięcie „${def.title}”: +${def.rewardBottles} but. i tytuł «${def.rewardTitle}»!`
      );
    },
    [commitSave, save, showToast]
  );

  const handleEquipTitle = useCallback(
    (title: string | null) => {
      if (!save) return;
      audioEngine.sfx('click');
      commitSave({
        ...save,
        player: {
          ...save.player,
          activeTitle: title,
        },
      });
      showToast(title ? `Założono tytuł: «${title}»` : 'Zdjęto tytuł postaci.');
    },
    [commitSave, save, showToast]
  );

  const handleSetWeaponVariant = useCallback(
    (itemId: string, variantId: string) => {
      if (!save) return;
      const variant = WEAPON_COLOR_VARIANTS.find((v) => v.id === variantId);
      if (!variant) return;
      audioEngine.sfx('click');
      commitSave({
        ...save,
        player: {
          ...save.player,
          weaponVariants: {
            ...(save.player.weaponVariants ?? {}),
            [itemId]: variant.id,
          },
        },
      });
      const itemName = ITEMS[itemId]?.name ?? 'Broń';
      showToast(`${itemName}: ustawiono kolor „${variant.label}”.`);
    },
    [commitSave, save, showToast]
  );

  return (
    <>
      {screen === 'menu' && (
        <MenuScreen
          save={save}
          audio={audio}
          onAudioChange={handleAudioChange}
          onNewGame={() => setScreen('creator')}
          onContinue={() => {
            if (save) setScreen('hub');
          }}
          onOpenEncyclopedia={() => setShowEncyclopedia(true)}
          onUnlockAudio={() => audioEngine.unlock()}
        />
      )}

      {screen === 'creator' && (
        <CreatorScreen
          unlockedBossIds={unlockedBossIds}
          onBack={() => setScreen('menu')}
          onStart={handleCreateCharacter}
        />
      )}

      {screen === 'hub' && save && (
        <HubScreen
          save={save}
          unlockedBossIds={unlockedBossIds}
          onUpdateAppearance={handleUpdateAppearance}
          onStartFight={handleStartFight}
          onBuyItem={handleBuyItem}
          onEquipItem={handleEquipItem}
          onSetWeaponVariant={handleSetWeaponVariant}
          onSellPlasmaCan={handleSellPlasmaCan}
          onSellRareMaterial={handleSellRareMaterial}
          onBuyConsumable={handleBuyConsumable}
          onUseConsumableHub={handleUseConsumableHub}
          onTrainStat={handleTrainStat}
          onSellBottles={handleSellBottles}
          onPayBailCash={handlePayBailCash}
          onPayBailLoan={handlePayBailLoan}
          onRepayDebt={handleRepayDebt}
          onSelectContract={handleSelectContract}
          onOpenEncyclopedia={() => setShowEncyclopedia(true)}
          onManualSave={() => {
            commitSave(save);
            showToast('Gra została zapisana.');
          }}
          onBackToMenu={() => setScreen('menu')}
          toast={toast}
        />
      )}

      {screen === 'combat' && save && combatSession && (
        <CombatScreen
          key={combatSession.key}
          initialPlayer={save.player}
          enemy={combatSession.enemy}
          nightMode={combatSession.nightMode}
          activeContractId={save.activeContract?.id ?? null}
          streakInfo={save.streakMode}
          unlockedMedalIds={getUnlockedMedalIds(save)}
          isTimedChallenge={combatSession.timedChallenge}
          noStaminaRegen={combatSession.noStaminaRegen}
          initialTimeLeftSec={combatSession.initialTimeLeftSec}
          muted={audio.beatTheme === 'off'}
          onToggleMute={handleToggleMute}
          onFinishCombat={handleFinishCombat}
          onReturnToHub={() => {
            if (save.streakMode.active) {
              commitSave({
                ...save,
                streakMode: { active: false, fightsWon: 0, targetFights: 2 },
              });
            }
            setCombatSession(null);
            setScreen('hub');
          }}
          onNextStreakFight={() => {
            handleStartFight({
              nightMode: combatSession.nightMode,
              isStreakContinuation: true,
              timedChallenge: combatSession.timedChallenge,
            });
          }}
        />
      )}

      {showEncyclopedia && (
        <EncyclopediaModal
          encyclopedia={
            save?.encyclopedia ?? {
              unlockedBeasts: [],
              unlockedEnemies: [],
              unlockedItems: [],
            }
          }
          save={save}
          onClaimAchievement={handleClaimAchievement}
          onEquipTitle={handleEquipTitle}
          onClose={() => setShowEncyclopedia(false)}
        />
      )}
    </>
  );
}
