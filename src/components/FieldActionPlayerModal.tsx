/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import { ActionType, Player, PlayerMatchStats } from '../types/scout';
import { filterPlayersAdvanced, calculatePlayerTotalActions } from '../utils/stats';
import { Button3D, Button3DVariant } from './Button3D';
import { Search, X, Check, UserCheck } from 'lucide-react';
import { useI18n } from '../i18n';

export interface PendingFieldActionMeta {
  actionType: ActionType;
  label: string;
  subtext: string;
  variant: Button3DVariant;
  icon: React.ReactNode;
  scoreDeltaLabel?: string;
  scoreHomeDelta: number;
  scoreGuestDelta: number;
}

interface FieldActionPlayerModalProps {
  isOpen: boolean;
  onClose: () => void;
  actionMeta: PendingFieldActionMeta | null;
  fieldPlayers: Player[];
  matchStats: Record<string, PlayerMatchStats>;
  initialPlayerId: string | null;
  onConfirm: (playerId: string) => void;
}

function getActionStatCount(
  stats: PlayerMatchStats | undefined,
  actionType: ActionType | undefined
): number {
  if (!stats || !actionType) return 0;
  switch (actionType) {
    case 'FP_GOL':
      return stats.field.gol;
    case 'FP_TIRO_FUORI':
      return stats.field.tiriFuori;
    case 'FP_7M_GOL':
      return stats.field.rigoriGol;
    case 'FP_7M_PERSO':
      return stats.field.rigoriPersi;
    case 'FP_ASSIST':
      return stats.field.assist;
    case 'FP_PASSAGGIO_PERSO':
      return stats.field.passaggiPersi;
    case 'FP_RICEZIONE_PERSA':
      return stats.field.passaggiPersiRicezione;
    default:
      return 0;
  }
}

