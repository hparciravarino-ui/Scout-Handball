/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import {
  ActionLogEntry,
  ActionType,
  HandballMatch,
  OfficialLetter,
  OfficialSanctionStats,
  Player,
} from '../types/scout';
import { getEligibleTargets } from '../utils/actionRules';
import { getOpponentTeamName } from '../utils/stats';
import { Button3D } from './Button3D';
import { X, Edit2, Clock, Check, AlertTriangle } from 'lucide-react';
import { useI18n } from '../i18n';

export interface EditActionLogPayload {
  actionType: ActionType;
  playerId?: string;
  officialLetter?: OfficialLetter;
  period: 1 | 2 | 3;
}

interface EditActionLogModalProps {
  isOpen: boolean;
  onClose: () => void;
  entry: ActionLogEntry | null;
  match: HandballMatch;
  players: Player[];
  officials: Record<OfficialLetter, OfficialSanctionStats>;
  numPeriods: 2 | 3;
  onSave: (entryId: string, payload: EditActionLogPayload) => void;
}

function normalizeInitialActionType(entry: ActionLogEntry): ActionType {
  if (entry.officialLetter) {
    if (entry.actionType === 'SANCTION_GIALLO') return 'SANCTION_OFFICIAL_GIALLO';
    if (entry.actionType === 'SANCTION_DUE_MINUTI') return 'SANCTION_OFFICIAL_DUE_MINUTI';
    if (entry.actionType === 'SANCTION_ROSSO') return 'SANCTION_OFFICIAL_ROSSO';
    if (entry.actionType === 'SANCTION_BLU') return 'SANCTION_OFFICIAL_BLU';
  }
  return entry.actionType;
}

