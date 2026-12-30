import React, { useState } from 'react';
import {
  Award,
  CheckCircle2,
  ClipboardList,
  Flame,
  Lock,
  Medal,
  Moon,
  Recycle,
  ShieldCheck,
  Sparkles,
  Swords,
  Trophy,
  X,
} from 'lucide-react';
import {
  BOSS_TRACKSUIT_UNLOCKS,
  CLASSES,
  CONTRACTS,
  DISTRICT_ACHIEVEMENTS,
  DISTRICT_MEDALS,
  ENEMIES,
  ITEMS,
} from '../game/data';
import {
  getAchievementProgress,
  getClaimableAchievementCount,
  getUnlockedMedalIds,
} from '../game/persistence';
import type { EncyclopediaState, SaveData } from '../game/types';
import { PixelItemIcon } from './PixelItemIcon';

interface EncyclopediaModalProps {
  encyclopedia: EncyclopediaState;
  save?: SaveData | null;
  onClaimAchievement?: (achId: string) => void;
  onEquipTitle?: (title: string | null) => void;
  onClose: () => void;
}

type EncTab = 'achievements' | 'medals' | 'history' | 'beasts' | 'enemies' | 'items';

function formatDatePl(iso: string): string {
  try {
    return new Date(iso).toLocaleString('pl-PL', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export const EncyclopediaModal: React.FC<EncyclopediaModalProps> = ({
  encyclopedia,
  save = null,
  onClaimAchievement,
  onEquipTitle,
  onClose,
}) => {
  const [tab, setTab] = useState<EncTab>('achievements');

  const beasts = Object.values(CLASSES).map((c) => c.beast);
  const allItems = Object.values(ITEMS).filter((i) => i.id !== 'wpn_fist' && i.id !== 'arm_basic');
  const history = save?.contractHistory ?? [];
  const unlockedMedals = save ? getUnlockedMedalIds(save) : [];
  const claimableCount = save ? getClaimableAchievementCount(save) : 0;
  const unlockedAchCount = save
    ? DISTRICT_ACHIEVEMENTS.filter((d) => getAchievementProgress(save, d).unlocked).length
    : 0;
  const activeTitle = save?.player.activeTitle ?? null;
  const legacyCompleted =
    history.length === 0 && (save?.completedContractIds.length ?? 0) > 0
      ? save!.completedContractIds
          .map((id) => CONTRACTS.find((c) => c.id === id))
          .filter((c): c is NonNullable<typeof c> => Boolean(c))
      : [];

  const renderMedalIcon = (kind: (typeof DISTRICT_MEDALS)[number]['icon'], className: string) => {
    switch (kind) {
      case 'contract':
        return <ClipboardList className={className} />;
      case 'night':
        return <Moon className={className} />;
      case 'no_heal':
        return <ShieldCheck className={className} />;
      case 'iron':
        return <Flame className={className} />;
      case 'boss':
        return <Swords className={className} />;
      default:
        return <Medal className={className} />;
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Osiągnięcia, Statystyki i Encyklopedia"
    >
      <div className="comic-border-lg flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-[#181c26]">
        <div className="flex items-center justify-between border-b-3 border-[#090b0f] bg-[#11151f] px-5 py-3.5">
          <div>
            <h2 className="font-display flex items-center gap-2 text-xl font-extrabold text-[#facc15]">
              <Award className="h-5 w-5" />
              Osiągnięcia, Statystyki i Encyklopedia
            </h2>
            <p className="text-xs text-[#9aa5b8] tabular-nums">
              Osiągnięcia: {unlockedAchCount}/{DISTRICT_ACHIEVEMENTS.length} · Medale:{' '}
              {unlockedMedals.length}/{DISTRICT_MEDALS.length} · Bestie:{' '}
              {encyclopedia.unlockedBeasts.length}/{beasts.length} · Rywale:{' '}
              {encyclopedia.unlockedEnemies.length}/{ENEMIES.length} · Fanty:{' '}
              {encyclopedia.unlockedItems.filter((id) => id !== 'wpn_fist' && id !== 'arm_basic').length}/{allItems.length}
            </p>
          </div>
          <button
            onClick={onClose}
            className="comic-btn flex h-9 w-9 items-center justify-center rounded-lg bg-[#242b3d] text-[#f8fafc] hover:bg-[#313b54]"
            aria-label="Zamknij"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-wrap gap-2 border-b border-[#2b3347] bg-[#141822] px-5 py-2.5">
          {(
            [
              { id: 'achievements', label: 'Osiągnięcia Dzielnicy', badge: claimableCount },
              { id: 'medals', label: 'Medale z Dzielnicy', badge: 0 },
              { id: 'history', label: 'Historia zleceń', badge: 0 },
              { id: 'beasts', label: 'Osiedlowe Bestie', badge: 0 },
              { id: 'enemies', label: 'Rywale i Bosowie', badge: 0 },
              { id: 'items', label: 'Sprzęt i Fanty UFO', badge: 0 },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition-colors whitespace-nowrap ${
                tab === t.id
                  ? 'bg-[#facc15] text-[#090b0f]'
                  : 'bg-[#212736] text-[#cbd5e1] hover:bg-[#2c3549]'
              }`}
            >
              <span>{t.label}</span>
              {t.badge > 0 && (
                <span className="rounded-full bg-[#22c55e] px-1.5 py-0.5 font-mono text-[10px] font-extrabold leading-none text-[#052e16] tabular-nums">
                  +{t.badge}
                </span>
              )}
            </button>
          ))}
        </div>

        <div className="custom-scroll flex-1 overflow-y-auto p-5">
          {tab === 'achievements' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-[#090b0f] bg-[#121620] px-4 py-3 text-xs text-[#cbd5e1]">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
                  <span>
                    Zdobyte:{' '}
                    <strong className="font-mono text-[#facc15] tabular-nums">
                      {unlockedAchCount}/{DISTRICT_ACHIEVEMENTS.length}
                    </strong>
                  </span>
                  <span>
                    Do odbioru:{' '}
                    <strong className="font-mono text-[#22c55e] tabular-nums">
                      {claimableCount}
                    </strong>
                  </span>
                  <span>
                    Trafienia kryt.:{' '}
                    <strong className="font-mono text-[#f97316] tabular-nums">
                      {save?.player.totalCrits ?? 0}
                    </strong>
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[#9aa5b8]">Aktywny tytuł:</span>
                  {activeTitle ? (
                    <>
                      <span className="rounded-md border border-[#facc15]/60 bg-[#2a220d] px-2 py-0.5 font-display text-[11px] font-extrabold text-[#facc15]">
                        «{activeTitle}»
                      </span>
                      {onEquipTitle && (
                        <button
                          type="button"
                          onClick={() => onEquipTitle(null)}
                          className="rounded-md bg-[#242b3d] px-2 py-0.5 text-[10px] font-bold text-[#cbd5e1] hover:bg-[#313b54] whitespace-nowrap"
                        >
                          Zdejmij
                        </button>
                      )}
                    </>
                  ) : (
                    <span className="font-semibold text-[#64748b]">Brak</span>
                  )}
                </div>
              </div>

              {!save ? (
                <div className="rounded-xl border-2 border-[#090b0f] bg-[#121620] p-5 text-center text-xs text-[#9aa5b8]">
                  Rozpocznij grę, aby zdobywać Osiągnięcia Dzielnicy, odbierać butelki i odblokowywać
                  unikalne tytuły dla postaci.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {DISTRICT_ACHIEVEMENTS.map((def) => {
                    const prog = getAchievementProgress(save, def);
                    const pct = Math.max(
                      0,
                      Math.min(100, Math.round((prog.current / def.target) * 100))
                    );
                    const isEquipped = activeTitle === def.rewardTitle;
                    const canClaim = prog.unlocked && !prog.claimed;

                    return (
                      <div
                        key={def.id}
                        className={`flex flex-col justify-between rounded-xl border-2 p-4 transition-colors ${
                          canClaim
                            ? 'border-[#22c55e] bg-[#12261e]'
                            : prog.unlocked
                              ? 'border-[#facc15] bg-[#202738]'
                              : 'border-[#090b0f] bg-[#121620] opacity-85'
                        }`}
                      >
                        <div>
                          <div className="flex items-start gap-3">
                            <div
                              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border-2 border-[#090b0f] ${
                                prog.unlocked ? '' : 'grayscale opacity-50'
                              }`}
                              style={{ backgroundColor: prog.unlocked ? def.color : '#334155' }}
                            >
                              {prog.unlocked ? (
                                <Trophy className="h-5 w-5 text-[#090b0f]" />
                              ) : (
                                <Lock className="h-4 w-4 text-[#cbd5e1]" />
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-start justify-between gap-2">
                                <h3 className="font-display text-sm font-extrabold leading-tight text-[#f8fafc]">
                                  {def.title}
                                </h3>
                                <span
                                  className={`shrink-0 font-mono text-[10px] font-extrabold tabular-nums ${
                                    prog.claimed
                                      ? 'text-[#facc15]'
                                      : canClaim
                                        ? 'text-[#4ade80]'
                                        : 'text-[#64748b]'
                                  }`}
                                >
                                  {prog.claimed
                                    ? 'Odebrane'
                                    : canClaim
                                      ? 'Gotowe!'
                                      : `${prog.current}/${prog.target}`}
                                </span>
                              </div>
                              <div
                                className="mt-0.5 text-[11px] font-bold"
                                style={{ color: prog.unlocked ? def.color : '#9aa5b8' }}
                              >
                                {def.conditionText}
                              </div>
                            </div>
                          </div>

                          <p className="mt-2 text-xs leading-relaxed text-[#cbd5e1]">{def.desc}</p>

                          {/* Progress bar */}
                          <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full border border-[#090b0f] bg-[#0a0d13]">
                            <div
                              className="h-full transition-[width] duration-300"
                              style={{
                                width: `${pct}%`,
                                backgroundColor: prog.unlocked ? def.color : '#475569',
                              }}
                            />
                          </div>

                          {/* Reward badges */}
                          <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11px]">
                            <span className="inline-flex items-center gap-1 rounded-md border border-[#14532d] bg-[#0f1d18] px-2 py-0.5 font-mono font-bold text-[#4ade80] tabular-nums">
                              <Recycle className="h-3 w-3" />+{def.rewardBottles} but.
                            </span>
                            <span className="inline-flex items-center gap-1 rounded-md border border-[#854d0e] bg-[#241d0b] px-2 py-0.5 font-display font-bold text-[#facc15]">
                              Tytuł: «{def.rewardTitle}»
                            </span>
                          </div>
                        </div>

                        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[#2d3548] pt-2.5">
                          {canClaim && onClaimAchievement && (
                            <button
                              type="button"
                              onClick={() => onClaimAchievement(def.id)}
                              className="comic-btn flex-1 rounded-lg bg-[#22c55e] px-3 py-1.5 text-xs font-extrabold text-[#052e16] whitespace-nowrap hover:bg-[#4ade80]"
                            >
                              Odbierz +{def.rewardBottles} but.
                            </button>
                          )}
                          {prog.unlocked && onEquipTitle && (
                            <button
                              type="button"
                              onClick={() => onEquipTitle(isEquipped ? null : def.rewardTitle)}
                              className={`comic-btn rounded-lg px-3 py-1.5 text-xs font-extrabold whitespace-nowrap ${
                                canClaim ? '' : 'flex-1'
                              } ${
                                isEquipped
                                  ? 'bg-[#facc15] text-[#090b0f]'
                                  : 'bg-[#212736] text-[#f8fafc] hover:bg-[#2d364a]'
                              }`}
                            >
                              {isEquipped ? 'Aktywny ✓' : 'Załóż tytuł'}
                            </button>
                          )}
                          {!prog.unlocked && (
                            <span className="w-full text-center font-mono text-[11px] font-semibold text-[#64748b] tabular-nums">
                              Postęp: {prog.current}/{prog.target} ({pct}%)
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {tab === 'medals' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border-2 border-[#090b0f] bg-[#121620] px-4 py-3 text-xs text-[#cbd5e1]">
                <span>
                  Wygrane bez apteczki (Zupki):{' '}
                  <strong className="font-mono text-[#38bdf8] tabular-nums">
                    {save?.player.noHealWins ?? 0}
                  </strong>
                </span>
                <span>
                  Ukończone zlecenia:{' '}
                  <strong className="font-mono text-[#22c55e] tabular-nums">
                    {save ? Math.max(history.length, save.completedContractIds.length) : 0}
                  </strong>
                </span>
                <span>
                  Zdobyte medale:{' '}
                  <strong className="font-mono text-[#facc15] tabular-nums">
                    {unlockedMedals.length}/{DISTRICT_MEDALS.length}
                  </strong>
                </span>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {DISTRICT_MEDALS.map((m) => {
                  const unlocked = unlockedMedals.includes(m.id);
                  return (
                    <div
                      key={m.id}
                      className={`rounded-xl border-2 p-4 transition-colors ${
                        unlocked
                          ? 'border-[#facc15] bg-[#202738]'
                          : 'border-[#090b0f] bg-[#121620] opacity-70'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <div
                          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-3 border-[#090b0f] ${
                            unlocked ? '' : 'grayscale opacity-45'
                          }`}
                          style={{ backgroundColor: unlocked ? m.color : '#334155' }}
                        >
                          {unlocked ? (
                            renderMedalIcon(m.icon, 'h-5 w-5 text-[#090b0f]')
                          ) : (
                            <Lock className="h-4 w-4 text-[#cbd5e1]" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="font-display text-sm font-extrabold text-[#f8fafc]">
                            {m.title}
                          </div>
                          <div className="mt-0.5 text-[11px] font-bold" style={{ color: unlocked ? m.color : '#9aa5b8' }}>
                            {m.conditionText}
                          </div>
                        </div>
                      </div>
                      <p className="mt-2.5 text-xs leading-relaxed text-[#cbd5e1]">{m.desc}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
          {tab === 'history' && (
            <div className="space-y-4">
              {save ? (
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
                  {[
                    { label: 'Wygrane', value: save.player.wins, color: 'text-[#22c55e]' },
                    { label: 'Przegrane', value: save.player.losses, color: 'text-[#f87171]' },
                    {
                      label: 'Bossowie',
                      value: `${save.defeatedBossIds.length}/${BOSS_TRACKSUIT_UNLOCKS.length}`,
                      color: 'text-[#facc15]',
                    },
                    {
                      label: 'Zlecenia',
                      value: Math.max(history.length, save.completedContractIds.length),
                      color: 'text-[#38bdf8]',
                    },
                    { label: 'Poziom', value: save.player.level, color: 'text-[#a78bfa]' },
                    { label: 'Kaucja', value: `${save.player.kaucja} PLN`, color: 'text-[#facc15]' },
                  ].map((stat) => (
                    <div
                      key={stat.label}
                      className="rounded-xl border-2 border-[#090b0f] bg-[#121620] px-3 py-2.5 text-center"
                    >
                      <div className="text-[11px] font-semibold text-[#9aa5b8]">{stat.label}</div>
                      <div className={`font-mono text-base font-extrabold tabular-nums ${stat.color}`}>
                        {stat.value}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-xl border-2 border-[#090b0f] bg-[#121620] p-4 text-sm text-[#cbd5e1]">
                  Rozpocznij grę, aby zbierać statystyki walk i historię wykonanych zleceń.
                </div>
              )}

              <div>
                <h3 className="font-display mb-2.5 flex items-center gap-1.5 text-base font-extrabold text-[#f8fafc]">
                  <ClipboardList className="h-4 w-4 text-[#facc15]" />
                  Zrealizowane zlecenia
                </h3>

                {history.length === 0 && legacyCompleted.length === 0 ? (
                  <div className="rounded-xl border-2 border-[#090b0f] bg-[#121620] p-5 text-center text-xs text-[#9aa5b8]">
                    Nie ukończyłeś jeszcze żadnego zlecenia. Zajrzyj na Tablicę Ogłoszeń na Mapie
                    Osiedla i podejmij pierwsze wyzwanie!
                  </div>
                ) : (
                  <div className="space-y-2">
                    {history.map((entry) => (
                      <div
                        key={entry.id}
                        className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border-2 p-3 ${
                          entry.isRare
                            ? 'border-[#fb923c] bg-[#1c1512]'
                            : 'border-[#090b0f] bg-[#202738]'
                        }`}
                      >
                        <div className="flex items-start gap-2.5">
                          <CheckCircle2
                            className={`mt-0.5 h-4 w-4 shrink-0 ${
                              entry.isRare ? 'text-[#fb923c]' : 'text-[#22c55e]'
                            }`}
                          />
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-display text-sm font-extrabold text-[#f8fafc]">
                                {entry.title}
                              </span>
                              {entry.isNight && (
                                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#a5b4fc]">
                                  <Moon className="h-3 w-3" />
                                  Nocny Patrol
                                </span>
                              )}
                              {entry.isRare && (
                                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#fb923c]">
                                  <Sparkles className="h-3 w-3" />
                                  Rzadka nagroda
                                </span>
                              )}
                            </div>
                            <div className="mt-0.5 font-mono text-[11px] font-bold text-[#facc15] tabular-nums">
                              {entry.rewardText}
                            </div>
                          </div>
                        </div>
                        <span className="font-mono text-[11px] text-[#9aa5b8] tabular-nums">
                          {formatDatePl(entry.completedAt)}
                        </span>
                      </div>
                    ))}

                    {legacyCompleted.map((def) => (
                      <div
                        key={def.id}
                        className="flex items-center justify-between gap-2 rounded-xl border-2 border-[#090b0f] bg-[#202738] p-3"
                      >
                        <div className="flex items-start gap-2.5">
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#22c55e]" />
                          <div>
                            <div className="font-display text-sm font-extrabold text-[#f8fafc]">
                              {def.title}
                            </div>
                            <div className="mt-0.5 font-mono text-[11px] font-bold text-[#facc15] tabular-nums">
                              +{def.rewardKaucja} PLN · +{def.rewardBottles} but.
                              {def.rewardRareMaterial ? ` · +${def.rewardRareMaterial}× Miedziany Kabel` : ''}
                            </div>
                          </div>
                        </div>
                        <span className="font-mono text-[11px] text-[#64748b]">Wcześniej</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'beasts' && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {beasts.map((b) => {
                const unlocked = encyclopedia.unlockedBeasts.includes(b.id);
                return (
                  <div
                    key={b.id}
                    className={`rounded-xl border-2 border-[#090b0f] p-4 ${
                      unlocked ? 'bg-[#202738]' : 'bg-[#121620] opacity-70'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-base font-extrabold text-[#facc15]">
                        {unlocked ? b.name : 'Nieodkryta bestia'}
                      </span>
                      {!unlocked && <Lock className="h-4 w-4 text-[#64748b]" />}
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-[#cbd5e1]">
                      {unlocked
                        ? b.desc
                        : `Zagraj klasą ${CLASSES[b.classId].name}, aby odblokować ten wpis.`}
                    </p>
                    <div className="mt-3 text-[11px] font-semibold text-[#9aa5b8] tabular-nums">
                      Obrażenia: 20 / trafienie · Koszt: 35 kondycji · 2 tury
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'enemies' && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {ENEMIES.map((e) => {
                const unlocked = encyclopedia.unlockedEnemies.includes(e.id);
                return (
                  <div
                    key={e.id}
                    className={`rounded-xl border-2 border-[#090b0f] p-4 ${
                      unlocked ? 'bg-[#202738]' : 'bg-[#121620] opacity-75'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-base font-extrabold text-[#f8fafc]">
                        {e.name}
                      </span>
                      <span className="text-[11px] font-bold text-[#facc15]">
                        {e.isBoss ? 'BOSS' : `Poziom ${e.tier}`}
                      </span>
                    </div>
                    <div className="mt-0.5 text-xs font-semibold text-[#38bdf8]">{e.title}</div>
                    <p className="mt-2 text-xs leading-relaxed text-[#cbd5e1]">
                      {unlocked
                        ? e.desc
                        : 'Pokonaj tego przeciwnika na parkingu lub w nocnej alejce, aby odblokować pełny opis.'}
                    </p>
                    {unlocked && (
                      <div className="mt-2.5 text-[11px] font-mono text-[#9aa5b8] tabular-nums">
                        HP {e.maxHp} · DMG {e.damage} · DEF {e.defense} · Nagroda {e.rewardKaucja} PLN
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'items' && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {allItems.map((item) => {
                const unlocked = encyclopedia.unlockedItems.includes(item.id);
                const isUfo = item.origin === 'ufo';
                return (
                  <div
                    key={item.id}
                    className={`rounded-xl border-2 border-[#090b0f] p-3.5 ${
                      unlocked ? 'bg-[#202738]' : 'bg-[#121620] opacity-70'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <div
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border-2 border-[#090b0f] ${
                          unlocked ? 'bg-[#121620]' : 'bg-[#0b0e15] grayscale opacity-50'
                        }`}
                      >
                        {unlocked ? (
                          <PixelItemIcon kind={item.visualKind} size={28} />
                        ) : (
                          <Lock className="h-4 w-4 text-[#64748b]" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <span
                          className={`font-display block text-sm font-extrabold leading-tight ${
                            isUfo
                              ? 'text-[#4ade80]'
                              : item.origin === 'reward'
                                ? 'text-[#fb923c]'
                                : 'text-[#facc15]'
                          }`}
                        >
                          {unlocked ? item.name : 'Nieodkryty fant'}
                        </span>
                        <div className="mt-0.5 text-[11px] text-[#9aa5b8]">
                          {isUfo
                            ? 'Stoisko Pana Ufola'
                            : item.origin === 'reward'
                              ? 'Rzadki surowiec (Nagroda ze zlecenia)'
                              : 'Lombard u Pana Mietka'}
                        </div>
                      </div>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-[#cbd5e1]">
                      {unlocked ? item.desc : 'Kup lub zdobądź ten przedmiot, aby dodać go do kolekcji.'}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

