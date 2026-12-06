/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import {
  HandballMatch,
  Player,
  ActionType,
  ActionLogEntry,
  SanctionType,
  OfficialLetter,
  Category,
  ClubInfo,
} from '../types/scout';
import { Button3D } from './Button3D';
import { SanctionsDialog } from './SanctionsDialog';
import { ConvocatiModal } from './ConvocatiModal';
import { MatchScheduleModal } from './MatchScheduleModal';
import {
  ManualReportEditModal,
  ManualReportUpdatePayload,
} from './ManualReportEditModal';
import {
  FieldActionPlayerModal,
  PendingFieldActionMeta,
} from './FieldActionPlayerModal';
import {
  EditActionLogModal,
  EditActionLogPayload,
} from './EditActionLogModal';
import { generateScoutReportPdf } from '../utils/pdfExport';
import {
  calculateGoalkeeperStats,
  calculateFieldPlayerStats,
  calculatePlayerTotalActions,
  getMatchOfficials,
  getScoreDeltas,
  getUnassignedOpponentGoals,
  createEmptyPlayerStats,
  getPeriodsCount,
  calculatePeriodScores,
  calculateUnder14Points,
  getMatchConvocatedPlayers,
  filterPlayersAdvanced,
  getMatchesToPlay,
} from '../utils/stats';
import {
  GoalIcon,
  SaveIcon,
  MissIcon,
  PenaltyIcon,
  AssistIcon,
  TurnoverIcon,
} from './HandballIcons';
import {
  ShieldAlert,
  RotateCcw,
  Plus,
  Minus,
  Sparkles,
  ArrowRight,
  TrendingUp,
  ArrowLeftRight,
  Clock,
  Award,
  Users,
  User,
  Shield,
  Search,
  X,
  Calendar,
  Play,
  Edit,
  Edit2,
  Trash2,
} from 'lucide-react';
import { useI18n } from '../i18n';

interface ScoutLiveScreenProps {
  activeMatch: HandballMatch | null;
  matches?: HandballMatch[];
  players: Player[];
  categories: Category[];
  clubInfo?: ClubInfo;
  onRecordAction: (
    actionType: ActionType,
    playerId?: string,
    scoreHomeDelta?: number,
    scoreGuestDelta?: number,
    officialLetter?: OfficialLetter
  ) => void;
  onUndoLastAction: () => void;
  onDeleteActionLogEntry?: (entryId: string) => void;
  onUpdateActionLogEntry?: (entryId: string, payload: EditActionLogPayload) => void;
  onSetCurrentPeriod?: (period: 1 | 2 | 3) => void;
  onResetPeriodScore?: (matchId: string, period: 1 | 2 | 3) => void;
  onUpdateMatchConvocated?: (matchId: string, convocatedPlayerIds: string[]) => void;
  onUpdateMatchReport?: (matchId: string, payload: ManualReportUpdatePayload) => void;
  onSelectActiveMatch?: (matchId: string) => void;
  onCreateMatch?: (matchData: {
    homeTeam: string;
    guestTeam: string;
    categoryId: string;
    date: string;
    location: string;
    notes: string;
    isAwayMatch?: boolean;
    convocatedPlayerIds?: string[];
    setAsActive?: boolean;
  }) => { success: boolean; error?: string };
  onOpenNewMatch: () => void;
  onNavigateToRoster: () => void;
  onToggleMatchMode: () => void;
}