export const FieldActionPlayerModal: React.FC<FieldActionPlayerModalProps> = ({
  isOpen,
  onClose,
  actionMeta,
  fieldPlayers,
  matchStats,
  initialPlayerId,
  onConfirm,
}) => {
  const { t } = useI18n();
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string>('');

  const sortedPlayers = useMemo(
    () => [...fieldPlayers].sort((a, b) => a.number - b.number),
    [fieldPlayers]
  );

  useEffect(() => {
    if (!isOpen) return;
    setSearch('');
    const fallbackId = sortedPlayers[0]?.id || '';
    const isValidInitial = initialPlayerId && sortedPlayers.some((p) => p.id === initialPlayerId);
    setSelectedId(isValidInitial ? initialPlayerId : fallbackId);
  }, [isOpen, initialPlayerId, sortedPlayers]);

  const filteredPlayers = useMemo(
    () =>
      filterPlayersAdvanced(sortedPlayers, {
        search,
        sortBy: 'NUMBER',
      }),
    [sortedPlayers, search]
  );

  if (!isOpen || !actionMeta) return null;

  const selectedPlayer = sortedPlayers.find((p) => p.id === selectedId) || null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedId) return;
    onConfirm(selectedId);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-2 sm:p-3"
      role="dialog"
      aria-modal="true"
      aria-labelledby="field-action-form-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="bg-[#F2F2F2] rounded-2xl w-full max-w-md max-h-[90dvh] flex flex-col border-2 border-[#00008B] shadow-2xl overflow-hidden">
        {/* Header Azione Selezionata */}
        <div className="bg-[#00008B] text-white px-3.5 py-3 flex items-center justify-between gap-2 border-b-2 border-amber-400 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <div className="w-10 h-10 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center flex-shrink-0 text-amber-300">
              {actionMeta.icon}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 flex-wrap">
                <h2
                  id="field-action-form-title"
                  className="text-sm sm:text-base font-black uppercase tracking-wide truncate"
                >
                  {actionMeta.label}
                </h2>
                {actionMeta.scoreDeltaLabel && (
                  <span className="bg-emerald-500 text-white text-[10px] font-black px-1.5 py-0.5 rounded-full whitespace-nowrap">
                    {actionMeta.scoreDeltaLabel}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-blue-100 font-semibold truncate">
                {t.scout.fieldActionFormTitle}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t.common.close}
            className="min-w-[44px] min-h-[44px] rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer transition-colors flex-shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Selezione Giocatore */}
        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0 overflow-hidden">
          <div className="p-3.5 space-y-3 overflow-y-auto flex-1 min-h-0">
            <p className="text-xs font-semibold text-neutral-700">
              {t.scout.fieldActionFormSubtitle}
            </p>

            {/* Select Rapido Form */}
            <div className="space-y-1">
              <label
                htmlFor="field-action-player-select"
                className="block text-[11px] font-black uppercase text-[#00008B]"
              >
                {t.scout.fieldActionSelectLabel}
              </label>
              <select
                id="field-action-player-select"
                value={selectedId}
                onChange={(e) => setSelectedId(e.target.value)}
                required
                className="w-full h-11 px-3 bg-white border-2 border-[#00008B]/50 rounded-xl text-sm font-bold text-neutral-900 focus:border-[#00008B] focus:outline-none"
              >
                {sortedPlayers.map((p) => {
                  const st = matchStats[p.id];
                  const actionCount = getActionStatCount(st, actionMeta.actionType);
                  return (
                    <option key={p.id} value={p.id}>
                      #{p.number} {p.name} ({actionMeta.label}: {actionCount})
                    </option>
                  );
                })}
              </select>
            </div>

            {/* Ricerca + Griglia Tocco Rapido Giocatori Convocati */}
            <div className="space-y-2">
              <div className="relative">
                <Search className="w-4 h-4 text-neutral-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={t.filters.searchPlayerPlaceholder}
                  className="w-full h-11 pl-9 pr-10 bg-white border border-neutral-300 rounded-xl text-xs font-bold text-neutral-900 focus:border-[#00008B] focus:outline-none"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch('')}
                    aria-label={t.common.close}
                    className="absolute right-0.5 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center text-neutral-400 hover:text-neutral-700 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              {filteredPlayers.length === 0 ? (
                <div className="p-3 text-center text-xs text-neutral-600 font-bold bg-white rounded-xl border border-dashed border-neutral-300 space-y-1.5">
                  <p>{t.convocati.noPlayersMatchFilter}</p>
                  <button
                    type="button"
                    onClick={() => setSearch('')}
                    className="min-h-[44px] px-3 py-1 rounded-lg bg-[#00008B] text-white text-xs font-bold cursor-pointer"
                  >
                    {t.filters.resetFiltersBtn}
                  </button>
                </div>
              ) : (
                <div
                  role="radiogroup"
                  aria-label={t.scout.fieldActionSelectLabel}
                  className="grid grid-cols-1 min-[340px]:grid-cols-2 gap-2"
                >
                  {filteredPlayers.map((p) => {
                    const isSelected = selectedId === p.id;
                    const st = matchStats[p.id];
                    const actionCount = getActionStatCount(st, actionMeta.actionType);
                    const totalActions = st ? calculatePlayerTotalActions(st) : 0;

                    return (
                      <button
                        key={p.id}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        onClick={() => setSelectedId(p.id)}
                        className={`min-h-[52px] p-2 rounded-xl border-2 text-left transition-all cursor-pointer flex items-center gap-2 min-w-0 ${
                          isSelected
                            ? 'bg-[#00008B] text-white border-amber-400 ring-2 ring-amber-300 shadow-sm'
                            : 'bg-white text-neutral-900 border-neutral-300 hover:border-blue-400'
                        }`}
                      >
                        <span
                          className={`w-9 h-9 rounded-lg font-black text-sm flex items-center justify-center flex-shrink-0 ${
                            isSelected ? 'bg-amber-400 text-neutral-950' : 'bg-blue-100 text-[#00008B]'
                          }`}
                        >
                          #{p.number}
                        </span>
                        <div className="min-w-0 flex-1">
                          <span className="block text-xs font-black truncate leading-tight">
                            {p.name}
                          </span>
                          <span
                            className={`block text-[10px] font-semibold mt-0.5 truncate ${
                              isSelected ? 'text-blue-100' : 'text-neutral-500'
                            }`}
                          >
                            {actionMeta.label}: {actionCount} • {t.common.actions}: {totalActions}
                          </span>
                        </div>
                        {isSelected && (
                          <Check className="w-4 h-4 text-amber-300 flex-shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <p className="text-[11px] text-neutral-600 font-medium bg-white/80 px-2.5 py-2 rounded-xl border border-neutral-200 flex items-center gap-1.5">
              <UserCheck className="w-3.5 h-3.5 text-[#00008B] flex-shrink-0" />
              <span className="min-w-0">{t.scout.fieldActionHint}</span>
            </p>
          </div>

          {/* Footer Sticky con Bottoni Azione */}
          <div
            className="bg-white border-t border-neutral-300 px-3.5 pt-2.5 shrink-0 sticky bottom-0 space-y-2"
            style={{ paddingBottom: 'calc(0.75rem + env(safe-area-inset-bottom, 0px))' }}
          >
            <div className="grid grid-cols-1 min-[360px]:grid-cols-[auto_1fr] gap-2 items-center">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[48px] px-4 py-2 rounded-xl border-2 border-neutral-300 bg-neutral-100 hover:bg-neutral-200 text-neutral-900 text-xs font-black cursor-pointer transition-colors"
              >
                {t.common.cancel}
              </button>

              <Button3D
                type="submit"
                variant={actionMeta.variant}
                text={
                  selectedPlayer
                    ? `${t.scout.fieldActionConfirmBtn} (#${selectedPlayer.number})`
                    : t.scout.fieldActionConfirmBtn
                }
                icon={actionMeta.icon}
                minHeight={48}
                disabled={!selectedId}
              />
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
