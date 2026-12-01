/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  HandballMatch,
  Player,
  Category,
  PlayerMatchStats,
  ClubInfo,
  OfficialLetter,
  OfficialSanctionStats,
} from '../types/scout';
import { Button3D } from './Button3D';
import { ConvocatiChecklistPanel, ConvocatiModal } from './ConvocatiModal';
import { MatchScheduleModal } from './MatchScheduleModal';
import {
  ManualReportEditModal,
  ManualReportEditTab,
  ManualReportUpdatePayload,
} from './ManualReportEditModal';
import {
  calculateGoalkeeperStats,
  calculateFieldPlayerStats,
  calculateTeamTotals,
  calculateScoreFromMatch,
  getMatchOfficials,
  calculatePeriodScores,
  calculateUnder14Points,
  getPeriodsCount,
  filterMatchesAdvanced,
  getMatchPlayStatus,
} from '../utils/stats';
import { generateScoutReportPdf } from '../utils/pdfExport';
import {
  Plus,
  Calendar,
  MapPin,
  PlayCircle,
  FileText,
  Trash2,
  Edit,
  X,
  AlertTriangle,
  Download,
  CheckCircle,
  Eye,
  FileDown,
  ArrowLeftRight,
  Clock,
  Award,
  Search,
  SlidersHorizontal,
  RotateCcw,
  Users,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { useI18n } from '../i18n';

interface ArchiveScreenProps {
  matches: HandballMatch[];
  activeMatchId: string | null;
  categories: Category[];
  players: Player[];
  clubInfo?: ClubInfo;
  onCreateMatch: (matchData: {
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
  onSetActiveMatch: (matchId: string) => void;
  onDeleteMatch: (matchId: string) => void;
  onUpdateMatchStats: (
    matchId: string,
    updatedStats: Record<string, PlayerMatchStats>,
    updatedOfficials?: Record<OfficialLetter, OfficialSanctionStats>
  ) => void;
  onUpdateMatchReport?: (matchId: string, payload: ManualReportUpdatePayload) => void;
  onToggleMatchMode?: (matchId: string) => void;
  onUpdateMatchConvocated?: (matchId: string, convocatedPlayerIds: string[]) => void;
}

export const ArchiveScreen: React.FC<ArchiveScreenProps> = ({
  matches,
  activeMatchId,
  categories,
  players,
  clubInfo,
  onCreateMatch,
  onSetActiveMatch,
  onDeleteMatch,
  onUpdateMatchStats,
  onUpdateMatchReport,
  onToggleMatchMode,
  onUpdateMatchConvocated,
}) => {
  const { t, locale } = useI18n();

  const [selectedMatchId, setSelectedMatchId] = useState<string | null>(
    activeMatchId || (matches[0]?.id ?? null)
  );
  const [isNewMatchModalOpen, setIsNewMatchModalOpen] = useState(false);
  const [isScheduleModalOpen, setIsScheduleModalOpen] = useState(false);
  const [isManualEditModalOpen, setIsManualEditModalOpen] = useState(false);
  const [manualEditInitialTab, setManualEditInitialTab] = useState<ManualReportEditTab>('SCORE');
  const [deleteConfirmMatchId, setDeleteConfirmMatchId] = useState<string | null>(null);

  // Form nuova partita (Casa / Trasferta)
  const [matchMode, setMatchMode] = useState<'CASA' | 'TRASFERTA'>('CASA');
  const [newHomeTeam, setNewHomeTeam] = useState(clubInfo?.name || t.archive.defaultLocalTeam);
  const [newGuestTeam, setNewGuestTeam] = useState('');
  const [newCategoryId, setNewCategoryId] = useState(categories[0]?.id || '');
  const [newDate, setNewDate] = useState(new Date().toISOString().split('T')[0]);
  const [newLocation, setNewLocation] = useState(clubInfo?.gymnasium || '');
  const [newNotes, setNewNotes] = useState('');
  const [selectedConvocatedIds, setSelectedConvocatedIds] = useState<string[]>([]);
  const [formError, setFormError] = useState<string | null>(null);

  // Stato filtro avanzato di ricerca archivio partite
  const [matchSearch, setMatchSearch] = useState('');
  const [matchCategoryFilter, setMatchCategoryFilter] = useState<string>('ALL');
  const [matchVenueFilter, setMatchVenueFilter] = useState<'ALL' | 'HOME' | 'AWAY'>('ALL');
  const [matchPeriodsFilter, setMatchPeriodsFilter] = useState<'ALL' | '2' | '3'>('ALL');
  const [matchDateFrom, setMatchDateFrom] = useState('');
  const [matchDateTo, setMatchDateTo] = useState('');
  const [matchSortBy, setMatchSortBy] = useState<'DATE_DESC' | 'DATE_ASC' | 'SCORE_DESC'>('DATE_DESC');
  const [isAdvancedFiltersOpen, setIsAdvancedFiltersOpen] = useState(false);

  // Ricerca atleti nelle tabelle statistiche
  const [athleteBreakdownSearch, setAthleteBreakdownSearch] = useState('');

  // Modale gestione convocati partita esistente
  const [isConvocatiModalOpen, setIsConvocatiModalOpen] = useState(false);

  // Stato per la generazione e anteprima PDF
  const [pdfSuccessMessage, setPdfSuccessMessage] = useState<string | null>(null);
  const [pdfErrorMessage, setPdfErrorMessage] = useState<string | null>(null);
  const [isPdfPreviewModalOpen, setIsPdfPreviewModalOpen] = useState(false);
  const [statsTab, setStatsTab] = useState<'giocatori' | 'portieri' | 'dirigenti'>('giocatori');

  const filteredMatches = React.useMemo(() => {
    return filterMatchesAdvanced(matches, categories, {
      search: matchSearch,
      categoryId: matchCategoryFilter,
      venueMode: matchVenueFilter,
      periodsMode: matchPeriodsFilter,
      dateFrom: matchDateFrom,
      dateTo: matchDateTo,
      sortBy: matchSortBy,
    });
  }, [
    matches,
    categories,
    matchSearch,
    matchCategoryFilter,
    matchVenueFilter,
    matchPeriodsFilter,
    matchDateFrom,
    matchDateTo,
    matchSortBy,
  ]);

  const activeAdvancedFilterCount =
    (matchCategoryFilter !== 'ALL' ? 1 : 0) +
    (matchVenueFilter !== 'ALL' ? 1 : 0) +
    (matchPeriodsFilter !== 'ALL' ? 1 : 0) +
    (matchDateFrom ? 1 : 0) +
    (matchDateTo ? 1 : 0) +
    (matchSortBy !== 'DATE_DESC' ? 1 : 0);

  const hasAnyMatchFilter = matchSearch.trim().length > 0 || activeAdvancedFilterCount > 0;

  const resetMatchFilters = () => {
    setMatchSearch('');
    setMatchCategoryFilter('ALL');
    setMatchVenueFilter('ALL');
    setMatchPeriodsFilter('ALL');
    setMatchDateFrom('');
    setMatchDateTo('');
    setMatchSortBy('DATE_DESC');
  };

  const currentMatch =
    filteredMatches.find((m) => m.id === selectedMatchId) || filteredMatches[0] || null;

  const allPlayersForNewMatch = React.useMemo(() => {
    return [...players].sort((a, b) => {
      const aMatchCat = a.categoryId === newCategoryId ? 0 : 1;
      const bMatchCat = b.categoryId === newCategoryId ? 0 : 1;
      if (aMatchCat !== bMatchCat) return aMatchCat - bMatchCat;
      return a.number - b.number;
    });
  }, [players, newCategoryId]);

  // Funzione di esportazione e download del referto PDF
  const handleDownloadPdf = (match: HandballMatch) => {
    try {
      const cat = categories.find((c) => c.id === match.categoryId) || null;
      const catName = cat?.name || t.common.category;
      generateScoutReportPdf(match, catName, locale, clubInfo, cat);
      setPdfSuccessMessage(`${t.archive.pdfDownloadSuccessToast} (${match.homeTeam} vs ${match.guestTeam})`);
      setTimeout(() => setPdfSuccessMessage(null), 4500);
    } catch (err: unknown) {
      console.error('Errore durante la generazione del PDF:', err);
      setPdfErrorMessage(t.backup.pdfExportError);
      setTimeout(() => setPdfErrorMessage(null), 4500);
    }
  };

  const handleOpenNewMatch = () => {
    const defaultCatId = categories[0]?.id || '';
    setMatchMode('CASA');
    setNewHomeTeam(clubInfo?.name || t.archive.defaultLocalTeam);
    setNewGuestTeam('');
    setNewCategoryId(defaultCatId);
    setNewDate(new Date().toISOString().split('T')[0]);
    setNewLocation(clubInfo?.gymnasium || '');
    setNewNotes('');
    setSelectedConvocatedIds(
      players.filter((p) => p.categoryId === defaultCatId).map((p) => p.id)
    );
    setFormError(null);
    setIsNewMatchModalOpen(true);
  };

  const handleNewMatchCategoryChange = (catId: string) => {
    setNewCategoryId(catId);
    setSelectedConvocatedIds(players.filter((p) => p.categoryId === catId).map((p) => p.id));
    setFormError(null);
  };

  const submitNewMatch = (setAsActive: boolean) => {
    setFormError(null);

    if (!newHomeTeam.trim()) {
      setFormError(t.archive.errorHomeRequired);
      return;
    }
    if (!newGuestTeam.trim()) {
      setFormError(t.archive.errorGuestRequired);
      return;
    }
    if (!newCategoryId) {
      setFormError(t.archive.errorCategoryRequired);
      return;
    }

    if (players.length === 0) {
      setFormError(t.archive.errorNoAthletesInCategory);
      return;
    }

    if (selectedConvocatedIds.length === 0) {
      setFormError(t.convocati.errorMinOnePlayer);
      return;
    }

    const res = onCreateMatch({
      homeTeam: newHomeTeam.trim(),
      guestTeam: newGuestTeam.trim(),
      categoryId: newCategoryId,
      date: newDate,
      location: newLocation.trim(),
      notes: newNotes.trim(),
      isAwayMatch: matchMode === 'TRASFERTA',
      convocatedPlayerIds: selectedConvocatedIds,
      setAsActive,
    });

    if (!res.success) {
      setFormError(res.error || t.common.error);
      return;
    }

    setIsNewMatchModalOpen(false);
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submitNewMatch(true);
  };

  const handleOpenManualEdit = (tab: ManualReportEditTab = 'SCORE') => {
    if (!currentMatch) return;
    setManualEditInitialTab(tab);
    setIsManualEditModalOpen(true);
  };

  const handleSaveManualReport = (matchId: string, payload: ManualReportUpdatePayload) => {
    if (onUpdateMatchReport) {
      onUpdateMatchReport(matchId, payload);
    } else {
      onUpdateMatchStats(matchId, payload.stats, payload.officials);
    }
  };

  const handleSaveAndDownloadManualReportPdf = (
    matchId: string,
    payload: ManualReportUpdatePayload
  ) => {
    handleSaveManualReport(matchId, payload);
    const target = matches.find((m) => m.id === matchId);
    if (!target) return;

    const updatedMatch: HandballMatch = {
      ...target,
      homeTeam: payload.homeTeam || target.homeTeam,
      guestTeam: payload.guestTeam || target.guestTeam,
      categoryId: payload.categoryId || target.categoryId,
      date: payload.date || target.date,
      location: payload.location,
      notes: payload.notes,
      isAwayMatch: payload.isAwayMatch,
      stats: payload.stats,
      officials: payload.officials,
      manualScoreOverride: payload.manualScoreOverride,
      manualPeriodScores: payload.manualPeriodScores,
      updatedAt: Date.now(),
    };
    const recalculated = calculateScoreFromMatch(updatedMatch);
    updatedMatch.scoreHome = recalculated.home;
    updatedMatch.scoreGuest = recalculated.guest;
    handleDownloadPdf(updatedMatch);
  };

  return (
    <div className="pb-24 pt-2 px-3 max-w-2xl mx-auto space-y-4">
      {/* Intestazione e Azione Nuova Partita / Calendario */}
      <div className="bg-[#F2F2F2] rounded-2xl p-3 border-2 border-neutral-300 shadow-md flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-black uppercase text-neutral-900">
            {t.archive.title}
          </h2>
          <p className="text-xs text-neutral-600 font-medium">
            {matches.length} {t.archive.totalMatchesStored}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap w-full sm:w-auto">
          <div className="flex-1 sm:flex-none sm:w-32 min-w-0">
            <Button3D
              variant="secondary"
              text={t.schedule.calendarBtn}
              icon={<Calendar className="w-4 h-4" />}
              minHeight={46}
              onClick={() => setIsScheduleModalOpen(true)}
            />
          </div>
          <div className="flex-1 sm:flex-none sm:w-36 min-w-0">
            <Button3D
              variant="primary"
              text={t.archive.newMatchBtn}
              icon={<Plus className="w-4 h-4" />}
              minHeight={46}
              onClick={handleOpenNewMatch}
            />
          </div>
        </div>
      </div>

      {/* Banner Notifica Successo Generazione PDF */}
      {pdfSuccessMessage && (
        <div className="p-3 rounded-xl border border-emerald-300 bg-emerald-50 text-emerald-900 text-xs font-bold flex items-center justify-between shadow-sm animate-in fade-in">
          <div className="flex items-center gap-2">
            <CheckCircle className="w-4 h-4 text-emerald-600 flex-shrink-0" />
            <span>{pdfSuccessMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setPdfSuccessMessage(null)}
            className="text-neutral-500 hover:text-neutral-800 font-bold ml-2 cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {/* Banner Notifica Errore Generazione PDF */}
      {pdfErrorMessage && (
        <div className="p-3 rounded-xl border border-red-300 bg-red-50 text-red-900 text-xs font-bold flex items-center justify-between shadow-sm animate-in fade-in">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-red-600 flex-shrink-0" />
            <span>{pdfErrorMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setPdfErrorMessage(null)}
            className="text-neutral-500 hover:text-neutral-800 font-bold ml-2 cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {matches.length === 0 ? (
        <div className="bg-[#F2F2F2] rounded-2xl p-8 border-2 border-dashed border-neutral-300 text-center space-y-3">
          <Calendar className="w-10 h-10 text-neutral-400 mx-auto" />
          <h3 className="text-base font-black text-neutral-800 uppercase">
            {t.archive.noMatchesTitle}
          </h3>
          <p className="text-xs text-neutral-600 font-medium max-w-sm mx-auto">
            {t.archive.noMatchesDesc}
          </p>
          <div className="pt-2 max-w-xs mx-auto">
            <Button3D
              variant="primary"
              text={t.archive.createFirstMatchBtn}
              icon={<Plus className="w-4 h-4" />}
              minHeight={48}
              onClick={handleOpenNewMatch}
            />
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Barra Filtro Avanzato di Ricerca Partite */}
          <div className="bg-[#F2F2F2] rounded-2xl p-3 border-2 border-neutral-300 shadow-sm space-y-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-xs font-black uppercase text-[#00008B] flex items-center gap-1.5">
                <SlidersHorizontal className="w-4 h-4" />
                <span>{t.filters.advancedFilterTitle}</span>
              </span>
              <span className="text-[11px] font-bold text-neutral-600">
                {t.filters.showingCountPrefix} {filteredMatches.length} {t.filters.showingOfLabel} {matches.length}
              </span>
            </div>

            {/* Ricerca testuale + toggle filtri avanzati */}
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-neutral-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={matchSearch}
                  onChange={(e) => setMatchSearch(e.target.value)}
                  placeholder={t.filters.searchMatchPlaceholder}
                  className="w-full h-10 pl-9 pr-8 bg-white border-2 border-neutral-300 rounded-xl text-xs font-bold text-neutral-900 focus:border-[#00008B] focus:outline-none"
                />
                {matchSearch && (
                  <button
                    type="button"
                    onClick={() => setMatchSearch('')}
                    aria-label={t.common.close}
                    className="absolute right-0.5 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center text-neutral-400 hover:text-neutral-700 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => setIsAdvancedFiltersOpen((prev) => !prev)}
                className={`min-h-[44px] min-w-[44px] px-3 rounded-xl border-2 text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer transition-all flex-shrink-0 ${
                  isAdvancedFiltersOpen || activeAdvancedFilterCount > 0
                    ? 'bg-[#00008B] text-white border-blue-900 shadow-sm'
                    : 'bg-white text-neutral-800 border-neutral-300 hover:border-blue-400'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{t.filters.toggleAdvancedBtn}</span>
                {activeAdvancedFilterCount > 0 && (
                  <span className="bg-amber-400 text-neutral-950 text-[10px] font-black px-1.5 py-0.2 rounded-full">
                    {activeAdvancedFilterCount}
                  </span>
                )}
                {isAdvancedFiltersOpen ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>
            </div>

            {/* Pannello Criteri Avanzati */}
            {isAdvancedFiltersOpen && (
              <div className="bg-white rounded-xl p-3 border border-neutral-300 space-y-2.5">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[10px] font-black uppercase text-neutral-600 mb-1">
                      {t.filters.categoryFilterLabel}
                    </label>
                    <select
                      value={matchCategoryFilter}
                      onChange={(e) => setMatchCategoryFilter(e.target.value)}
                      className="w-full h-9 px-2.5 bg-neutral-50 border border-neutral-300 rounded-lg text-xs font-bold text-neutral-900 focus:border-[#00008B] focus:outline-none"
                    >
                      <option value="ALL">{t.filters.allCategories}</option>
                      {categories.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] font-black uppercase text-neutral-600 mb-1">
                      {t.filters.venueModeLabel}
                    </label>
                    <select
                      value={matchVenueFilter}
                      onChange={(e) => setMatchVenueFilter(e.target.value as 'ALL' | 'HOME' | 'AWAY')}
                      className="w-full h-9 px-2.5 bg-neutral-50 border border-neutral-300 rounded-lg text-xs font-bold text-neutral-900 focus:border-[#00008B] focus:outline-none"
                    >
                      <option value="ALL">{t.filters.venueAll}</option>
                      <option value="HOME">{t.filters.venueHome}</option>
                      <option value="AWAY">{t.filters.venueAway}</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] font-black uppercase text-neutral-600 mb-1">
                      {t.filters.periodsModeLabel}
                    </label>
                    <select
                      value={matchPeriodsFilter}
                      onChange={(e) => setMatchPeriodsFilter(e.target.value as 'ALL' | '2' | '3')}
                      className="w-full h-9 px-2.5 bg-neutral-50 border border-neutral-300 rounded-lg text-xs font-bold text-neutral-900 focus:border-[#00008B] focus:outline-none"
                    >
                      <option value="ALL">{t.filters.periodsAll}</option>
                      <option value="3">{t.filters.periodsThree}</option>
                      <option value="2">{t.filters.periodsTwo}</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[10px] font-black uppercase text-neutral-600 mb-1">
                      {t.filters.dateFromLabel}
                    </label>
                    <input
                      type="date"
                      value={matchDateFrom}
                      onChange={(e) => setMatchDateFrom(e.target.value)}
                      className="w-full h-9 px-2.5 bg-neutral-50 border border-neutral-300 rounded-lg text-xs font-bold text-neutral-900 focus:border-[#00008B] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-black uppercase text-neutral-600 mb-1">
                      {t.filters.dateToLabel}
                    </label>
                    <input
                      type="date"
                      value={matchDateTo}
                      onChange={(e) => setMatchDateTo(e.target.value)}
                      className="w-full h-9 px-2.5 bg-neutral-50 border border-neutral-300 rounded-lg text-xs font-bold text-neutral-900 focus:border-[#00008B] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-black uppercase text-neutral-600 mb-1">
                      {t.filters.sortByLabel}
                    </label>
                    <select
                      value={matchSortBy}
                      onChange={(e) =>
                        setMatchSortBy(e.target.value as 'DATE_DESC' | 'DATE_ASC' | 'SCORE_DESC')
                      }
                      className="w-full h-9 px-2.5 bg-neutral-50 border border-neutral-300 rounded-lg text-xs font-bold text-neutral-900 focus:border-[#00008B] focus:outline-none"
                    >
                      <option value="DATE_DESC">{t.filters.sortDateDesc}</option>
                      <option value="DATE_ASC">{t.filters.sortDateAsc}</option>
                      <option value="SCORE_DESC">{t.filters.sortScoreDesc}</option>
                    </select>
                  </div>
                </div>
              </div>
            )}

            {hasAnyMatchFilter && filteredMatches.length > 0 && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={resetMatchFilters}
                  className="px-3 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-950 border border-amber-300 text-xs font-black flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{t.filters.resetFiltersBtn}</span>
                </button>
              </div>
            )}
          </div>

          {filteredMatches.length === 0 ? (
            <div className="bg-[#F2F2F2] rounded-2xl p-6 border-2 border-dashed border-neutral-300 text-center space-y-2.5">
              <Search className="w-8 h-8 text-neutral-400 mx-auto" />
              <h3 className="text-sm font-black text-neutral-800 uppercase">
                {t.filters.noFilterResultsTitle}
              </h3>
              <p className="text-xs text-neutral-600 font-medium max-w-sm mx-auto">
                {t.filters.noFilterResultsDesc}
              </p>
              <button
                type="button"
                onClick={resetMatchFilters}
                className="px-4 py-2 rounded-xl bg-[#00008B] hover:bg-blue-900 text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer shadow-sm"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{t.filters.resetFiltersBtn}</span>
              </button>
            </div>
          ) : (
          <>
          {/* Elenco selettore orizzontale o schede partite */}
          <div className="space-y-2">
            <span className="text-xs font-black uppercase text-neutral-800 block">
              {t.archive.selectMatchFromArchive}
            </span>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {filteredMatches.map((m) => {
                const isSelected = currentMatch?.id === m.id;
                const isActive = activeMatchId === m.id;
                const catName = categories.find((c) => c.id === m.categoryId)?.name || t.common.category;
                const catPlayersCount = players.filter((p) => p.categoryId === m.categoryId).length;
                const convCount =
                  m.convocatedPlayerIds !== undefined
                    ? m.convocatedPlayerIds.length
                    : catPlayersCount;

                return (
                  <div
                    key={m.id}
                    onClick={() => setSelectedMatchId(m.id)}
                    className={`
                      p-3 rounded-xl border-2 transition-all cursor-pointer text-left relative flex flex-col justify-between
                      ${
                        isSelected
                          ? 'bg-[#00008B] text-white border-amber-400 ring-2 ring-amber-300 shadow-md'
                          : 'bg-white text-neutral-900 border-neutral-300 hover:border-blue-300 shadow-sm'
                      }
                    `}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 text-[11px] font-bold opacity-80 mb-1 flex-wrap">
                        <span>{catName}</span>
                        <span className="flex items-center gap-1.5">
                          <span className="text-[10px] opacity-90">
                            {convCount} {t.convocati.convocatedBadge}
                          </span>
                          <span className="whitespace-nowrap">• {m.date}</span>
                        </span>
                      </div>

                      <div className="font-black text-sm truncate">
                        {m.homeTeam} vs {m.guestTeam}
                      </div>

                      <div className="mt-2 pt-1 border-t border-neutral-200/40 flex items-center justify-between gap-1.5 flex-wrap">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`text-base font-black px-2 py-0.5 rounded-lg whitespace-nowrap shrink-0 ${
                              isSelected ? 'bg-white text-[#00008B]' : 'bg-blue-100 text-[#00008B]'
                            }`}
                          >
                            {m.scoreHome} - {m.scoreGuest}
                          </span>
                          {(m.manualScoreOverride || m.manualPeriodScores) && (
                            <span
                              className={`text-[9px] font-black uppercase px-1.5 py-0.5 rounded ${
                                isSelected
                                  ? 'bg-amber-400 text-neutral-950'
                                  : 'bg-amber-100 text-amber-900 border border-amber-300'
                              }`}
                            >
                              {t.manualReport.manualOverrideBadge}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5">
                          {isActive ? (
                            <span className="text-[10px] font-black uppercase bg-emerald-500 text-white px-2 py-0.5 rounded-full">
                              {t.archive.liveBadge}
                            </span>
                          ) : getMatchPlayStatus(m, activeMatchId) === 'TO_PLAY' ? (
                            <span className="text-[10px] font-black uppercase bg-amber-400 text-neutral-950 px-2 py-0.5 rounded-full">
                              {t.schedule.statusToPlay}
                            </span>
                          ) : null}
                          <button
                            type="button"
                            title={t.archive.quickPdfBtn}
                            aria-label={`PDF ${m.homeTeam} vs ${m.guestTeam}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDownloadPdf(m);
                            }}
                            className={`min-h-[44px] min-w-[44px] px-2.5 py-1 rounded-lg transition-all flex items-center justify-center gap-1 text-[11px] font-bold cursor-pointer ${
                              isSelected
                                ? 'bg-amber-400 text-neutral-950 hover:bg-amber-300 shadow'
                                : 'bg-neutral-100 hover:bg-neutral-200 text-[#00008B] border border-neutral-300'
                            }`}
                          >
                            <FileDown className="w-3.5 h-3.5" />
                            <span>PDF</span>
                          </button>
                        </div>
                      </div>

                      {/* Ripartizione Tempi & Badge U14 */}
                      {(() => {
                        const mCat = categories.find((c) => c.id === m.categoryId);
                        const pCount = getPeriodsCount(mCat?.name, mCat);
                        const pScores = calculatePeriodScores(m, mCat, mCat?.name);
                        const u14 = calculateUnder14Points(m, mCat, mCat?.name);
                        return (
                          <div className={`mt-1.5 pt-1 border-t text-[10px] font-bold flex items-center justify-between gap-2 opacity-90 ${isSelected ? 'border-blue-800 text-blue-100' : 'border-neutral-200 text-neutral-600'}`}>
                            <span className="min-w-0">
                              1°T: {pScores[1].home}-{pScores[1].guest} | 2°T: {pScores[2].home}-{pScores[2].guest}
                              {pCount === 3 ? ` | 3°T: ${pScores[3].home}-${pScores[3].guest}` : ''}
                            </span>
                            {u14.isUnder14 && (
                              <span className="bg-amber-400 text-neutral-950 font-black px-1.5 py-0.5 rounded text-[9px] whitespace-nowrap shrink-0">
                                U14: {u14.totalMatchPoints.home}-{u14.totalMatchPoints.guest}
                              </span>
                            )}
                          </div>
                        );
                      })()}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Dettagli della Partita Selezionata */}
          {currentMatch && (
            <div className="bg-[#F2F2F2] rounded-2xl p-4 border-2 border-neutral-300 shadow-md space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3 border-b border-neutral-300">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-xs font-black uppercase px-2 py-0.5 bg-[#00008B] text-white rounded">
                      {categories.find((c) => c.id === currentMatch.categoryId)?.name || ''}
                    </span>
                    {currentMatch.isAwayMatch ? (
                      <span className="bg-amber-500 text-neutral-950 px-2 py-0.5 rounded text-[10px] font-black uppercase">
                        ✈️ TRASFERTA
                      </span>
                    ) : (
                      <span className="bg-emerald-700 text-white px-2 py-0.5 rounded text-[10px] font-black uppercase">
                        🏠 IN CASA
                      </span>
                    )}
                    {onToggleMatchMode && (
                      <button
                        type="button"
                        onClick={() => onToggleMatchMode(currentMatch.id)}
                        className="min-h-[44px] min-w-[44px] px-2.5 py-1 rounded text-[10px] font-black bg-amber-400 hover:bg-amber-300 text-neutral-950 border border-amber-500 shadow-sm transition-all flex items-center gap-1 cursor-pointer"
                        title={t.archive.switchHomeGuestBtn}
                      >
                        <ArrowLeftRight className="w-3 h-3 text-neutral-950" />
                        <span>{t.archive.switchHomeGuestBtn}</span>
                      </button>
                    )}
                    {onUpdateMatchConvocated && (() => {
                      const catTotal = players.filter((p) => p.categoryId === currentMatch.categoryId).length;
                      const convTotal =
                        currentMatch.convocatedPlayerIds !== undefined
                          ? currentMatch.convocatedPlayerIds.length
                          : catTotal;
                      return (
                        <button
                          type="button"
                          onClick={() => setIsConvocatiModalOpen(true)}
                          className="min-h-[44px] min-w-[44px] px-2.5 py-1 rounded text-[10px] font-black bg-white hover:bg-blue-50 text-[#00008B] border border-[#00008B]/40 shadow-sm transition-all flex items-center gap-1 cursor-pointer"
                          title={t.convocati.modalTitle}
                        >
                          <Users className="w-3 h-3" />
                          <span>
                            {t.convocati.manageBtn} ({convTotal}/{catTotal})
                          </span>
                        </button>
                      );
                    })()}
                    <span className="text-xs text-neutral-600 font-bold whitespace-nowrap">{currentMatch.date}</span>
                  </div>
                  <h3 className="text-lg font-black text-neutral-900 mt-1 break-words">
                    {currentMatch.homeTeam} vs {currentMatch.guestTeam}
                  </h3>
                  {currentMatch.location && (
                    <p className="text-xs text-neutral-600 flex items-center gap-1 font-medium mt-0.5 break-words">
                      <MapPin className="w-3.5 h-3.5 flex-shrink-0" /> {currentMatch.location}
                    </p>
                  )}
                </div>

                <div className="flex flex-col items-end gap-1 self-start sm:self-auto shrink-0">
                  <div className="text-2xl font-black bg-[#00008B] text-white px-4 py-2 rounded-xl shadow-inner border border-blue-900 whitespace-nowrap shrink-0">
                    {currentMatch.scoreHome} - {currentMatch.scoreGuest}
                  </div>
                  {(currentMatch.manualScoreOverride || currentMatch.manualPeriodScores) && (
                    <span className="text-[10px] font-black uppercase bg-amber-200 text-amber-950 px-2 py-0.5 rounded border border-amber-400">
                      {t.manualReport.manualOverrideBadge}
                    </span>
                  )}
                </div>
              </div>

              {/* Ripartizione Tempi & Box Punti Under 14 */}
              {(() => {
                const currentCat = categories.find((c) => c.id === currentMatch.categoryId);
                const pCount = getPeriodsCount(currentCat?.name, currentCat);
                const pScores = calculatePeriodScores(currentMatch, currentCat, currentCat?.name);
                const u14 = calculateUnder14Points(currentMatch, currentCat, currentCat?.name);

                return (
                  <div className="bg-white rounded-xl p-3 border border-neutral-300 space-y-2 shadow-sm">
                    <div className="flex items-center justify-between text-xs font-bold text-neutral-800 flex-wrap gap-1.5">
                      <span className="flex items-center gap-1 text-[#00008B] font-black uppercase">
                        <Clock className="w-3.5 h-3.5" />
                        <span>{t.scout.periodScoreBreakdown}:</span>
                      </span>
                      <div className="flex flex-wrap gap-1.5 text-xs font-black items-center">
                        <span className="bg-neutral-100 px-2 py-0.5 rounded border border-neutral-300 whitespace-nowrap">1°T: {pScores[1].home}-{pScores[1].guest}</span>
                        <span className="bg-neutral-100 px-2 py-0.5 rounded border border-neutral-300 whitespace-nowrap">2°T: {pScores[2].home}-{pScores[2].guest}</span>
                        {pCount === 3 && (
                          <span className="bg-neutral-100 px-2 py-0.5 rounded border border-neutral-300 whitespace-nowrap">3°T: {pScores[3].home}-{pScores[3].guest}</span>
                        )}
                        {u14.isUnder14 && (
                          <span className="bg-emerald-700 text-white px-2.5 py-0.5 rounded border border-emerald-900 whitespace-nowrap shrink-0">
                            {t.pdfReport.totalGoalsSumCol}: {u14.totalGoals.home}-{u14.totalGoals.guest}
                          </span>
                        )}
                      </div>
                    </div>

                    {u14.isUnder14 && (
                      <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-300 text-amber-950 text-xs font-bold space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="flex items-center gap-1.5 text-[#00008B] font-black uppercase min-w-0 flex-1">
                            <Award className="w-4 h-4 text-amber-600 flex-shrink-0" />
                            <span className="min-w-0">{t.scout.under14PointsTitle}:</span>
                          </span>
                          <span className="text-base font-black bg-[#00008B] text-white px-2.5 py-0.5 rounded-lg whitespace-nowrap shrink-0">
                            {u14.totalMatchPoints.home} - {u14.totalMatchPoints.guest}
                          </span>
                        </div>
                        <p className="text-[10px] text-neutral-600 font-medium">
                          {t.scout.under14RuleNotice}
                        </p>
                        <div className="text-[11px] text-neutral-800 flex justify-between font-bold pt-1 border-t border-amber-200/80 flex-wrap gap-1">
                          <span>1°T: {u14.periodPoints[1].home}-{u14.periodPoints[1].guest} pt</span>
                          <span>2°T: {u14.periodPoints[2].home}-{u14.periodPoints[2].guest} pt</span>
                          <span>3°T: {u14.periodPoints[3].home}-{u14.periodPoints[3].guest} pt</span>
                          <span className="text-amber-800">Extra Gol: {u14.extraPoints.home}-{u14.extraPoints.guest} pt</span>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Pulsanti Azioni Partita */}
              <div className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-2">
                <Button3D
                  variant="primary"
                  text={t.archive.setLiveBtnText}
                  subtext={t.archive.setLiveBtnSub}
                  icon={<PlayCircle className="w-4 h-4" />}
                  minHeight={48}
                  disabled={activeMatchId === currentMatch.id}
                  onClick={() => onSetActiveMatch(currentMatch.id)}
                />

                <Button3D
                  variant="success"
                  text={t.archive.downloadPdfBtnText}
                  subtext={t.archive.downloadPdfBtnSub}
                  icon={<Download className="w-4 h-4" />}
                  minHeight={48}
                  onClick={() => handleDownloadPdf(currentMatch)}
                />

                <Button3D
                  variant="secondary"
                  text={t.archive.previewBtnText}
                  subtext={t.archive.previewBtnSub}
                  icon={<Eye className="w-4 h-4" />}
                  minHeight={48}
                  onClick={() => setIsPdfPreviewModalOpen(true)}
                />

                <Button3D
                  variant="secondary"
                  text={t.archive.editDataBtnText}
                  subtext={t.archive.editDataBtnSub}
                  icon={<Edit className="w-4 h-4" />}
                  minHeight={48}
                  onClick={() => handleOpenManualEdit('SCORE')}
                />

                <Button3D
                  variant="destructive"
                  text={t.archive.deleteMatchBtnText}
                  subtext={t.archive.deleteMatchBtnSub}
                  icon={<Trash2 className="w-4 h-4" />}
                  minHeight={48}
                  onClick={() => setDeleteConfirmMatchId(currentMatch.id)}
                />
              </div>

              {/* Riepilogo Statistico Totali Squadra */}
              {(() => {
                const totals = calculateTeamTotals(currentMatch.stats);
                return (
                  <div className="bg-white p-3 rounded-xl border border-neutral-300 shadow-sm space-y-2">
                    <span className="text-xs font-black uppercase text-neutral-800 block">
                      {t.archive.teamPerformanceSummary}:
                    </span>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-xs">
                      <div className="bg-neutral-50 p-2 rounded-lg border border-neutral-200">
                        <span className="text-neutral-500 block text-[10px] font-bold">{t.archive.goalsShots}</span>
                        <strong className="text-sm text-[#00008B] font-black">
                          {totals.golTotaliSquadra} / {totals.tiriTotaliSquadra}
                        </strong>
                        <span className="block text-[10px] text-neutral-600 font-bold">
                          {totals.percentualeRealizzazioneSquadra}% {t.archive.realizationRate}
                        </span>
                      </div>

                      <div className="bg-neutral-50 p-2 rounded-lg border border-neutral-200">
                        <span className="text-neutral-500 block text-[10px] font-bold">{t.archive.assistWinning}</span>
                        <strong className="text-sm text-emerald-700 font-black">
                          {totals.assistTotali}
                        </strong>
                      </div>

                      <div className="bg-neutral-50 p-2 rounded-lg border border-neutral-200">
                        <span className="text-neutral-500 block text-[10px] font-bold">{t.archive.lostBalls}</span>
                        <strong className="text-sm text-red-700 font-black">
                          {totals.pallePerseTotali}
                        </strong>
                      </div>

                      <div className="bg-neutral-50 p-2 rounded-lg border border-neutral-200">
                        <span className="text-neutral-500 block text-[10px] font-bold">{t.archive.goalkeeperSaves}</span>
                        <strong className="text-sm text-emerald-700 font-black">
                          {totals.parateTotaliPortieri} ({totals.percentualeParatePortieri}%)
                        </strong>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* Dettaglio Statistiche Singoli Atleti a Schermo */}
              {(() => {
                const statsList = Object.values<PlayerMatchStats>(currentMatch.stats);
                const q = athleteBreakdownSearch.trim().toLowerCase();
                const qNum = q.startsWith('#') ? q.slice(1).trim() : q;
                const matchesBreakdownSearch = (st: PlayerMatchStats) => {
                  if (!q) return true;
                  return (
                    st.playerName.toLowerCase().includes(q) ||
                    (qNum.length > 0 &&
                      (String(st.playerNumber).includes(qNum) || `#${st.playerNumber}`.includes(q)))
                  );
                };
                const goalkeepers = statsList
                  .filter((s) => s.role === 'PORTIERE' && matchesBreakdownSearch(s))
                  .sort((a, b) => a.playerNumber - b.playerNumber);
                const fieldPlayers = statsList
                  .filter((s) => s.role === 'GIOCATORE' && matchesBreakdownSearch(s))
                  .sort((a, b) => a.playerNumber - b.playerNumber);

                return (
                  <div className="bg-white p-3.5 rounded-xl border border-neutral-300 shadow-sm space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-neutral-200">
                      <div>
                        <span className="text-xs font-black uppercase text-neutral-900 block">
                          {t.archive.singleAthletesBreakdownTitle}
                        </span>
                        <span className="text-[11px] text-neutral-500">
                          {t.archive.singleAthletesBreakdownSub}
                        </span>
                      </div>

                      {/* Selettore Ruoli */}
                      <div className="flex flex-wrap gap-1 bg-neutral-100 p-1 rounded-lg border border-neutral-200 self-start sm:self-auto">
                        <button
                          type="button"
                          onClick={() => setStatsTab('giocatori')}
                          className={`min-h-[44px] px-3 py-1 rounded-md text-xs font-bold transition-all cursor-pointer ${
                            statsTab === 'giocatori'
                              ? 'bg-[#00008B] text-white shadow-sm'
                              : 'text-neutral-700 hover:text-neutral-950'
                          }`}
                        >
                          {t.archive.fieldPlayersTab} ({fieldPlayers.length})
                        </button>
                        <button
                          type="button"
                          onClick={() => setStatsTab('portieri')}
                          className={`min-h-[44px] px-3 py-1 rounded-md text-xs font-bold transition-all cursor-pointer ${
                            statsTab === 'portieri'
                              ? 'bg-[#00008B] text-white shadow-sm'
                              : 'text-neutral-700 hover:text-neutral-950'
                          }`}
                        >
                          {t.archive.goalkeepersTab} ({goalkeepers.length})
                        </button>
                        <button
                          type="button"
                          onClick={() => setStatsTab('dirigenti')}
                          className={`min-h-[44px] px-3 py-1 rounded-md text-xs font-bold transition-all cursor-pointer ${
                            statsTab === 'dirigenti'
                              ? 'bg-[#00008B] text-white shadow-sm'
                              : 'text-neutral-700 hover:text-neutral-950'
                          }`}
                        >
                          {t.archive.officialsTab} (4)
                        </button>
                      </div>
                    </div>

                    {/* Ricerca rapida atleta nella tabella statistiche */}
                    {statsTab !== 'dirigenti' && statsList.length > 0 && (
                      <div className="relative">
                        <Search className="w-3.5 h-3.5 text-neutral-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="text"
                          value={athleteBreakdownSearch}
                          onChange={(e) => setAthleteBreakdownSearch(e.target.value)}
                          placeholder={t.filters.searchPlayerPlaceholder}
                          className="w-full h-8 pl-8 pr-8 bg-neutral-50 border border-neutral-300 rounded-lg text-xs font-bold text-neutral-900 focus:bg-white focus:border-[#00008B] focus:outline-none"
                        />
                        {athleteBreakdownSearch && (
                          <button
                            type="button"
                            onClick={() => setAthleteBreakdownSearch('')}
                            aria-label={t.common.close}
                            className="absolute right-2 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-700 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    )}

                    {/* Tabella Giocatori di Movimento */}
                    {statsTab === 'giocatori' && (
                      <div className="overflow-x-auto">
                        {fieldPlayers.length === 0 ? (
                          <div className="py-4 text-center text-xs text-neutral-500 font-semibold italic">
                            {t.archive.noFieldPlayersInMatch}
                          </div>
                        ) : (
                          <table className="w-full text-left text-xs border-collapse">
                            <thead>
                              <tr className="bg-neutral-100 border-b border-neutral-300 text-neutral-700 font-black text-[11px]">
                                <th className="p-2 text-center w-10">{t.archive.colJersey}</th>
                                <th className="p-2">{t.archive.colAthlete}</th>
                                <th className="p-2 text-center">{t.archive.colGoalsShots}</th>
                                <th className="p-2 text-center">{t.archive.colRealPercent}</th>
                                <th className="p-2 text-center">{t.archive.col7mScoreMiss}</th>
                                <th className="p-2 text-center">{t.archive.colAssist}</th>
                                <th className="p-2 text-center">{t.archive.colLostBalls}</th>
                                <th className="p-2 text-center">{t.archive.colSanctions}</th>
                                <th className="p-2 text-center">{t.archive.colTotalActions}</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-neutral-200">
                              {fieldPlayers.map((fp) => {
                                const calc = calculateFieldPlayerStats(fp.field, fp.sanctions);
                                const sanctionsArr = [
                                  fp.sanctions.giallo > 0 ? `G:${fp.sanctions.giallo}` : null,
                                  fp.sanctions.dueMinuti > 0 ? `2':${fp.sanctions.dueMinuti}` : null,
                                  fp.sanctions.rosso > 0 ? `R:${fp.sanctions.rosso}` : null,
                                  fp.sanctions.blu > 0 ? `B:${fp.sanctions.blu}` : null,
                                ].filter(Boolean).join(' ');

                                return (
                                  <tr key={fp.playerId} className="hover:bg-neutral-50">
                                    <td className="p-2 text-center font-black text-[#00008B]">#{fp.playerNumber}</td>
                                    <td className="p-2 font-bold text-neutral-900">{fp.playerName}</td>
                                    <td className="p-2 text-center font-black text-neutral-900">
                                      {calc.golTotali} / {calc.tiriTotali}
                                    </td>
                                    <td className="p-2 text-center font-bold text-emerald-700">{calc.percentualeRealizzazione}%</td>
                                    <td className="p-2 text-center font-medium text-neutral-700">{calc.rigoriGol}/{calc.rigoriPersi}</td>
                                    <td className="p-2 text-center font-bold text-neutral-800">{calc.assist}</td>
                                    <td className="p-2 text-center font-bold text-red-600">{calc.pallePerseTotali}</td>
                                    <td className="p-2 text-center text-[10px] font-bold text-amber-900">{sanctionsArr || '-'}</td>
                                    <td className="p-2 text-center font-black text-[#00008B]">{calc.totaleAzioni}</td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        )}
                      </div>
                    )}

                    {/* Tabella Portieri */}
                    {statsTab === 'portieri' && (
                      <div className="overflow-x-auto">
                        {goalkeepers.length === 0 ? (
                          <div className="py-4 text-center text-xs text-neutral-500 font-semibold italic">
                            {t.archive.noGoalkeepersInMatch}
                          </div>
                        ) : (
                          <table className="w-full text-left text-xs border-collapse">
                            <thead>
                              <tr className="bg-neutral-100 border-b border-neutral-300 text-neutral-700 font-black text-[11px]">
                                <th className="p-2 text-center w-10">{t.archive.colJersey}</th>
                                <th className="p-2">{t.archive.colAthlete}</th>
                                <th className="p-2 text-center">{t.archive.colSavesPlay}</th>
                                <th className="p-2 text-center">{t.archive.colConcededPlay}</th>
                                <th className="p-2 text-center">{t.archive.col7mSaveConceded}</th>
                                <th className="p-2 text-center">{t.archive.colSavesTotal}</th>
                                <th className="p-2 text-center">{t.archive.colSavePercent}</th>
                                <th className="p-2 text-center">{t.archive.colGkGoals}</th>
                                <th className="p-2 text-center">{t.archive.colAssist}</th>
                                <th className="p-2 text-center">{t.archive.colSanctions}</th>
                                <th className="p-2 text-center">{t.archive.colTotalActions}</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-neutral-200">
                              {goalkeepers.map((gk) => {
                                const calc = calculateGoalkeeperStats(gk.goalkeeper, gk.sanctions);
                                const sanctionsArr = [
                                  gk.sanctions.giallo > 0 ? `G:${gk.sanctions.giallo}` : null,
                                  gk.sanctions.dueMinuti > 0 ? `2':${gk.sanctions.dueMinuti}` : null,
                                  gk.sanctions.rosso > 0 ? `R:${gk.sanctions.rosso}` : null,
                                  gk.sanctions.blu > 0 ? `B:${gk.sanctions.blu}` : null,
                                ].filter(Boolean).join(' ');

                                return (
                                  <tr key={gk.playerId} className="hover:bg-neutral-50">
                                    <td className="p-2 text-center font-black text-emerald-800">#{gk.playerNumber}</td>
                                    <td className="p-2 font-bold text-neutral-900">{gk.playerName}</td>
                                    <td className="p-2 text-center font-bold text-emerald-700">{calc.parateInGioco}</td>
                                    <td className="p-2 text-center font-bold text-red-600">{calc.golSubitiInGioco}</td>
                                    <td className="p-2 text-center font-medium text-neutral-700">{calc.rigoriParati}/{calc.rigoriSubiti}</td>
                                    <td className="p-2 text-center font-black text-emerald-800">{calc.parateTotali}</td>
                                    <td className="p-2 text-center font-black text-[#00008B]">{calc.percentualeParateTotale}%</td>
                                    <td className="p-2 text-center font-black text-[#00008B]">{calc.gol}</td>
                                    <td className="p-2 text-center font-bold text-neutral-800">{calc.assist}</td>
                                    <td className="p-2 text-center text-[10px] font-bold text-amber-900">{sanctionsArr || '-'}</td>
                                    <td className="p-2 text-center font-black text-[#00008B]">{calc.totaleAzioni}</td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        )}
                      </div>
                    )}

                    {/* Tabella Dirigenti */}
                    {statsTab === 'dirigenti' && (
                      <div className="overflow-x-auto">
                        {(() => {
                          const currentCat = categories.find((c) => c.id === currentMatch.categoryId);
                          const officialsMap = getMatchOfficials(currentMatch, currentCat);
                          return (
                            <table className="w-full text-left text-xs border-collapse">
                              <thead>
                                <tr className="bg-neutral-100 border-b border-neutral-300 text-neutral-700 font-black text-[11px]">
                                  <th className="p-2 text-center w-14">{t.archive.colOfficialLetter}</th>
                                  <th className="p-2">{t.archive.colOfficialName}</th>
                                  <th className="p-2 text-center">{t.pdfReport.colOfficialYellow}</th>
                                  <th className="p-2 text-center">{t.pdfReport.colOfficialTwoMin}</th>
                                  <th className="p-2 text-center">{t.pdfReport.colOfficialRed}</th>
                                  <th className="p-2 text-center">{t.pdfReport.colOfficialBlue}</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-neutral-200">
                                {(['A', 'B', 'C', 'D'] as OfficialLetter[]).map((offLetter) => {
                                  const off = officialsMap[offLetter];
                                  return (
                                    <tr key={offLetter} className="hover:bg-neutral-50">
                                      <td className="p-2 text-center font-black text-[#00008B]">Dir. {offLetter}</td>
                                      <td className="p-2 font-bold text-neutral-900">
                                        {off?.name ? off.name : <span className="text-neutral-400 font-normal italic">-</span>}
                                      </td>
                                      <td className="p-2 text-center font-bold text-amber-600">{off?.sanctions.giallo || 0}</td>
                                      <td className="p-2 text-center font-bold text-blue-700">{off?.sanctions.dueMinuti || 0}</td>
                                      <td className="p-2 text-center font-bold text-red-600">{off?.sanctions.rosso || 0}</td>
                                      <td className="p-2 text-center font-bold text-blue-900">{off?.sanctions.blu || 0}</td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          );
                        })()}
                      </div>
                    )}

                    {/* Banner Azione Rapida PDF */}
                    <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-2 p-2.5 bg-blue-50 rounded-xl border border-blue-200">
                      <div className="flex items-center gap-2">
                        <FileText className="w-4 h-4 text-[#00008B] flex-shrink-0" />
                        <span className="text-xs text-blue-900 font-bold">
                          {t.archive.downloadBannerText}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDownloadPdf(currentMatch)}
                        className="min-h-[44px] px-3.5 py-2 rounded-lg bg-[#00008B] hover:bg-blue-900 text-white font-black text-xs flex items-center gap-1.5 cursor-pointer shadow transition-colors flex-shrink-0"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>{t.archive.downloadBannerBtn}</span>
                      </button>
                    </div>
                  </div>
                );
              })()}
            </div>
          )}
          </>
          )}
        </div>
      )}

      {/* MODALE NUOVA PARTITA */}
      {isNewMatchModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/70 backdrop-blur-sm"
        >
          <div className="w-full max-w-lg bg-[#F2F2F2] rounded-2xl shadow-2xl border-2 border-[#00008B] overflow-hidden flex flex-col max-h-[92dvh]">
            <div className="bg-[#00008B] text-white px-4 py-2.5 flex items-center justify-between flex-shrink-0">
              <h3 className="font-black text-base uppercase">{t.archive.modalNewMatchTitle}</h3>
              <button
                type="button"
                onClick={() => setIsNewMatchModalOpen(false)}
                aria-label={t.common.close}
                className="w-11 h-11 rounded-lg hover:bg-white/20 text-white cursor-pointer flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="p-4 space-y-3.5 overflow-y-auto">
              {formError && (
                <div className="p-2.5 rounded-xl bg-red-100 border border-red-300 text-red-900 text-xs font-bold flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 flex-shrink-0 text-red-600" />
                  <span>{formError}</span>
                </div>
              )}

              {/* Selettore Sede Incontro: Casa / Trasferta */}
              <div>
                <label className="block text-xs font-black uppercase text-neutral-800 mb-1">
                  {t.archive.matchModeLabel}
                </label>
                <div className="grid grid-cols-2 gap-2 bg-neutral-200 p-1 rounded-xl border border-neutral-300">
                  <button
                    type="button"
                    onClick={() => {
                      setMatchMode('CASA');
                      setNewHomeTeam(clubInfo?.name || t.archive.defaultLocalTeam);
                      setNewGuestTeam('');
                      setNewLocation(clubInfo?.gymnasium || '');
                    }}
                    className={`min-h-[44px] py-2 px-3 rounded-lg text-xs font-black transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                      matchMode === 'CASA'
                        ? 'bg-[#00008B] text-white shadow'
                        : 'bg-transparent text-neutral-700 hover:text-neutral-900'
                    }`}
                  >
                    <span>{t.archive.homeMatchMode}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMatchMode('TRASFERTA');
                      setNewHomeTeam('');
                      setNewGuestTeam(clubInfo?.name || t.archive.defaultLocalTeam);
                      setNewLocation('');
                    }}
                    className={`min-h-[44px] py-2 px-3 rounded-lg text-xs font-black transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                      matchMode === 'TRASFERTA'
                        ? 'bg-[#00008B] text-white shadow'
                        : 'bg-transparent text-neutral-700 hover:text-neutral-900'
                    }`}
                  >
                    <span>{t.archive.awayMatchMode}</span>
                  </button>
                </div>
              </div>

              {/* Squadra Casa & Ospiti */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-black uppercase text-neutral-800 mb-1">
                    {t.archive.homeTeamLabel}
                  </label>
                  <input
                    type="text"
                    required
                    placeholder={t.common.home}
                    value={newHomeTeam}
                    onChange={(e) => setNewHomeTeam(e.target.value)}
                    className="w-full h-11 px-3 bg-white border-2 border-neutral-300 rounded-xl font-bold text-neutral-900 text-sm focus:border-[#00008B] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-black uppercase text-neutral-800 mb-1">
                    {t.archive.guestTeamLabel}
                  </label>
                  <input
                    type="text"
                    required
                    placeholder={t.common.guest}
                    value={newGuestTeam}
                    onChange={(e) => setNewGuestTeam(e.target.value)}
                    className="w-full h-11 px-3 bg-white border-2 border-neutral-300 rounded-xl font-bold text-neutral-900 text-sm focus:border-[#00008B] focus:outline-none"
                  />
                </div>
              </div>

              {/* Categoria & Data Incontro */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-black uppercase text-neutral-800 mb-1">
                    {t.common.category}:
                  </label>
                  <select
                    value={newCategoryId}
                    onChange={(e) => handleNewMatchCategoryChange(e.target.value)}
                    className="w-full h-11 px-3 bg-white border-2 border-neutral-300 rounded-xl font-bold text-neutral-900 text-sm focus:border-[#00008B] focus:outline-none"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-black uppercase text-neutral-800 mb-1">
                    {t.archive.matchDateLabel}
                  </label>
                  <input
                    type="date"
                    required
                    value={newDate}
                    onChange={(e) => setNewDate(e.target.value)}
                    className="w-full h-11 px-3 bg-white border-2 border-neutral-300 rounded-xl font-bold text-neutral-900 text-sm focus:border-[#00008B] focus:outline-none"
                  />
                </div>
              </div>

              {/* Luogo */}
              <div>
                <label className="block text-xs font-black uppercase text-neutral-800 mb-1">
                  {t.archive.venueLabel}:
                </label>
                <input
                  type="text"
                  placeholder={t.archive.venuePlaceholder}
                  value={newLocation}
                  onChange={(e) => setNewLocation(e.target.value)}
                  className="w-full h-11 px-3 bg-white border-2 border-neutral-300 rounded-xl font-bold text-neutral-900 text-sm focus:border-[#00008B] focus:outline-none"
                />
              </div>

              {/* Selezione Convocati da tutte le categorie con Caselle di Spunta e Ricerca */}
              <ConvocatiChecklistPanel
                categoryPlayers={allPlayersForNewMatch}
                categories={categories}
                defaultCategoryId={newCategoryId}
                selectedIds={selectedConvocatedIds}
                onChangeSelectedIds={(nextIds) => {
                  setSelectedConvocatedIds(nextIds);
                  if (nextIds.length > 0 && formError === t.convocati.errorMinOnePlayer) {
                    setFormError(null);
                  }
                }}
                maxHeightClass="max-h-52"
              />

              <div className="pt-2 space-y-2">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <Button3D
                    variant="secondary"
                    text={t.schedule.saveToCalendarBtn}
                    icon={<Calendar className="w-4 h-4" />}
                    onClick={() => submitNewMatch(false)}
                    minHeight={46}
                  />
                  <Button3D
                    variant="primary"
                    type="submit"
                    text={t.archive.startMatchBtn}
                    minHeight={46}
                  />
                </div>
                <Button3D
                  variant="secondary"
                  text={t.common.cancel}
                  onClick={() => setIsNewMatchModalOpen(false)}
                  minHeight={40}
                />
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODALE MODIFICA MANUALE REFERTO E RISULTATO */}
      <ManualReportEditModal
        isOpen={isManualEditModalOpen}
        onClose={() => setIsManualEditModalOpen(false)}
        match={currentMatch}
        categories={categories}
        players={players}
        clubInfo={clubInfo}
        initialTab={manualEditInitialTab}
        onSave={handleSaveManualReport}
        onSaveAndDownloadPdf={handleSaveAndDownloadManualReportPdf}
      />

      {/* CONFERMA ELIMINAZIONE PARTITA */}
      {deleteConfirmMatchId && (
        <div
          role="alertdialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
        >
          <div className="w-full max-w-sm bg-[#F2F2F2] rounded-2xl shadow-2xl border-2 border-red-600 p-4 space-y-3">
            <h3 className="font-black text-base uppercase text-neutral-900">
              {t.archive.deleteMatchConfirmTitle}
            </h3>
            <p className="text-xs text-neutral-700 font-medium">
              {t.archive.deleteMatchConfirmMsg}
            </p>
            <div className="pt-2 flex gap-2">
              <Button3D
                variant="secondary"
                text={t.common.cancel}
                onClick={() => setDeleteConfirmMatchId(null)}
                minHeight={44}
              />
              <Button3D
                variant="destructive"
                text={t.archive.deleteDefinitiveBtn}
                onClick={() => {
                  onDeleteMatch(deleteConfirmMatchId);
                  setDeleteConfirmMatchId(null);
                }}
                minHeight={44}
              />
            </div>
          </div>
        </div>
      )}

      {/* MODALE ANTEPRIMA REFERTO TECNICO PDF */}
      {isPdfPreviewModalOpen && currentMatch && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pdf-preview-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-200"
        >
          <div className="relative w-full max-w-lg bg-[#F2F2F2] rounded-2xl shadow-2xl border-2 border-[#00008B] overflow-hidden flex flex-col max-h-[92dvh]">
            {/* Header Dialog */}
            <div className="bg-[#00008B] text-white px-4 py-2.5 flex items-center justify-between">
              <div className="flex items-center gap-2 min-w-0">
                <FileText className="w-5 h-5 text-amber-300 flex-shrink-0" />
                <h3 id="pdf-preview-title" className="text-sm sm:text-base font-black tracking-wide uppercase truncate">
                  {t.archive.pdfPreviewTitle}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsPdfPreviewModalOpen(false)}
                aria-label={t.common.close}
                className="w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors cursor-pointer flex-shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Fascia tricolore decorativa */}
            <div className="h-1.5 w-full flex">
              <div className="w-1/3 h-full bg-[#008C45]" />
              <div className="w-1/3 h-full bg-[#F4F5F0]" />
              <div className="w-1/3 h-full bg-[#CD212A]" />
            </div>

            {/* Contenuto scorrevole anteprima */}
            <div className="p-4 overflow-y-auto space-y-3.5 text-xs">
              {/* Box Intestazione Partita */}
              <div className="bg-white p-3.5 rounded-xl border border-neutral-300 shadow-sm space-y-1.5">
                <div className="flex justify-between items-center gap-2 text-[11px] font-bold text-neutral-500 border-b border-neutral-200 pb-1 flex-wrap">
                  <span>{t.common.category}: {categories.find((c) => c.id === currentMatch.categoryId)?.name || t.common.category}</span>
                  <span className="whitespace-nowrap">{t.common.date}: {currentMatch.date}</span>
                </div>
                <div className="flex items-center justify-between gap-2 pt-1">
                  <div className="font-black text-sm text-neutral-900 min-w-0 flex-1 break-words">
                    {currentMatch.homeTeam} vs {currentMatch.guestTeam}
                  </div>
                  <div className="bg-[#00008B] text-white font-black text-sm px-2.5 py-0.5 rounded-lg shadow-inner whitespace-nowrap shrink-0">
                    {currentMatch.scoreHome} - {currentMatch.scoreGuest}
                  </div>
                </div>
                {currentMatch.location && (
                  <p className="text-[11px] text-neutral-600 flex items-center gap-1 font-medium">
                    <MapPin className="w-3 h-3" /> {currentMatch.location}
                  </p>
                )}
                {currentMatch.notes && (
                  <p className="text-[11px] text-neutral-600 italic bg-neutral-50 p-1.5 rounded border border-neutral-200">
                    {t.common.notes}: {currentMatch.notes}
                  </p>
                )}
              </div>

              {/* Box Riepilogo Squadra */}
              {(() => {
                const totals = calculateTeamTotals(currentMatch.stats);
                return (
                  <div className="bg-white p-3.5 rounded-xl border border-neutral-300 shadow-sm space-y-2">
                    <span className="font-black uppercase text-neutral-900 text-xs block">
                      {t.archive.pdfPreviewPerformanceIndicators}:
                    </span>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-xs">
                      <div className="p-1.5 bg-neutral-50 rounded-lg border border-neutral-200">
                        <span className="text-[10px] text-neutral-500 font-bold block">{t.archive.goalsShots}</span>
                        <strong className="text-sm font-black text-[#00008B]">{totals.golTotaliSquadra} / {totals.tiriTotaliSquadra}</strong>
                        <span className="text-[10px] text-neutral-600 block">{totals.percentualeRealizzazioneSquadra}%</span>
                      </div>
                      <div className="p-1.5 bg-neutral-50 rounded-lg border border-neutral-200">
                        <span className="text-[10px] text-neutral-500 font-bold block">{t.archive.assistWinning}</span>
                        <strong className="text-sm font-black text-emerald-700">{totals.assistTotali}</strong>
                      </div>
                      <div className="p-1.5 bg-neutral-50 rounded-lg border border-neutral-200">
                        <span className="text-[10px] text-neutral-500 font-bold block">{t.archive.lostBalls}</span>
                        <strong className="text-sm font-black text-red-600">{totals.pallePerseTotali}</strong>
                      </div>
                      <div className="p-1.5 bg-neutral-50 rounded-lg border border-neutral-200">
                        <span className="text-[10px] text-neutral-500 font-bold block">{t.archive.goalkeeperSaves}</span>
                        <strong className="text-sm font-black text-emerald-700">{totals.parateTotaliPortieri} ({totals.percentualeParatePortieri}%)</strong>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* Elenco Sezioni Incluse */}
              <div className="bg-white p-3.5 rounded-xl border border-neutral-300 shadow-sm space-y-2">
                <span className="font-black uppercase text-neutral-900 text-xs block">
                  {t.archive.pdfPreviewSectionsIncluded}:
                </span>
                <ul className="space-y-1.5 text-neutral-700">
                  <li className="flex items-center gap-2">
                    <CheckCircle className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0" />
                    <span><strong>{t.archive.pdfPreviewHeaderDesc}</strong></span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0" />
                    <span><strong>{t.archive.pdfPreviewFieldDesc}</strong></span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0" />
                    <span><strong>{t.archive.pdfPreviewGkDesc}</strong></span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0" />
                    <span><strong>{t.archive.pdfPreviewTeamDesc}</strong></span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0" />
                    <span><strong>{t.archive.pdfPreviewFooterDesc}</strong></span>
                  </li>
                </ul>
              </div>
            </div>

            {/* Footer con pulsante di download */}
            <div className="p-3 bg-neutral-200 border-t border-neutral-300 flex flex-col sm:flex-row items-center justify-between gap-2">
              <span className="text-[11px] text-neutral-600 font-medium text-center sm:text-left">
                {t.archive.pdfPreviewReadyFooter}
              </span>
              <div className="grid grid-cols-2 sm:flex gap-2 w-full sm:w-auto">
                <Button3D
                  variant="secondary"
                  text={t.archive.pdfPreviewCloseBtn}
                  onClick={() => setIsPdfPreviewModalOpen(false)}
                  minHeight={44}
                  className="sm:w-auto sm:min-w-[100px]"
                />
                <Button3D
                  variant="success"
                  text={t.archive.pdfPreviewDownloadBtn}
                  icon={<Download className="w-4 h-4" />}
                  onClick={() => {
                    handleDownloadPdf(currentMatch);
                    setIsPdfPreviewModalOpen(false);
                  }}
                  minHeight={44}
                  className="sm:w-auto sm:min-w-[140px]"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODALE GESTIONE CONVOCATI PARTITA DA ARCHIVIO */}
      {onUpdateMatchConvocated && currentMatch && (
        <ConvocatiModal
          isOpen={isConvocatiModalOpen}
          onClose={() => setIsConvocatiModalOpen(false)}
          match={currentMatch}
          players={players}
          categoryName={
            categories.find((c) => c.id === currentMatch.categoryId)?.name || t.common.category
          }
          clubInfo={clubInfo}
          onSave={onUpdateMatchConvocated}
        />
      )}

      {/* MODALE CALENDARIO & PROGRAMMA PARTITE */}
      <MatchScheduleModal
        isOpen={isScheduleModalOpen}
        onClose={() => setIsScheduleModalOpen(false)}
        initialTab="CALENDAR"
        matches={matches}
        activeMatchId={activeMatchId}
        categories={categories}
        players={players}
        clubInfo={clubInfo}
        onSelectMatch={onSetActiveMatch}
        onCreateMatch={onCreateMatch}
      />
    </div>
  );
};