export const EditActionLogModal: React.FC<EditActionLogModalProps> = ({
  isOpen,
  onClose,
  entry,
  match,
  players,
  officials,
  numPeriods,
  onSave,
}) => {
  const { t, locale } = useI18n();

  const [actionType, setActionType] = useState<ActionType>('FP_GOL');
  const [playerId, setPlayerId] = useState<string>('');
  const [officialLetter, setOfficialLetter] = useState<OfficialLetter>('A');
  const [period, setPeriod] = useState<1 | 2 | 3>(1);
  const [formError, setFormError] = useState<string | null>(null);

  const sortedPlayers = useMemo(
    () => [...players].sort((a, b) => a.number - b.number),
    [players]
  );

  const fieldPlayers = useMemo(
    () => sortedPlayers.filter((p) => p.role === 'GIOCATORE'),
    [sortedPlayers]
  );

  const goalkeepers = useMemo(
    () => sortedPlayers.filter((p) => p.role === 'PORTIERE'),
    [sortedPlayers]
  );

  useEffect(() => {
    if (!isOpen || !entry) return;
    const normalizedType = normalizeInitialActionType(entry);
    setActionType(normalizedType);
    setPlayerId(entry.playerId || '');
    setOfficialLetter(entry.officialLetter || 'A');
    const initialPeriod = entry.period && entry.period >= 1 && entry.period <= numPeriods ? entry.period : 1;
    setPeriod(initialPeriod as 1 | 2 | 3);
    setFormError(null);
  }, [isOpen, entry, numPeriods]);

  const eligibility = useMemo(() => getEligibleTargets(actionType), [actionType]);

  const eligiblePlayers = useMemo(() => {
    if (eligibility.roles.length === 0) return [];
    return sortedPlayers.filter((p) => eligibility.roles.includes(p.role));
  }, [sortedPlayers, eligibility.roles]);

  const isOfficialAction = eligibility.allowsOfficials && eligibility.roles.length === 0;
  const isPlayerAction = eligibility.roles.length > 0;

  // Assicura un destinatario compatibile quando cambia il tipo di azione
  useEffect(() => {
    if (!isOpen) return;
    if (isPlayerAction) {
      if (!eligiblePlayers.some((p) => p.id === playerId)) {
        setPlayerId(eligiblePlayers[0]?.id || '');
      }
    }
  }, [isOpen, isPlayerAction, eligiblePlayers, playerId]);

  if (!isOpen || !entry) return null;

  const opponentTeamName = getOpponentTeamName(match) || t.common.guest;
  const periodLabels: Record<1 | 2 | 3, string> = {
    1: t.scout.period1,
    2: t.scout.period2,
    3: t.scout.period3,
  };

  const handleActionTypeChange = (nextType: ActionType) => {
    setActionType(nextType);
    setFormError(null);
    const nextRule = getEligibleTargets(nextType);
    if (nextRule.roles.length > 0) {
      const candidates = sortedPlayers.filter((p) => nextRule.roles.includes(p.role));
      if (!candidates.some((p) => p.id === playerId)) {
        setPlayerId(candidates[0]?.id || '');
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (isPlayerAction && !playerId) {
      setFormError(t.backup.targetNotAllowedWarning);
      return;
    }

    onSave(entry.id, {
      actionType,
      playerId: isPlayerAction ? playerId : undefined,
      officialLetter: isOfficialAction ? officialLetter : undefined,
      period,
    });
    onClose();
  };

  const hasFieldOptions = fieldPlayers.length > 0 || entry.actionType.startsWith('FP_');
  const hasGkOptions = goalkeepers.length > 0 || entry.actionType.startsWith('GK_');

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-2 sm:p-3"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-action-log-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-[#F2F2F2] rounded-2xl w-full max-w-md max-h-[92dvh] flex flex-col border-2 border-[#00008B] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="bg-[#00008B] text-white px-4 py-3 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <div className="w-9 h-9 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center flex-shrink-0 text-amber-300">
              <Edit2 className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1">
              <h2
                id="edit-action-log-title"
                className="text-sm sm:text-base font-black uppercase tracking-wide truncate"
              >
                {t.scout.editActionModalTitle}
              </h2>
              <p className="text-[11px] text-blue-100 font-semibold truncate">
                {new Date(entry.timestamp).toLocaleTimeString(locale === 'it' ? 'it-IT' : 'en-US', {
                  minute: '2-digit',
                  second: '2-digit',
                })}{' '}
                • {entry.label}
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

        {/* Fascia Tricolore */}
        <div className="h-1.5 w-full flex shrink-0">
          <div className="w-1/3 h-full bg-[#008C45]" />
          <div className="w-1/3 h-full bg-[#F4F5F0]" />
          <div className="w-1/3 h-full bg-[#CD212A]" />
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0 overflow-hidden">
          <div className="p-4 space-y-3.5 overflow-y-auto flex-1 min-h-0">
            {formError && (
              <div className="p-2.5 rounded-xl bg-red-100 border border-red-300 text-red-900 text-xs font-bold flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-red-600 flex-shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            {/* Tipo di Azione */}
            <div>
              <label
                htmlFor="edit-action-type-select"
                className="block text-xs font-black uppercase text-neutral-800 mb-1"
              >
                {t.scout.editActionTypeLabel}
              </label>
              <select
                id="edit-action-type-select"
                value={actionType}
                onChange={(e) => handleActionTypeChange(e.target.value as ActionType)}
                className="w-full h-11 px-3 bg-white border-2 border-neutral-300 rounded-xl font-bold text-neutral-900 text-sm focus:border-[#00008B] focus:outline-none"
              >
                {hasFieldOptions && (
                  <optgroup label={t.scout.actionTabField}>
                    <option value="FP_GOL">{t.scout.goalAction} (+1)</option>
                    <option value="FP_TIRO_FUORI">{t.scout.missedAction}</option>
                    <option value="FP_7M_GOL">{t.scout.goal7mAction} (+1)</option>
                    <option value="FP_7M_PERSO">{t.scout.missed7mAction}</option>
                    <option value="FP_ASSIST">{t.scout.assistAction}</option>
                    <option value="FP_PASSAGGIO_PERSO">{t.scout.lostPassAction}</option>
                    <option value="FP_RICEZIONE_PERSA">{t.scout.lostCatchAction}</option>
                  </optgroup>
                )}

                {hasGkOptions && (
                  <optgroup label={t.scout.actionTabGoalkeeper}>
                    <option value="GK_PARATA">{t.scout.saveAction}</option>
                    <option value="GK_GOL_SUBITO">{t.scout.concededAction} (+1)</option>
                    <option value="GK_7M_PARATO">{t.scout.save7mAction}</option>
                    <option value="GK_7M_SUBITO">{t.scout.conceded7mAction} (+1)</option>
                    <option value="GK_GOL">{t.scout.gkGoalAction}</option>
                    <option value="GK_ASSIST">{t.scout.gkAssistAction}</option>
                  </optgroup>
                )}

                {sortedPlayers.length > 0 && (
                  <optgroup label={`${t.sanctions.targetTabAthlete} - ${t.scout.sanctionsDataTitle}`}>
                    <option value="SANCTION_GIALLO">{t.sanctions.yellowCardText}</option>
                    <option value="SANCTION_DUE_MINUTI">{t.sanctions.twoMinText}</option>
                    <option value="SANCTION_ROSSO">{t.sanctions.redCardText}</option>
                    <option value="SANCTION_BLU">{t.sanctions.blueCardText}</option>
                  </optgroup>
                )}

                <optgroup label={`${t.scout.benchOfficialsGroup} - ${t.scout.sanctionsDataTitle}`}>
                  <option value="SANCTION_OFFICIAL_GIALLO">{t.sanctions.yellowCardText}</option>
                  <option value="SANCTION_OFFICIAL_DUE_MINUTI">{t.sanctions.twoMinText}</option>
                  <option value="SANCTION_OFFICIAL_ROSSO">{t.sanctions.redCardText}</option>
                  <option value="SANCTION_OFFICIAL_BLU">{t.sanctions.blueCardText}</option>
                </optgroup>

                <optgroup label={t.scout.opponentTeamActionGroup}>
                  <option value="OPPONENT_GOAL">+1 {opponentTeamName}</option>
                  {entry.actionType === 'OPPONENT_GOAL_UNDO' && (
                    <option value="OPPONENT_GOAL_UNDO">{t.scout.opponentGoalUndoAction}</option>
                  )}
                </optgroup>
              </select>
            </div>

            {/* Destinatario (Giocatore / Dirigente / Squadra Avversaria) */}
            <div>
              <label
                htmlFor="edit-action-recipient-select"
                className="block text-xs font-black uppercase text-neutral-800 mb-1"
              >
                {t.scout.editActionRecipientLabel}
              </label>

              {isPlayerAction ? (
                eligiblePlayers.length > 0 ? (
                  <select
                    id="edit-action-recipient-select"
                    value={playerId}
                    onChange={(e) => setPlayerId(e.target.value)}
                    required
                    className="w-full h-11 px-3 bg-white border-2 border-neutral-300 rounded-xl font-bold text-neutral-900 text-sm focus:border-[#00008B] focus:outline-none"
                  >
                    {eligiblePlayers.map((p) => (
                      <option key={p.id} value={p.id}>
                        #{p.number} {p.name} ({p.role === 'PORTIERE' ? t.common.goalkeeper : t.common.fieldPlayer})
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-xs font-bold">
                    {t.sanctions.noRosterOptions}
                  </div>
                )
              ) : isOfficialAction ? (
                <select
                  id="edit-action-recipient-select"
                  value={officialLetter}
                  onChange={(e) => setOfficialLetter(e.target.value as OfficialLetter)}
                  className="w-full h-11 px-3 bg-white border-2 border-neutral-300 rounded-xl font-bold text-neutral-900 text-sm focus:border-[#00008B] focus:outline-none"
                >
                  {(['A', 'B', 'C', 'D'] as OfficialLetter[]).map((letter) => {
                    const name = officials[letter]?.name;
                    return (
                      <option key={letter} value={letter}>
                        {t.sanctions.officialRole} {letter}{name ? ` - ${name}` : ''}
                      </option>
                    );
                  })}
                </select>
              ) : (
                <div className="h-11 px-3 rounded-xl bg-neutral-100 border border-neutral-300 flex items-center text-sm font-black text-neutral-800">
                  {opponentTeamName}
                </div>
              )}
            </div>

            {/* Tempo di Gioco */}
            <div>
              <span className="flex items-center gap-1.5 text-xs font-black uppercase text-neutral-800 mb-1.5">
                <Clock className="w-3.5 h-3.5 text-[#00008B]" />
                <span>{t.scout.editActionPeriodLabel}</span>
              </span>
              <div className={`grid gap-2 ${numPeriods === 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>
                {([1, 2, 3] as const).slice(0, numPeriods).map((p) => {
                  const isActive = period === p;
                  return (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setPeriod(p)}
                      aria-pressed={isActive}
                      className={`min-h-[44px] px-2.5 py-2 rounded-xl border-2 text-xs font-black transition-all cursor-pointer flex items-center justify-center gap-1 ${
                        isActive
                          ? 'bg-[#00008B] text-white border-amber-400 ring-2 ring-amber-300 shadow-sm'
                          : 'bg-white text-neutral-800 border-neutral-300 hover:border-[#00008B]/60'
                      }`}
                    >
                      <span>{periodLabels[p]}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Footer Sticky */}
          <div
            className="bg-white border-t border-neutral-300 px-3.5 pt-2.5 shrink-0 sticky bottom-0"
            style={{ paddingBottom: 'calc(0.75rem + env(safe-area-inset-bottom, 0px))' }}
          >
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[48px] px-4 py-2 rounded-xl border-2 border-neutral-300 bg-neutral-100 hover:bg-neutral-200 text-neutral-900 text-xs font-black cursor-pointer transition-colors"
              >
                {t.common.cancel}
              </button>

              <Button3D
                type="submit"
                variant="primary"
                text={t.scout.editActionSaveBtn}
                icon={<Check className="w-4 h-4" />}
                minHeight={48}
                disabled={isPlayerAction && !playerId}
              />
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