export const ScoutLiveScreen: React.FC<ScoutLiveScreenProps> = ({
  activeMatch,
  matches = [],
  players,
  categories,
  clubInfo,
  onRecordAction,
  onUndoLastAction,
  onDeleteActionLogEntry,
  onUpdateActionLogEntry,
  onSetCurrentPeriod,
  onResetPeriodScore,
  onUpdateMatchConvocated,
  onUpdateMatchReport,
  onSelectActiveMatch,
  onCreateMatch,
  onOpenNewMatch,
  onNavigateToRoster,
  onToggleMatchMode,
}) => {
  const { t, locale } = useI18n();
  const [activeActionTab, setActiveActionTab] = useState<'FIELD' | 'GOALKEEPER'>('FIELD');
  const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(null);
  const [selectedGoalkeeperId, setSelectedGoalkeeperId] = useState<string | null>(null);
  const [sanctionTargetPlayerId, setSanctionTargetPlayerId] = useState<string | null>(null);
  const [isSanctionsDialogOpen, setIsSanctionsDialogOpen] = useState(false);
  const [isConvocatiModalOpen, setIsConvocatiModalOpen] = useState(false);
  const [isManualReportModalOpen, setIsManualReportModalOpen] = useState(false);
  const [isScheduleModalOpen, setIsScheduleModalOpen] = useState(false);
  const [pendingFieldAction, setPendingFieldAction] = useState<PendingFieldActionMeta | null>(null);
  const [editingLogEntry, setEditingLogEntry] = useState<ActionLogEntry | null>(null);
  const [confirmDeleteLogId, setConfirmDeleteLogId] = useState<string | null>(null);
  const [athleteSearch, setAthleteSearch] = useState('');
  const [showU14Details, setShowU14Details] = useState(false);
  const [confirmResetPeriod, setConfirmResetPeriod] = useState<1 | 2 | 3 | null>(null);

  // Reset selezione atleta/portiere quando si cambia partita attiva
  useEffect(() => {
    setActiveActionTab('FIELD');
    setSelectedPlayerId(null);
    setSelectedGoalkeeperId(null);
    setSanctionTargetPlayerId(null);
    setPendingFieldAction(null);
    setEditingLogEntry(null);
    setConfirmDeleteLogId(null);
    setAthleteSearch('');
    setConfirmResetPeriod(null);
  }, [activeMatch?.id]);

  useEffect(() => {
    setConfirmResetPeriod(null);
  }, [activeMatch?.currentPeriod]);

  const todayIso = useMemo(() => new Date().toISOString().split('T')[0], []);
  const toPlayMatches = useMemo(() => getMatchesToPlay(matches, todayIso), [matches, todayIso]);
  const nextToPlayMatch = useMemo(
    () => toPlayMatches.find((m) => m.id !== activeMatch?.id) || null,
    [toPlayMatches, activeMatch?.id]
  );

  // Se non c'è nessuna partita attiva, stato vuoto guidato con accesso rapido a Calendario / Partite
  if (!activeMatch) {
    return (
      <>
        <div className="p-4 flex flex-col items-center justify-center min-h-[60dvh] text-center">
          <div className="w-16 h-16 rounded-2xl bg-white shadow-lg flex items-center justify-center text-[#00008B] mb-4 border-2 border-[#00008B]">
            <Sparkles className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-black text-black uppercase tracking-wide mb-2">
            {t.scout.noActiveMatchTitle}
          </h2>
          <p className="text-black font-semibold text-sm max-w-sm mb-6">
            {players.length === 0
              ? t.scout.noActiveMatchDescRoster
              : t.scout.noActiveMatchDescMatch}
          </p>

          <div className="flex flex-wrap items-center justify-center gap-2.5">
            {players.length === 0 ? (
              <Button3D
                variant="primary"
                text={t.scout.goToRosterBtn}
                icon={<ArrowRight className="w-5 h-5" />}
                onClick={onNavigateToRoster}
                fullWidth={false}
                className="w-auto px-8"
              />
            ) : (
              <>
                {matches.length > 0 && onSelectActiveMatch && (
                  <Button3D
                    variant="primary"
                    text={t.schedule.openScheduleBtn}
                    icon={<Calendar className="w-5 h-5" />}
                    onClick={() => setIsScheduleModalOpen(true)}
                    fullWidth={false}
                    className="w-auto px-6"
                  />
                )}
                <Button3D
                  variant={matches.length > 0 ? 'success' : 'primary'}
                  text={t.scout.createNewMatchBtn}
                  icon={<Plus className="w-5 h-5" />}
                  onClick={onOpenNewMatch}
                  fullWidth={false}
                  className="w-auto px-8"
                />
              </>
            )}
          </div>
        </div>

        {onSelectActiveMatch && (
          <MatchScheduleModal
            isOpen={isScheduleModalOpen}
            onClose={() => setIsScheduleModalOpen(false)}
            initialTab="LIST"
            matches={matches}
            activeMatchId={null}
            categories={categories}
            players={players}
            clubInfo={clubInfo}
            onSelectMatch={onSelectActiveMatch}
            onCreateMatch={onCreateMatch}
          />
        )}
      </>
    );
  }

  // Categoria della partita
  const categoryName =
    categories.find((c) => c.id === activeMatch.categoryId)?.name || t.common.category;

  // Lista atleti della categoria vs convocati effettivi per questa partita
  const categoryPlayers = players.filter((p) => p.categoryId === activeMatch.categoryId);
  const totalAvailableGoalkeepers = players.filter((p) => p.role === 'PORTIERE').length;
  const totalAvailableFieldPlayers = players.filter((p) => p.role === 'GIOCATORE').length;
  const effectivePlayers = getMatchConvocatedPlayers(players, activeMatch);
  const hasCrossCategoryConvocated = effectivePlayers.some(
    (p) => p.categoryId !== activeMatch.categoryId
  );
  const convocatedDenominator = hasCrossCategoryConvocated
    ? players.length
    : categoryPlayers.length;

  // Portieri convocati e portiere attivo (Scheda Portieri unificata)
  const goalkeepers = effectivePlayers
    .filter((p) => p.role === 'PORTIERE')
    .sort((a, b) => a.number - b.number);
  const activeGoalkeeper =
    goalkeepers.find((g) => g.id === selectedGoalkeeperId) ||
    goalkeepers[0] ||
    null;
  const activeGoalkeeperStats = activeGoalkeeper
    ? (activeMatch.stats[activeGoalkeeper.id] ??
       createEmptyPlayerStats(
         activeGoalkeeper.id,
         activeGoalkeeper.role,
         activeGoalkeeper.name,
         activeGoalkeeper.number
       ))
    : null;

  // Giocatori di movimento convocati + filtro rapido di ricerca
  const convocatedFieldPlayers = effectivePlayers.filter((p) => p.role === 'GIOCATORE');
  const fieldPlayers = filterPlayersAdvanced(convocatedFieldPlayers, {
    search: athleteSearch,
    sortBy: 'NUMBER',
  });
  const hasAthleteFilter = athleteSearch.trim().length > 0;

  // Assicura che ci sia sempre un giocatore di movimento selezionato se presente
  const activePlayer =
    convocatedFieldPlayers.find((p) => p.id === selectedPlayerId) ||
    convocatedFieldPlayers[0] ||
    null;

  // Statistiche giocatore attivo (crea statistiche vuote in lettura senza mutare lo stato durante il render)
  const activeStats = activePlayer
    ? (activeMatch.stats[activePlayer.id] ??
       createEmptyPlayerStats(activePlayer.id, activePlayer.role, activePlayer.name, activePlayer.number))
    : null;

  // Ufficiali di squadra (Dirigenti Panchina)
  const currentCategory = categories.find((c) => c.id === activeMatch.categoryId);
  const matchOfficials = getMatchOfficials(activeMatch, currentCategory);
  const ourDeltas = getScoreDeltas(activeMatch, 'OURS');
  const oppDeltas = getScoreDeltas(activeMatch, 'OPPONENT');

  // Handler per sanzioni (atleti e dirigenti panchina)
  const handleAssignSanction = (pId: string, sanctionType: SanctionType, officialLetter?: OfficialLetter) => {
    if (officialLetter) {
      const offActionType: ActionType =
        sanctionType === 'GIALLO'
          ? 'SANCTION_OFFICIAL_GIALLO'
          : sanctionType === 'DUE_MINUTI'
          ? 'SANCTION_OFFICIAL_DUE_MINUTI'
          : sanctionType === 'ROSSO'
          ? 'SANCTION_OFFICIAL_ROSSO'
          : 'SANCTION_OFFICIAL_BLU';
      onRecordAction(offActionType, undefined, 0, 0, officialLetter);
      return;
    }

    switch (sanctionType) {
      case 'GIALLO':
        onRecordAction('SANCTION_GIALLO', pId, 0, 0);
        break;
      case 'DUE_MINUTI':
        onRecordAction('SANCTION_DUE_MINUTI', pId, 0, 0);
        break;
      case 'ROSSO':
        onRecordAction('SANCTION_ROSSO', pId, 0, 0);
        break;
      case 'BLU':
        onRecordAction('SANCTION_BLU', pId, 0, 0);
        break;
    }
  };

  // Mappa sanzioni per tutti gli atleti per il dialog
  const playerSanctionsSummary: Record<string, { giallo: number; dueMinuti: number; rosso: number; blu: number }> = {};
  effectivePlayers.forEach((p) => {
    const st = activeMatch.stats[p.id];
    if (st) {
      playerSanctionsSummary[p.id] = { ...st.sanctions };
    }
  });

  const numPeriods = getPeriodsCount(categoryName, currentCategory);
  const activePeriod = (activeMatch.currentPeriod && activeMatch.currentPeriod <= numPeriods ? activeMatch.currentPeriod : 1) as 1 | 2 | 3;
  const periodScores = calculatePeriodScores(activeMatch, currentCategory, categoryName);
  const u14Breakdown = calculateUnder14Points(activeMatch, currentCategory, categoryName);

  return (
    <div className="pb-24 pt-2 px-3 max-w-2xl mx-auto space-y-3">
      {/* Barra Rapida Selezione Partita Live & Calendario */}
      {onSelectActiveMatch && (
        <div className="bg-[#F2F2F2] rounded-2xl p-2.5 border-2 border-[#00008B]/70 shadow-sm flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setIsScheduleModalOpen(true)}
            className="min-h-[44px] px-3.5 py-1.5 rounded-xl bg-[#00008B] hover:bg-blue-900 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer shadow-sm active:scale-95 transition-all"
          >
            <Calendar className="w-3.5 h-3.5 text-amber-300" />
            <span>{t.schedule.openScheduleBtn}</span>
            {toPlayMatches.length > 0 && (
              <span className="bg-amber-400 text-neutral-950 text-[10px] font-black px-1.5 py-0.2 rounded-full">
                {toPlayMatches.length}
              </span>
            )}
          </button>

          {nextToPlayMatch && (
            <button
              type="button"
              onClick={() => onSelectActiveMatch(nextToPlayMatch.id)}
              title={`${t.schedule.nextToPlayBanner}: ${nextToPlayMatch.homeTeam} vs ${nextToPlayMatch.guestTeam}`}
              className="min-h-[44px] px-2.5 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-black flex items-center gap-1.5 cursor-pointer shadow-sm active:scale-95 transition-all max-w-full min-w-0"
            >
              <Play className="w-3 h-3 fill-current flex-shrink-0 text-amber-300" />
              <span className="truncate max-w-[200px]">
                {nextToPlayMatch.homeTeam} vs {nextToPlayMatch.guestTeam}
              </span>
            </button>
          )}
        </div>
      )}

      {/* Tabellone Segnapunti & Dettagli Partita */}
      <div className="bg-[#F2F2F2] rounded-2xl p-3 border-2 border-neutral-300 shadow-md">
        <div className="flex items-start justify-between gap-2 text-xs text-neutral-600 font-bold border-b border-neutral-300 pb-1.5 mb-2">
          <div className="flex items-center gap-1.5 flex-wrap min-w-0 flex-1">
            <span className="bg-[#00008B] text-white px-2 py-0.5 rounded text-[10px] font-black">{categoryName}</span>
            {activeMatch.isAwayMatch ? (
              <span className="bg-amber-500 text-neutral-950 px-2 py-0.5 rounded text-[10px] font-black uppercase">
                ✈️ TRASFERTA
              </span>
            ) : (
              <span className="bg-emerald-700 text-white px-2 py-0.5 rounded text-[10px] font-black uppercase">
                🏠 IN CASA
              </span>
            )}
            <button
              type="button"
              onClick={onToggleMatchMode}
              className="min-h-[44px] min-w-[44px] px-2.5 py-1 rounded text-[10px] font-black bg-amber-400 hover:bg-amber-300 text-neutral-950 border border-amber-500 shadow-sm transition-all flex items-center gap-1 cursor-pointer"
              title={t.scout.switchHomeGuestBtn}
            >
              <ArrowLeftRight className="w-3 h-3 text-neutral-950" />
              <span>{t.scout.switchHomeGuestBtn}</span>
            </button>
            {onUpdateMatchConvocated && (
              <button
                type="button"
                onClick={() => setIsConvocatiModalOpen(true)}
                className="min-h-[44px] min-w-[44px] px-2.5 py-1 rounded text-[10px] font-black bg-white hover:bg-blue-50 text-[#00008B] border border-[#00008B]/40 shadow-sm transition-all flex items-center gap-1 cursor-pointer"
                title={t.convocati.modalTitle}
              >
                <Users className="w-3 h-3" />
                <span>
                  {t.convocati.manageBtn} ({effectivePlayers.length}/{convocatedDenominator})
                </span>
              </button>
            )}
            {onUpdateMatchReport && (
              <button
                type="button"
                onClick={() => setIsManualReportModalOpen(true)}
                className="min-h-[44px] min-w-[44px] px-2.5 py-1 rounded text-[10px] font-black bg-white hover:bg-blue-50 text-[#00008B] border border-[#00008B]/40 shadow-sm transition-all flex items-center gap-1 cursor-pointer"
                title={t.manualReport.modalTitle}
              >
                <Edit className="w-3 h-3" />
                <span>{t.manualReport.quickEditBtn}</span>
              </button>
            )}
            {activeMatch.manualScoreOverride && (
              <span className="bg-amber-400 text-neutral-950 px-2 py-0.5 rounded text-[9px] font-black uppercase">
                {t.manualReport.manualOverrideBadge}
              </span>
            )}
            {u14Breakdown.isUnder14 && (
              <span className="bg-blue-100 text-[#00008B] border border-[#00008B]/30 px-2 py-0.5 rounded text-[9px] font-black uppercase">
                {t.scout.u14PerPeriodResetBadge}
              </span>
            )}
          </div>
          <span className="text-[11px] font-bold text-neutral-500 whitespace-nowrap shrink-0 pt-0.5">{activeMatch.date}</span>
        </div>

        {/* Squadre e Punteggio */}
        {(() => {
          const isAway = activeMatch.isAwayMatch ?? false;
          const unassignedOpp = getUnassignedOpponentGoals(activeMatch);
          const displayMainHome = u14Breakdown.isUnder14
            ? periodScores[activePeriod].home
            : activeMatch.scoreHome;
          const displayMainGuest = u14Breakdown.isUnder14
            ? periodScores[activePeriod].guest
            : activeMatch.scoreGuest;

          return (
            <>
              <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-center py-1">
                <div className="min-w-0 text-left">
                  <span className="text-[10px] uppercase font-black tracking-wider text-[#00008B] flex items-center gap-1">
                    <span>{t.common.home}</span>
                    {!isAway && <span className="bg-amber-400 text-neutral-950 px-1 rounded text-[9px] font-black">{t.pdfReport.ourTeamMarker}</span>}
                  </span>
                  <span className="text-base sm:text-lg font-black text-neutral-900 truncate block">
                    {activeMatch.homeTeam}
                  </span>
                </div>

                <div className="flex flex-col items-center justify-center bg-[#00008B] text-white py-1.5 px-3 rounded-xl shadow-inner border border-blue-900 whitespace-nowrap shrink-0">
                  <span className="text-2xl sm:text-3xl font-black tracking-tight leading-none whitespace-nowrap">
                    {displayMainHome} - {displayMainGuest}
                  </span>
                  <span className="text-[9px] font-bold text-amber-300 uppercase tracking-widest mt-0.5 text-center">
                    {u14Breakdown.isUnder14 ? `${activePeriod}°T • ${t.common.live}` : t.common.live}
                  </span>
                </div>

                <div className="min-w-0 text-right">
                  <span className="text-[10px] uppercase font-black tracking-wider text-neutral-600 flex items-center justify-end gap-1">
                    {isAway && <span className="bg-amber-400 text-neutral-950 px-1 rounded text-[9px] font-black">{t.pdfReport.ourTeamMarker}</span>}
                    <span>{t.common.guest}</span>
                  </span>
                  <span className="text-base sm:text-lg font-black text-neutral-900 truncate block">
                    {activeMatch.guestTeam}
                  </span>
                </div>
              </div>

              {/* Under 14: Slot Tempi indipendenti (0-0 ciascuno) + Slot Somma Totale Gol */}
              {u14Breakdown.isUnder14 && (
                <div className="mt-2 pt-2 border-t border-neutral-300 space-y-2">
                  <div className="grid grid-cols-3 gap-1.5">
                    {([1, 2, 3] as const).map((p) => {
                      const isActiveP = activePeriod === p;
                      return (
                        <button
                          key={p}
                          type="button"
                          onClick={() => onSetCurrentPeriod && onSetCurrentPeriod(p)}
                          className={`min-h-[44px] p-2 rounded-xl border-2 text-center transition-all cursor-pointer flex flex-col items-center justify-center ${
                            isActiveP
                              ? 'bg-[#00008B] text-white border-amber-400 shadow-sm'
                              : 'bg-white text-neutral-800 border-neutral-300 hover:border-blue-400'
                          }`}
                        >
                          <span className={`text-[10px] font-black uppercase ${isActiveP ? 'text-amber-300' : 'text-neutral-500'}`}>
                            {p}° Tempo
                          </span>
                          <span className="text-base font-black leading-tight mt-0.5 whitespace-nowrap">
                            {periodScores[p].home} - {periodScores[p].guest}
                          </span>
                          <span className={`text-[9px] font-bold mt-0.5 whitespace-nowrap ${isActiveP ? 'text-blue-100' : 'text-neutral-500'}`}>
                            {u14Breakdown.periodPoints[p].home} - {u14Breakdown.periodPoints[p].guest} pt
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Slot Somma Totale Gol (1°T + 2°T + 3°T) */}
                  <div className="bg-white rounded-xl px-3 py-2 border-2 border-[#00008B] shadow-sm flex items-center justify-between gap-2">
                    <span className="text-[10px] font-black uppercase text-[#00008B] tracking-wide min-w-0 flex-1">
                      {t.scout.totalGoalsSumSlotLabel}
                    </span>
                    <div className="bg-emerald-700 text-white font-black text-xl px-3.5 py-1 rounded-xl shadow-inner border border-emerald-900 whitespace-nowrap shrink-0">
                      {u14Breakdown.totalGoals.home} - {u14Breakdown.totalGoals.guest}
                    </div>
                  </div>
                </div>
              )}

              {/* Gol rapido per avversari */}
              <div className="mt-2.5 pt-2 border-t border-neutral-300 flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-neutral-700">{t.scout.opponentGoalLabel}:</span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const deltas = getScoreDeltas(activeMatch, 'OPPONENT');
                      onRecordAction('OPPONENT_GOAL_UNDO', undefined, -deltas.home, -deltas.guest);
                    }}
                    disabled={unassignedOpp <= 0}
                    className="min-h-[44px] min-w-[44px] px-3 rounded-lg bg-neutral-300 hover:bg-neutral-400 disabled:opacity-40 text-neutral-900 font-bold text-xs flex items-center justify-center gap-1 cursor-pointer transition-colors"
                  >
                    <Minus className="w-3.5 h-3.5" /> -1
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const deltas = getScoreDeltas(activeMatch, 'OPPONENT');
                      onRecordAction('OPPONENT_GOAL', undefined, deltas.home, deltas.guest);
                    }}
                    className="min-h-[44px] min-w-[44px] px-3 rounded-lg bg-red-600 hover:bg-red-700 text-white font-bold text-xs flex items-center justify-center gap-1 cursor-pointer transition-colors shadow-sm"
                  >
                    <Plus className="w-3.5 h-3.5" /> +1 {t.scout.opponentGoalBtn}
                  </button>
                </div>
              </div>

              {/* Controlli Tempo di Gioco (senza duplicare i pulsanti tempo U14) */}
              <div className="mt-2 pt-2 border-t border-neutral-300 space-y-2">
                {u14Breakdown.isUnder14 ? (
                  ((activePeriod < 3 && onSetCurrentPeriod) ||
                    (onResetPeriodScore &&
                      (periodScores[activePeriod].home > 0 || periodScores[activePeriod].guest > 0))) && (
                    <div className="flex flex-wrap items-center justify-end gap-1.5">
                      {activePeriod < 3 && onSetCurrentPeriod && (
                        <button
                          type="button"
                          onClick={() => onSetCurrentPeriod((activePeriod + 1) as 2 | 3)}
                          className="min-h-[44px] min-w-[44px] px-3 py-1 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-black flex items-center justify-center gap-1 cursor-pointer shadow-sm"
                        >
                          <ArrowRight className="w-3 h-3" />
                          <span>{t.scout.nextPeriodZeroBtn}</span>
                        </button>
                      )}

                      {onResetPeriodScore &&
                        (periodScores[activePeriod].home > 0 || periodScores[activePeriod].guest > 0) && (
                          <button
                            type="button"
                            onClick={() => setConfirmResetPeriod(activePeriod)}
                            className="min-h-[44px] min-w-[44px] px-3 py-1 rounded-lg bg-red-100 hover:bg-red-200 text-red-900 border border-red-300 text-[11px] font-black flex items-center justify-center gap-1 cursor-pointer"
                            title={t.scout.resetCurrentPeriodBtn}
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>{t.scout.resetCurrentPeriodBtn}</span>
                          </button>
                        )}
                    </div>
                  )
                ) : (
                  <div className="flex items-center justify-between gap-1.5 flex-wrap">
                    <div className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-[#00008B]" />
                      <span className="text-xs font-bold text-neutral-800">{t.scout.currentPeriodLabel}:</span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {([1, 2] as const).slice(0, numPeriods).map((p) => {
                        const isActiveP = activePeriod === p;
                        return (
                          <button
                            key={p}
                            type="button"
                            onClick={() => onSetCurrentPeriod && onSetCurrentPeriod(p)}
                            className={`
                              min-h-[44px] min-w-[44px] px-2.5 py-1 rounded-lg text-xs font-black transition-all cursor-pointer flex items-center justify-center gap-1
                              ${
                                isActiveP
                                  ? 'bg-[#00008B] text-white shadow-sm ring-2 ring-blue-400'
                                  : 'bg-white hover:bg-neutral-200 text-neutral-800 border border-neutral-300'
                              }
                            `}
                          >
                            <span>{p}°T</span>
                            <span className="text-[10px] opacity-80">({periodScores[p].home}-{periodScores[p].guest})</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Conferma inline azzeramento tempo attivo a 0-0 */}
                {confirmResetPeriod !== null && onResetPeriodScore && (
                  <div className="p-2 rounded-xl bg-red-50 border border-red-300 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-red-900">
                      {confirmResetPeriod}°T: {t.scout.resetPeriodConfirmMsg}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setConfirmResetPeriod(null)}
                        className="min-h-[44px] px-3 py-1 rounded-lg bg-white border border-neutral-300 text-neutral-800 font-bold cursor-pointer"
                      >
                        {t.common.cancel}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onResetPeriodScore(activeMatch.id, confirmResetPeriod);
                          setConfirmResetPeriod(null);
                        }}
                        className="min-h-[44px] px-3 py-1 rounded-lg bg-red-600 hover:bg-red-700 text-white font-black cursor-pointer"
                      >
                        {t.common.confirm} (0-0)
                      </button>
                    </div>
                  </div>
                )}

                {/* Box Punti Under 14 (FIGH) se applicabile */}
                {u14Breakdown.isUnder14 && (
                  <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 text-xs font-bold space-y-1.5 shadow-sm">
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setShowU14Details(!showU14Details)}
                        className="min-h-[44px] min-w-0 flex-1 flex items-center flex-wrap gap-1 text-[#00008B] hover:text-blue-900 font-black uppercase text-[11px] cursor-pointer transition-colors text-left"
                        title={t.scout.u14DetailsToggleTitle}
                      >
                        <Award className="w-4 h-4 text-amber-600 flex-shrink-0" />
                        <span>{t.scout.under14PointsTitle}:</span>
                        <span className="text-[10px] text-amber-800 underline ml-1">
                          {showU14Details ? t.common.close : t.common.details}
                        </span>
                      </button>
                      <span className="text-sm font-black bg-[#00008B] text-white px-2.5 py-0.5 rounded-lg shadow-sm whitespace-nowrap shrink-0">
                        {u14Breakdown.totalMatchPoints.home} - {u14Breakdown.totalMatchPoints.guest}
                      </span>
                    </div>

                    <div className="text-[10px] text-neutral-700 flex justify-between font-semibold pt-1 border-t border-amber-200/80">
                      <span>{t.scout.periodPointsLabel}: {u14Breakdown.totalPeriodPoints.home} - {u14Breakdown.totalPeriodPoints.guest}</span>
                      <span>{t.scout.extraGoalPointsLabel}: {u14Breakdown.extraPoints.home} - {u14Breakdown.extraPoints.guest}</span>
                    </div>

                    {showU14Details && (
                      <div className="mt-1.5 pt-1.5 border-t border-amber-300/80 text-[10px] space-y-1 animate-fade-in">
                        <div className="grid grid-cols-4 gap-1 text-center font-bold text-neutral-800 bg-amber-200/50 p-1 rounded-lg">
                          <span className="text-left">Tempo</span>
                          <span>Gol (H-G)</span>
                          <span>Punti Casa</span>
                          <span>Punti Osp.</span>
                        </div>
                        <div className="grid grid-cols-4 gap-1 text-center text-neutral-700 font-medium px-1">
                          <span className="text-left font-bold">1° Tempo</span>
                          <span>{periodScores[1].home} - {periodScores[1].guest}</span>
                          <span className="font-bold text-[#00008B]">{u14Breakdown.periodPoints[1].home}</span>
                          <span className="font-bold text-[#00008B]">{u14Breakdown.periodPoints[1].guest}</span>
                        </div>
                        <div className="grid grid-cols-4 gap-1 text-center text-neutral-700 font-medium px-1">
                          <span className="text-left font-bold">2° Tempo</span>
                          <span>{periodScores[2].home} - {periodScores[2].guest}</span>
                          <span className="font-bold text-[#00008B]">{u14Breakdown.periodPoints[2].home}</span>
                          <span className="font-bold text-[#00008B]">{u14Breakdown.periodPoints[2].guest}</span>
                        </div>
                        <div className="grid grid-cols-4 gap-1 text-center text-neutral-700 font-medium px-1">
                          <span className="text-left font-bold">3° Tempo</span>
                          <span>{periodScores[3].home} - {periodScores[3].guest}</span>
                          <span className="font-bold text-[#00008B]">{u14Breakdown.periodPoints[3].home}</span>
                          <span className="font-bold text-[#00008B]">{u14Breakdown.periodPoints[3].guest}</span>
                        </div>
                        <div className="grid grid-cols-4 gap-1 text-center text-neutral-900 font-bold bg-amber-200/40 p-1 rounded-lg border-t border-amber-300">
                          <span className="text-left">Somma Gol (Extra)</span>
                          <span>{u14Breakdown.totalGoals.home} - {u14Breakdown.totalGoals.guest}</span>
                          <span className="text-[#00008B]">{u14Breakdown.extraPoints.home}</span>
                          <span className="text-[#00008B]">{u14Breakdown.extraPoints.guest}</span>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </>
          );
        })()}
      </div>

      {/* 🔀 INTERFACCIA TABULATA AZIONI DI GIOCO: AZIONI DI CAMPO vs SCHEDA PORTIERE */}
      <div
        className={`bg-[#F2F2F2] rounded-2xl p-3 border-2 shadow-md space-y-3 transition-colors ${
          activeActionTab === 'GOALKEEPER' ? 'border-emerald-700' : 'border-[#00008B]'
        }`}
      >
        {/* Barra Tab Selezione Reparto */}
        <div
          role="tablist"
          aria-label={t.common.actions}
          className="grid grid-cols-2 gap-1.5 bg-neutral-200/90 p-1 rounded-xl border border-neutral-300"
        >
          <button
            type="button"
            role="tab"
            id="scout-tab-field"
            aria-selected={activeActionTab === 'FIELD'}
            aria-controls="scout-tabpanel-field"
            onClick={() => setActiveActionTab('FIELD')}
            className={`min-h-[48px] px-2.5 py-1.5 rounded-lg text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer transition-all min-w-0 ${
              activeActionTab === 'FIELD'
                ? 'bg-[#00008B] text-white shadow-sm ring-1 ring-amber-400'
                : 'text-neutral-700 hover:bg-white/70 hover:text-neutral-950'
            }`}
          >
            <User className="w-4 h-4 flex-shrink-0" />
            <span className="whitespace-normal break-words leading-tight text-center">
              {t.scout.actionTabField}
            </span>
            <span
              className={`text-[10px] font-black px-1.5 py-0.2 rounded-full whitespace-nowrap shrink-0 ${
                activeActionTab === 'FIELD'
                  ? 'bg-amber-400 text-neutral-950'
                  : 'bg-neutral-300 text-neutral-800'
              }`}
            >
              {convocatedFieldPlayers.length}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            id="scout-tab-goalkeeper"
            aria-selected={activeActionTab === 'GOALKEEPER'}
            aria-controls="scout-tabpanel-goalkeeper"
            onClick={() => setActiveActionTab('GOALKEEPER')}
            className={`min-h-[48px] px-2.5 py-1.5 rounded-lg text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer transition-all min-w-0 ${
              activeActionTab === 'GOALKEEPER'
                ? 'bg-emerald-700 text-white shadow-sm ring-1 ring-amber-400'
                : 'text-neutral-700 hover:bg-white/70 hover:text-neutral-950'
            }`}
          >
            <Shield className="w-4 h-4 flex-shrink-0" />
            <span className="whitespace-normal break-words leading-tight text-center">
              {t.scout.actionTabGoalkeeper}
            </span>
            <span
              className={`text-[10px] font-black px-1.5 py-0.2 rounded-full whitespace-nowrap shrink-0 ${
                activeActionTab === 'GOALKEEPER'
                  ? 'bg-amber-400 text-neutral-950'
                  : 'bg-neutral-300 text-neutral-800'
              }`}
            >
              {goalkeepers.length}
            </span>
          </button>
        </div>

        {/* 🧤 SCHEDA PORTIERE DEDICATA (isolata dalle azioni di campo) */}
        {activeActionTab === 'GOALKEEPER' && (
          <div
            role="tabpanel"
            id="scout-tabpanel-goalkeeper"
            aria-labelledby="scout-tab-goalkeeper"
            className="space-y-3"
          >
            {goalkeepers.length === 0 ? (
              <div className="p-3 text-center text-xs text-neutral-600 font-bold bg-white rounded-xl border border-dashed border-emerald-300 space-y-2">
                <p>{t.scout.noGoalkeepersConvocated}</p>
                <div className="flex justify-center">
                  {totalAvailableGoalkeepers > 0 && onUpdateMatchConvocated ? (
                    <button
                      type="button"
                      onClick={() => setIsConvocatiModalOpen(true)}
                      className="min-h-[44px] px-3.5 py-1 rounded-lg bg-emerald-700 text-white text-xs font-black cursor-pointer"
                    >
                      {t.convocati.manageBtn}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={onNavigateToRoster}
                      className="min-h-[44px] px-3.5 py-1 rounded-lg bg-white border border-emerald-700 text-emerald-900 text-xs font-black cursor-pointer"
                    >
                      {t.scout.addPlayersLink}
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <>
                {/* Selettore Portieri Convocati */}
                <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-thin">
                  {goalkeepers.map((gk) => {
                    const isSelected = activeGoalkeeper?.id === gk.id;
                    const st = activeMatch.stats[gk.id];
                    const totActions = st ? calculatePlayerTotalActions(st) : 0;

                    return (
                      <button
                        key={gk.id}
                        type="button"
                        onClick={() => setSelectedGoalkeeperId(gk.id)}
                        className={`
                          flex-shrink-0 min-w-[76px] px-2.5 py-1.5 rounded-xl border-2 text-center transition-all cursor-pointer flex flex-col items-center justify-center min-h-[48px]
                          ${
                            isSelected
                              ? 'bg-emerald-700 text-white border-amber-400 ring-2 ring-amber-300 shadow-md'
                              : 'bg-white text-neutral-900 border-neutral-300 hover:border-emerald-500'
                          }
                        `}
                      >
                        <div className="flex items-center gap-1">
                          <span className="font-black text-sm">#{gk.number}</span>
                          <span className="text-[10px] opacity-85 font-bold">{t.common.goalkeeperShort}</span>
                        </div>
                        <span className="text-[11px] font-bold truncate max-w-[72px] leading-tight">
                          {gk.name}
                        </span>
                        <span
                          className={`text-[9px] font-bold mt-0.5 px-1.5 rounded-full ${
                            isSelected ? 'bg-amber-400 text-neutral-950 font-black' : 'bg-neutral-200 text-neutral-700'
                          }`}
                        >
                          {t.common.actions}: {totActions}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Riepilogo Statistiche Live Portiere Selezionato */}
                {activeGoalkeeper && activeGoalkeeperStats && (
                  <div className="bg-emerald-50/90 rounded-xl p-2.5 border border-emerald-300 flex items-center gap-2.5 min-w-0">
                    <div className="w-11 h-11 rounded-xl bg-emerald-700 text-white flex items-center justify-center font-black text-lg flex-shrink-0 shadow">
                      #{activeGoalkeeper.number}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-black text-neutral-900 text-sm sm:text-base truncate">
                          {activeGoalkeeper.name}
                        </span>
                        <span className="text-[10px] px-2 py-0.5 rounded font-black bg-emerald-200 text-emerald-950 flex-shrink-0">
                          {t.common.goalkeeper}
                        </span>
                      </div>
                      <div className="text-xs text-neutral-700 font-semibold flex items-center gap-x-3 gap-y-0.5 mt-0.5 flex-wrap">
                        <span>
                          {t.scout.saves}:{' '}
                          <strong className="text-emerald-700">
                            {calculateGoalkeeperStats(activeGoalkeeperStats.goalkeeper).parateTotali}
                          </strong>
                        </span>
                        <span>
                          {t.scout.concededAction}:{' '}
                          <strong className="text-red-700">
                            {calculateGoalkeeperStats(activeGoalkeeperStats.goalkeeper).golSubitiTotali}
                          </strong>
                        </span>
                        <span>
                          %:{' '}
                          <strong>
                            {calculateGoalkeeperStats(activeGoalkeeperStats.goalkeeper).percentualeParateTotale}%
                          </strong>
                        </span>
                        <span>
                          {t.scout.goals}:{' '}
                          <strong className="text-[#00008B]">
                            {calculateGoalkeeperStats(activeGoalkeeperStats.goalkeeper).gol}
                          </strong>
                        </span>
                        <span>
                          {t.scout.assist}:{' '}
                          <strong>
                            {calculateGoalkeeperStats(activeGoalkeeperStats.goalkeeper).assist}
                          </strong>
                        </span>
                        <span>
                          {t.scout.totalActions}:{' '}
                          <strong className="text-emerald-900">
                            {calculatePlayerTotalActions(activeGoalkeeperStats)}
                          </strong>
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {/* Pulsanti Azione Portiere One-Touch (2+2+2: Azione / 7m / Fase Offensiva) */}
                {activeGoalkeeper && activeGoalkeeperStats && (
                  <div className="space-y-2.5">
                    <div className="grid grid-cols-2 gap-2.5">
                      <Button3D
                        variant="success"
                        text={t.scout.saveAction}
                        subtext={t.scout.saveActionSub}
                        icon={<SaveIcon className="w-4 h-4" />}
                        minHeight={56}
                        badge={activeGoalkeeperStats.goalkeeper.parate}
                        onClick={() => onRecordAction('GK_PARATA', activeGoalkeeper.id, 0, 0)}
                      />

                      <Button3D
                        variant="destructive"
                        text={t.scout.concededAction}
                        subtext={t.scout.concededActionSub}
                        icon={<GoalIcon className="w-4 h-4" />}
                        minHeight={56}
                        badge={activeGoalkeeperStats.goalkeeper.golSubiti}
                        onClick={() =>
                          onRecordAction('GK_GOL_SUBITO', activeGoalkeeper.id, oppDeltas.home, oppDeltas.guest)
                        }
                      />

                      <Button3D
                        variant="success"
                        text={t.scout.save7mAction}
                        subtext={t.scout.save7mActionSub}
                        icon={<PenaltyIcon className="w-4 h-4" />}
                        minHeight={54}
                        badge={activeGoalkeeperStats.goalkeeper.rigoriParati}
                        onClick={() => onRecordAction('GK_7M_PARATO', activeGoalkeeper.id, 0, 0)}
                      />

                      <Button3D
                        variant="destructive"
                        text={t.scout.conceded7mAction}
                        subtext={t.scout.conceded7mActionSub}
                        icon={<PenaltyIcon className="w-4 h-4" />}
                        minHeight={54}
                        badge={activeGoalkeeperStats.goalkeeper.rigoriSubiti}
                        onClick={() =>
                          onRecordAction('GK_7M_SUBITO', activeGoalkeeper.id, oppDeltas.home, oppDeltas.guest)
                        }
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <Button3D
                        variant="success"
                        text={t.scout.gkGoalAction}
                        subtext={t.scout.gkGoalActionSub}
                        icon={<GoalIcon className="w-4 h-4" />}
                        minHeight={52}
                        badge={activeGoalkeeperStats.goalkeeper.gol || 0}
                        onClick={() =>
                          onRecordAction('GK_GOL', activeGoalkeeper.id, ourDeltas.home, ourDeltas.guest)
                        }
                      />

                      <Button3D
                        variant="primary"
                        text={t.scout.gkAssistAction}
                        subtext={t.scout.gkAssistActionSub}
                        icon={<AssistIcon className="w-4 h-4" />}
                        minHeight={52}
                        badge={activeGoalkeeperStats.goalkeeper.assist || 0}
                        onClick={() => onRecordAction('GK_ASSIST', activeGoalkeeper.id, 0, 0)}
                      />
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* 🤾 SCHEDA GIOCATORI DI MOVIMENTO (AZIONI DI CAMPO) */}
        {activeActionTab === 'FIELD' && (
          <div
            role="tabpanel"
            id="scout-tabpanel-field"
            aria-labelledby="scout-tab-field"
            className="space-y-3"
          >
            {/* Barra Filtro Rapido Giocatori di Movimento Convocati */}
            {convocatedFieldPlayers.length > 0 && (
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-neutral-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={athleteSearch}
                  onChange={(e) => setAthleteSearch(e.target.value)}
                  placeholder={t.filters.searchPlayerPlaceholder}
                  className="w-full h-11 pl-8 pr-9 bg-white border border-neutral-300 rounded-lg text-xs font-bold text-neutral-900 focus:border-[#00008B] focus:outline-none"
                />
                {athleteSearch && (
                  <button
                    type="button"
                    onClick={() => setAthleteSearch('')}
                    aria-label={t.common.close}
                    className="absolute right-0.5 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center text-neutral-400 hover:text-neutral-700 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )}

            {convocatedFieldPlayers.length === 0 ? (
              <div className="p-3 text-center text-xs text-neutral-600 font-bold bg-white rounded-xl border border-dashed border-neutral-300 space-y-2">
                <p>{t.scout.noFieldPlayersConvocated}</p>
                <div className="flex justify-center">
                  {totalAvailableFieldPlayers > 0 && onUpdateMatchConvocated ? (
                    <button
                      type="button"
                      onClick={() => setIsConvocatiModalOpen(true)}
                      className="min-h-[44px] px-3.5 py-1 rounded-lg bg-[#00008B] text-white text-xs font-black cursor-pointer"
                    >
                      {t.convocati.manageBtn}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={onNavigateToRoster}
                      className="min-h-[44px] px-3.5 py-1 rounded-lg bg-white border border-[#00008B] text-[#00008B] text-xs font-black cursor-pointer"
                    >
                      {t.scout.addPlayersLink}
                    </button>
                  )}
                </div>
              </div>
            ) : fieldPlayers.length === 0 ? (
              <div className="p-3 text-center text-xs text-neutral-600 font-bold bg-white rounded-xl border border-dashed border-neutral-300 space-y-1.5">
                <p>{t.convocati.noPlayersMatchFilter}</p>
                {hasAthleteFilter && (
                  <button
                    type="button"
                    onClick={() => setAthleteSearch('')}
                    className="min-h-[44px] px-3 py-1 rounded-lg bg-[#00008B] text-white text-[11px] font-bold cursor-pointer"
                  >
                    {t.filters.resetFiltersBtn}
                  </button>
                )}
              </div>
            ) : (
              <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-thin">
                {fieldPlayers.map((fp) => {
                  const isSelected = activePlayer?.id === fp.id;
                  const st = activeMatch.stats[fp.id];
                  const totActions = st ? calculatePlayerTotalActions(st) : 0;

                  return (
                    <button
                      key={fp.id}
                      type="button"
                      onClick={() => setSelectedPlayerId(fp.id)}
                      className={`
                        flex-shrink-0 min-w-[70px] px-2 py-1.5 rounded-xl border-2 text-center transition-all cursor-pointer flex flex-col items-center justify-center min-h-[48px]
                        ${
                          isSelected
                            ? 'bg-[#00008B] text-white border-amber-400 ring-2 ring-amber-300 shadow-md'
                            : 'bg-white text-neutral-900 border-neutral-300 hover:border-blue-400'
                        }
                      `}
                    >
                      <div className="flex items-center gap-1">
                        <span className="font-black text-sm">#{fp.number}</span>
                        <span className="text-[10px] opacity-80 font-bold">{t.common.fieldPlayerShort}</span>
                      </div>
                      <span className="text-[11px] font-bold truncate max-w-[65px] leading-tight">
                        {fp.name}
                      </span>
                      <span
                        className={`text-[9px] font-bold mt-0.5 px-1 rounded-full ${
                          isSelected ? 'bg-amber-400 text-neutral-950 font-black' : 'bg-neutral-200 text-neutral-700'
                        }`}
                      >
                        {t.common.actions}: {totActions}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Riepilogo Statistiche Live Giocatore di Movimento Selezionato */}
            {activePlayer && activeStats && (
              <div className="bg-blue-50/90 rounded-xl p-2.5 border border-blue-300 flex items-center gap-2.5 min-w-0">
                <div className="w-11 h-11 rounded-xl bg-[#00008B] text-white flex items-center justify-center font-black text-lg flex-shrink-0 shadow">
                  #{activePlayer.number}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-black text-neutral-900 text-sm sm:text-base truncate">
                      {activePlayer.name}
                    </span>
                    <span className="text-[10px] px-2 py-0.5 rounded font-black bg-blue-200 text-blue-900 flex-shrink-0">
                      {t.common.fieldPlayer}
                    </span>
                  </div>
                  <div className="text-xs text-neutral-700 font-semibold flex items-center gap-x-3 gap-y-0.5 mt-0.5 flex-wrap">
                    <span>
                      {t.scout.goals}:{' '}
                      <strong className="text-emerald-700">
                        {calculateFieldPlayerStats(activeStats.field).golTotali}
                      </strong>
                    </span>
                    <span>
                      %:{' '}
                      <strong>
                        {calculateFieldPlayerStats(activeStats.field).percentualeRealizzazione}%
                      </strong>
                    </span>
                    <span>
                      {t.scout.assist}:{' '}
                      <strong>{calculateFieldPlayerStats(activeStats.field).assist}</strong>
                    </span>
                    <span>
                      {t.scout.totalActions}:{' '}
                      <strong className="text-[#00008B]">
                        {calculatePlayerTotalActions(activeStats)}
                      </strong>
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Pulsanti Azioni in Campo (con apertura Form Selezione Giocatore) */}
            {activePlayer && activeStats && (
              <div className="space-y-2.5">
                <div className="grid grid-cols-2 gap-2.5">
                  <Button3D
                    variant="success"
                    text={t.scout.goalAction}
                    subtext={t.scout.goalActionSub}
                    icon={<GoalIcon className="w-4 h-4" />}
                    minHeight={56}
                    badge={activeStats.field.gol}
                    onClick={() =>
                      setPendingFieldAction({
                        actionType: 'FP_GOL',
                        label: t.scout.goalAction,
                        subtext: t.scout.goalActionSub,
                        variant: 'success',
                        icon: <GoalIcon className="w-5 h-5" />,
                        scoreDeltaLabel: '+1',
                        scoreHomeDelta: ourDeltas.home,
                        scoreGuestDelta: ourDeltas.guest,
                      })
                    }
                  />

                  <Button3D
                    variant="secondary"
                    text={t.scout.missedAction}
                    subtext={t.scout.missedActionSub}
                    icon={<MissIcon className="w-4 h-4" />}
                    minHeight={56}
                    badge={activeStats.field.tiriFuori}
                    onClick={() =>
                      setPendingFieldAction({
                        actionType: 'FP_TIRO_FUORI',
                        label: t.scout.missedAction,
                        subtext: t.scout.missedActionSub,
                        variant: 'secondary',
                        icon: <MissIcon className="w-5 h-5" />,
                        scoreHomeDelta: 0,
                        scoreGuestDelta: 0,
                      })
                    }
                  />

                  <Button3D
                    variant="success"
                    text={t.scout.goal7mAction}
                    subtext={t.scout.goal7mActionSub}
                    icon={<PenaltyIcon className="w-4 h-4" />}
                    minHeight={54}
                    badge={activeStats.field.rigoriGol}
                    onClick={() =>
                      setPendingFieldAction({
                        actionType: 'FP_7M_GOL',
                        label: t.scout.goal7mAction,
                        subtext: t.scout.goal7mActionSub,
                        variant: 'success',
                        icon: <PenaltyIcon className="w-5 h-5" />,
                        scoreDeltaLabel: '+1',
                        scoreHomeDelta: ourDeltas.home,
                        scoreGuestDelta: ourDeltas.guest,
                      })
                    }
                  />

                  <Button3D
                    variant="secondary"
                    text={t.scout.missed7mAction}
                    subtext={t.scout.missed7mActionSub}
                    icon={<PenaltyIcon className="w-4 h-4" />}
                    minHeight={54}
                    badge={activeStats.field.rigoriPersi}
                    onClick={() =>
                      setPendingFieldAction({
                        actionType: 'FP_7M_PERSO',
                        label: t.scout.missed7mAction,
                        subtext: t.scout.missed7mActionSub,
                        variant: 'secondary',
                        icon: <PenaltyIcon className="w-5 h-5" />,
                        scoreHomeDelta: 0,
                        scoreGuestDelta: 0,
                      })
                    }
                  />
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <Button3D
                    variant="primary"
                    text={t.scout.assistAction}
                    subtext={t.scout.assistActionSub}
                    icon={<AssistIcon className="w-4 h-4 hidden sm:block" />}
                    minHeight={52}
                    badge={activeStats.field.assist}
                    onClick={() =>
                      setPendingFieldAction({
                        actionType: 'FP_ASSIST',
                        label: t.scout.assistAction,
                        subtext: t.scout.assistActionSub,
                        variant: 'primary',
                        icon: <AssistIcon className="w-5 h-5" />,
                        scoreHomeDelta: 0,
                        scoreGuestDelta: 0,
                      })
                    }
                  />

                  <Button3D
                    variant="destructive"
                    text={t.scout.lostPassAction}
                    subtext={t.scout.lostPassActionSub}
                    icon={<TurnoverIcon className="w-4 h-4 hidden sm:block" />}
                    minHeight={52}
                    badge={activeStats.field.passaggiPersi}
                    onClick={() =>
                      setPendingFieldAction({
                        actionType: 'FP_PASSAGGIO_PERSO',
                        label: t.scout.lostPassAction,
                        subtext: t.scout.lostPassActionSub,
                        variant: 'destructive',
                        icon: <TurnoverIcon className="w-5 h-5" />,
                        scoreHomeDelta: 0,
                        scoreGuestDelta: 0,
                      })
                    }
                  />

                  <Button3D
                    variant="destructive"
                    text={t.scout.lostCatchAction}
                    subtext={t.scout.lostCatchActionSub}
                    icon={<TurnoverIcon className="w-4 h-4 hidden sm:block" />}
                    minHeight={52}
                    badge={activeStats.field.passaggiPersiRicezione}
                    onClick={() =>
                      setPendingFieldAction({
                        actionType: 'FP_RICEZIONE_PERSA',
                        label: t.scout.lostCatchAction,
                        subtext: t.scout.lostCatchActionSub,
                        variant: 'destructive',
                        icon: <TurnoverIcon className="w-5 h-5" />,
                        scoreHomeDelta: 0,
                        scoreGuestDelta: 0,
                      })
                    }
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {/* Barra Unica Condivisa: Ultima Azione + Sanzioni + Annulla */}
        <div className="pt-2.5 border-t border-neutral-300 space-y-2">
          <div className="bg-white/80 rounded-xl px-2.5 py-1.5 border border-neutral-300 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5 sm:gap-2 min-w-0">
            <span className="text-[10px] font-black uppercase text-neutral-500 whitespace-nowrap shrink-0">
              {t.scout.lastActionRecorded}:
            </span>
            {activeMatch.actionLog && activeMatch.actionLog.length > 0 ? (
              <span className="text-xs font-bold text-neutral-900 truncate min-w-0">
                {activeMatch.actionLog[activeMatch.actionLog.length - 1].label}
              </span>
            ) : (
              <span className="text-xs italic text-neutral-500 truncate min-w-0">
                {t.scout.noActionRecordedYet}
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <Button3D
              variant="cardYellow"
              text={t.scout.sanctionsBtnText}
              subtext={t.scout.sanctionsBtnSub}
              icon={<ShieldAlert className="w-4 h-4 text-black" />}
              minHeight={48}
              onClick={() => {
                const targetId =
                  activeActionTab === 'GOALKEEPER'
                    ? activeGoalkeeper?.id || activePlayer?.id || null
                    : activePlayer?.id || activeGoalkeeper?.id || null;
                setSanctionTargetPlayerId(targetId);
                setIsSanctionsDialogOpen(true);
              }}
            />

            <Button3D
              variant="destructive"
              text={t.scout.undoBtnText}
              subtext={t.scout.undoBtnSub}
              icon={<RotateCcw className="w-4 h-4" />}
              minHeight={48}
              onClick={onUndoLastAction}
              disabled={!activeMatch.actionLog || activeMatch.actionLog.length === 0}
            />
          </div>
        </div>
      </div>

      {/* Registro Eventi Recenti */}
      {activeMatch.actionLog && activeMatch.actionLog.length > 0 && (
        <div className="bg-[#F2F2F2] rounded-2xl p-3 border-2 border-neutral-300 shadow-sm">
          <div className="flex items-center justify-between mb-2 pb-1 border-b border-neutral-300">
            <span className="text-xs font-black uppercase text-neutral-800 flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5 text-[#00008B]" />
              {t.scout.recentActionsLogTitle} ({activeMatch.actionLog.length})
            </span>
          </div>

          <div className="space-y-1.5 max-h-60 overflow-y-auto">
            {activeMatch.actionLog
              .slice(-6)
              .reverse()
              .map((log) => {
                const isConfirmingDelete = confirmDeleteLogId === log.id;
                return (
                  <div
                    key={log.id}
                    className={`rounded-lg border transition-colors ${
                      isConfirmingDelete
                        ? 'bg-red-50 border-red-300 p-2 space-y-2'
                        : 'flex items-center justify-between gap-2 text-xs py-1 pl-2.5 pr-1 bg-white border-neutral-200 min-w-0'
                    }`}
                  >
                    {isConfirmingDelete ? (
                      <>
                        <div className="min-w-0">
                          <span className="block text-xs font-black text-red-900 truncate">
                            {log.label}
                          </span>
                          <span className="block text-[11px] font-bold text-red-800">
                            {t.scout.deleteActionConfirmMsg}
                          </span>
                        </div>
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteLogId(null)}
                            className="min-h-[44px] px-3 py-1 rounded-lg bg-white border border-neutral-300 text-neutral-800 text-xs font-bold cursor-pointer hover:bg-neutral-100"
                          >
                            {t.common.cancel}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteActionLogEntry?.(log.id);
                              setConfirmDeleteLogId(null);
                            }}
                            className="min-h-[44px] px-3 py-1 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-black cursor-pointer"
                          >
                            {t.common.delete}
                          </button>
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="min-w-0 flex-1">
                          <span className="font-bold text-neutral-800 truncate block">
                            {log.label}
                          </span>
                          <span className="text-[10px] text-neutral-500 font-semibold flex items-center gap-1.5">
                            <span>{log.period || 1}°T</span>
                            <span>•</span>
                            <span>
                              {new Date(log.timestamp).toLocaleTimeString(
                                locale === 'it' ? 'it-IT' : 'en-US',
                                {
                                  minute: '2-digit',
                                  second: '2-digit',
                                }
                              )}
                            </span>
                          </span>
                        </div>

                        <div className="flex items-center gap-1 flex-shrink-0">
                          {onUpdateActionLogEntry && (
                            <button
                              type="button"
                              onClick={() => {
                                setConfirmDeleteLogId(null);
                                setEditingLogEntry(log);
                              }}
                              title={t.scout.editActionBtnTitle}
                              aria-label={`${t.scout.editActionBtnTitle}: ${log.label}`}
                              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg bg-neutral-100 hover:bg-blue-50 text-[#00008B] border border-neutral-200 cursor-pointer transition-colors"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                          )}
                          {onDeleteActionLogEntry && (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteLogId(log.id)}
                              title={t.scout.deleteActionBtnTitle}
                              aria-label={`${t.scout.deleteActionBtnTitle}: ${log.label}`}
                              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 cursor-pointer transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {/* Finestra Dialog per Assegnazione Cartellini */}
      <SanctionsDialog
        isOpen={isSanctionsDialogOpen}
        onClose={() => setIsSanctionsDialogOpen(false)}
        players={effectivePlayers}
        selectedPlayerId={
          sanctionTargetPlayerId ||
          (activeActionTab === 'GOALKEEPER' ? activeGoalkeeper?.id : activePlayer?.id) ||
          activePlayer?.id ||
          activeGoalkeeper?.id ||
          null
        }
        onAssignSanction={handleAssignSanction}
        playerSanctionsSummary={playerSanctionsSummary}
        officials={matchOfficials}
        clubInfo={clubInfo}
      />

      {/* Modale Gestione Convocati Live */}
      {onUpdateMatchConvocated && (
        <ConvocatiModal
          isOpen={isConvocatiModalOpen}
          onClose={() => setIsConvocatiModalOpen(false)}
          match={activeMatch}
          players={players}
          categories={categories}
          categoryName={categoryName}
          clubInfo={clubInfo}
          onSave={onUpdateMatchConvocated}
        />
      )}

      {/* Modale Selezione Rapida Partita da Giocare & Calendario */}
      {onSelectActiveMatch && (
        <MatchScheduleModal
          isOpen={isScheduleModalOpen}
          onClose={() => setIsScheduleModalOpen(false)}
          initialTab="LIST"
          matches={matches}
          activeMatchId={activeMatch.id}
          categories={categories}
          players={players}
          clubInfo={clubInfo}
          onSelectMatch={onSelectActiveMatch}
          onCreateMatch={onCreateMatch}
        />
      )}

      {/* Modale Modifica & Aggiornamento Manuale Risultato e Referto */}
      {onUpdateMatchReport && (
        <ManualReportEditModal
          isOpen={isManualReportModalOpen}
          onClose={() => setIsManualReportModalOpen(false)}
          match={activeMatch}
          categories={categories}
          players={players}
          clubInfo={clubInfo}
          initialTab="SCORE"
          onSave={onUpdateMatchReport}
          onSaveAndDownloadPdf={(mId, payload) => {
            onUpdateMatchReport(mId, payload);
            const updatedCat = categories.find((c) => c.id === payload.categoryId) || null;
            const updatedForPdf: HandballMatch = {
              ...activeMatch,
              homeTeam: payload.homeTeam,
              guestTeam: payload.guestTeam,
              categoryId: payload.categoryId,
              date: payload.date,
              location: payload.location,
              notes: payload.notes,
              isAwayMatch: payload.isAwayMatch,
              stats: payload.stats,
              officials: payload.officials,
              manualScoreOverride: payload.manualScoreOverride,
              manualPeriodScores: payload.manualPeriodScores,
              scoreHome: payload.manualScoreOverride ? payload.manualScoreOverride.home : activeMatch.scoreHome,
              scoreGuest: payload.manualScoreOverride ? payload.manualScoreOverride.guest : activeMatch.scoreGuest,
            };
            generateScoutReportPdf(
              updatedForPdf,
              updatedCat?.name || categoryName,
              locale,
              clubInfo,
              updatedCat
            );
          }}
        />
      )}
      {/* Form Selezione Giocatore per Azioni in Campo */}
      <FieldActionPlayerModal
        isOpen={pendingFieldAction !== null}
        onClose={() => setPendingFieldAction(null)}
        actionMeta={pendingFieldAction}
        fieldPlayers={convocatedFieldPlayers}
        matchStats={activeMatch.stats}
        initialPlayerId={activePlayer?.id || null}
        onConfirm={(playerId) => {
          if (!pendingFieldAction) return;
          setSelectedPlayerId(playerId);
          onRecordAction(
            pendingFieldAction.actionType,
            playerId,
            pendingFieldAction.scoreHomeDelta,
            pendingFieldAction.scoreGuestDelta
          );
        }}
      />

      {/* Modale Modifica Singola Azione Registrata */}
      {onUpdateActionLogEntry && (
        <EditActionLogModal
          isOpen={editingLogEntry !== null}
          onClose={() => setEditingLogEntry(null)}
          entry={editingLogEntry}
          match={activeMatch}
          players={effectivePlayers}
          officials={matchOfficials}
          numPeriods={numPeriods}
          onSave={onUpdateActionLogEntry}
        />
      )}
    </div>
  );
};
