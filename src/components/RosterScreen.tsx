/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef } from 'react';
import { Player, Category, PlayerRole, CategoryOfficials } from '../types/scout';
import { Button3D } from './Button3D';
import { filterPlayersAdvanced } from '../utils/stats';
import {
  Users,
  UserPlus,
  Trash2,
  Edit2,
  FolderPlus,
  AlertCircle,
  X,
  Shield,
  CheckCircle,
  Save,
  Building2,
  Search,
  SlidersHorizontal,
  RotateCcw,
  Check,
  Plus,
} from 'lucide-react';
import { useI18n } from '../i18n';
import { ClubInfo } from '../types/scout';

interface RosterScreenProps {
  clubInfo?: ClubInfo;
  categories: Category[];
  players: Player[];
  onAddPlayer: (player: Omit<Player, 'id'>) => { success: boolean; error?: string };
  onUpdatePlayer: (player: Player) => { success: boolean; error?: string };
  onDeletePlayer: (playerId: string) => void;
  onAddCategory: (name: string) => { success: boolean; error?: string };
  onUpdateCategory: (id: string, name: string) => { success: boolean; error?: string };
  onDeleteCategory: (id: string) => { success: boolean; error?: string };
  onUpdateCategoryOfficials?: (categoryId: string, officials: CategoryOfficials) => void;
}

export const RosterScreen: React.FC<RosterScreenProps> = ({
  clubInfo,
  categories,
  players,
  onAddPlayer,
  onUpdatePlayer,
  onDeletePlayer,
  onAddCategory,
  onUpdateCategory,
  onDeleteCategory,
  onUpdateCategoryOfficials,
}) => {
  const { t } = useI18n();

  const [selectedCategoryId, setSelectedCategoryId] = useState<string>(
    categories[0]?.id || ''
  );

  // Filtro avanzato ricerca atleti in rosa
  const [rosterSearch, setRosterSearch] = useState('');
  const [rosterRoleFilter, setRosterRoleFilter] = useState<'ALL' | PlayerRole>('ALL');
  const [rosterSortBy, setRosterSortBy] = useState<'NUMBER' | 'NAME'>('NUMBER');

  // Campi form Dirigenti (A, B, C, D) per la categoria selezionata
  const [officialsA, setOfficialsA] = useState('');
  const [officialsB, setOfficialsB] = useState('');
  const [officialsC, setOfficialsC] = useState('');
  const [officialsD, setOfficialsD] = useState('');
  const [officialsSavedNotice, setOfficialsSavedNotice] = useState(false);

  // Modali stato
  const [isPlayerModalOpen, setIsPlayerModalOpen] = useState(false);
  const [editingPlayer, setEditingPlayer] = useState<Player | null>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);

  // Campi form giocatore
  const [formName, setFormName] = useState('');
  const [formNumber, setFormNumber] = useState<number | ''>('');
  const [formRole, setFormRole] = useState<PlayerRole>('GIOCATORE');
  const [formCategory, setFormCategory] = useState<string>(selectedCategoryId);
  const [formError, setFormError] = useState<string | null>(null);
  const [quickAddedNotice, setQuickAddedNotice] = useState<string | null>(null);

  // Modale Categoria
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [categoryNameInput, setCategoryNameInput] = useState('');
  const [categoryError, setCategoryError] = useState<string | null>(null);

  // Dialog di conferma eliminazione
  const [deleteConfirm, setDeleteConfirm] = useState<{
    type: 'player' | 'category';
    id: string;
    title: string;
    message: string;
  } | null>(null);

  React.useEffect(() => {
    if (!categories.some((c) => c.id === selectedCategoryId) && categories.length > 0) {
      setSelectedCategoryId(categories[0].id);
    }
  }, [categories, selectedCategoryId]);

  // Sincronizza i dirigenti quando cambia la categoria selezionata
  React.useEffect(() => {
    const currentCat = categories.find((c) => c.id === selectedCategoryId);
    setOfficialsA(currentCat?.officials?.A || '');
    setOfficialsB(currentCat?.officials?.B || '');
    setOfficialsC(currentCat?.officials?.C || '');
    setOfficialsD(currentCat?.officials?.D || '');
    setOfficialsSavedNotice(false);
  }, [selectedCategoryId, categories]);

  const handleSaveOfficials = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCategoryId || !onUpdateCategoryOfficials) return;
    onUpdateCategoryOfficials(selectedCategoryId, {
      A: officialsA.trim(),
      B: officialsB.trim(),
      C: officialsC.trim(),
      D: officialsD.trim(),
    });
    setOfficialsSavedNotice(true);
    setTimeout(() => setOfficialsSavedNotice(false), 3000);
  };

  // Filtra atleti per categoria e criteri avanzati di ricerca
  const categoryPlayers = players.filter((p) => p.categoryId === selectedCategoryId);
  const filteredPlayers = filterPlayersAdvanced(categoryPlayers, {
    search: rosterSearch,
    role: rosterRoleFilter,
    sortBy: rosterSortBy,
  });
  const goalkeepers = filteredPlayers.filter((p) => p.role === 'PORTIERE');
  const fieldPlayers = filteredPlayers.filter((p) => p.role === 'GIOCATORE');
  const hasActiveRosterFilter =
    rosterSearch.trim().length > 0 || rosterRoleFilter !== 'ALL' || rosterSortBy !== 'NUMBER';

  const resetRosterFilters = () => {
    setRosterSearch('');
    setRosterRoleFilter('ALL');
    setRosterSortBy('NUMBER');
  };

  // Apertura modale nuovo atleta
  const openNewPlayerModal = (targetCategoryId?: string) => {
    setEditingPlayer(null);
    setFormName('');
    setFormNumber('');
    setFormRole('GIOCATORE');
    setFormCategory(targetCategoryId || selectedCategoryId || categories[0]?.id || '');
    setFormError(null);
    setQuickAddedNotice(null);
    setIsPlayerModalOpen(true);
  };

  // Apertura modale modifica atleta
  const openEditPlayerModal = (p: Player) => {
    setEditingPlayer(p);
    setFormName(p.name);
    setFormNumber(p.number);
    setFormRole(p.role);
    setFormCategory(p.categoryId);
    setFormError(null);
    setQuickAddedNotice(null);
    setIsPlayerModalOpen(true);
  };

  // Salvataggio Atleta (singolo o continuo per caricamento rapido rosa)
  const submitPlayer = (keepOpen: boolean) => {
    setFormError(null);
    setQuickAddedNotice(null);

    const trimmedName = formName.trim();
    if (!trimmedName) {
      setFormError(t.roster.errorNameRequired);
      return;
    }

    if (formNumber === '' || isNaN(Number(formNumber))) {
      setFormError(t.roster.errorNumberInvalid);
      return;
    }

    const num = Number(formNumber);
    if (num < 0 || num > 99) {
      setFormError(t.roster.errorNumberRange);
      return;
    }

    if (!formCategory) {
      setFormError(t.roster.errorCategoryRequired);
      return;
    }

    const duplicate = players.find(
      (p) =>
        p.categoryId === formCategory &&
        p.number === num &&
        (!editingPlayer || p.id !== editingPlayer.id)
    );

    if (duplicate) {
      setFormError(`${t.roster.errorDuplicateNumber} (#${num} - ${duplicate.name})`);
      return;
    }

    if (editingPlayer) {
      const res = onUpdatePlayer({
        ...editingPlayer,
        name: trimmedName,
        number: num,
        role: formRole,
        categoryId: formCategory,
      });
      if (!res.success) {
        setFormError(res.error || t.common.error);
        return;
      }
      setSelectedCategoryId(formCategory);
      setIsPlayerModalOpen(false);
    } else {
      const res = onAddPlayer({
        name: trimmedName,
        number: num,
        role: formRole,
        categoryId: formCategory,
        active: true,
      });
      if (!res.success) {
        setFormError(res.error || t.common.error);
        return;
      }
      setSelectedCategoryId(formCategory);

      if (keepOpen) {
        const catName = categories.find((c) => c.id === formCategory)?.name || '';
        setQuickAddedNotice(`#${num} ${trimmedName}${catName ? ` • ${catName}` : ''}`);
        setFormName('');
        setFormNumber('');
        setTimeout(() => nameInputRef.current?.focus(), 0);
      } else {
        setIsPlayerModalOpen(false);
      }
    }
  };

  const handleSavePlayer = (e: React.FormEvent) => {
    e.preventDefault();
    submitPlayer(false);
  };

  // Categorie handlers
  const openNewCategoryModal = () => {
    setEditingCategory(null);
    setCategoryNameInput('');
    setCategoryError(null);
    setIsCategoryModalOpen(true);
  };

  const openEditCategoryModal = (cat: Category) => {
    setEditingCategory(cat);
    setCategoryNameInput(cat.name);
    setCategoryError(null);
    setIsCategoryModalOpen(true);
  };

  const handleSaveCategory = (e: React.FormEvent) => {
    e.preventDefault();
    setCategoryError(null);
    const trimmed = categoryNameInput.trim();
    if (!trimmed) {
      setCategoryError(t.roster.errorCategoryNameRequired);
      return;
    }

    if (editingCategory) {
      const res = onUpdateCategory(editingCategory.id, trimmed);
      if (!res.success) {
        setCategoryError(res.error || t.common.error);
        return;
      }
    } else {
      const res = onAddCategory(trimmed);
      if (!res.success) {
        setCategoryError(res.error || t.common.error);
        return;
      }
    }

    setIsCategoryModalOpen(false);
  };

  const confirmDeleteCategory = (cat: Category) => {
    const linkedPlayers = players.filter((p) => p.categoryId === cat.id);
    setDeleteConfirm({
      type: 'category',
      id: cat.id,
      title: `${t.common.delete} "${cat.name}"`,
      message:
        linkedPlayers.length > 0
          ? `${t.roster.confirmDeleteCategoryLinkedMsg} (${linkedPlayers.length})`
          : t.roster.confirmDeleteCategoryEmptyMsg,
    });
  };

  const confirmDeletePlayer = (p: Player) => {
    setDeleteConfirm({
      type: 'player',
      id: p.id,
      title: `${t.common.delete} #${p.number} ${p.name}`,
      message: t.roster.confirmDeleteAthleteMsg,
    });
  };

  const executeDelete = () => {
    if (!deleteConfirm) return;
    if (deleteConfirm.type === 'category') {
      onDeleteCategory(deleteConfirm.id);
    } else {
      onDeletePlayer(deleteConfirm.id);
    }
    setDeleteConfirm(null);
  };

  return (
    <div className="pb-24 pt-2 px-3 max-w-2xl mx-auto space-y-4">
      {/* Banner Associazione Società */}
      <div className="bg-[#00008B] text-white rounded-2xl p-3.5 shadow-md border-2 border-blue-900 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <div className="w-11 h-11 rounded-xl bg-white text-[#00008B] p-1 flex items-center justify-center font-black flex-shrink-0 shadow">
            {clubInfo?.logoUrl ? (
              <img src={clubInfo.logoUrl} alt={clubInfo.name} className="w-full h-full object-contain" />
            ) : (
              <Building2 className="w-6 h-6 text-[#00008B]" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] font-black uppercase text-amber-300 bg-blue-900/80 px-2 py-0.5 rounded-full border border-amber-400/30">
                {t.roster.clubRosterHeader}
              </span>
              {clubInfo?.codeFIGH && (
                <span className="text-[10px] font-bold text-neutral-200">
                  FIGH: {clubInfo.codeFIGH}
                </span>
              )}
            </div>
            <h2 className="text-base font-black text-white mt-0.5 break-words">
              {clubInfo?.name || t.common.appName}
            </h2>
            <p className="text-[11px] text-blue-100 font-medium leading-tight mt-0.5">
              {t.roster.clubRosterNotice}
            </p>
          </div>
        </div>
      </div>

      {/* Sezione Gestione Categorie con Pulsanti Selezione Rapida */}
      <div className="bg-[#F2F2F2] rounded-2xl p-3 border-2 border-neutral-300 shadow-md space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <Users className="w-5 h-5 text-[#00008B] flex-shrink-0" />
              <h2 className="text-sm font-black uppercase text-neutral-900">
                {t.roster.categoriesTitle}
              </h2>
            </div>
            <p className="text-[11px] text-neutral-600 font-medium">
              {t.roster.quickCategorySwitchHint}
            </p>
          </div>
          <button
            type="button"
            onClick={openNewCategoryModal}
            className="min-h-[44px] min-w-[44px] px-2.5 text-xs font-black text-[#00008B] bg-white hover:bg-blue-50 border border-[#00008B]/30 rounded-xl flex items-center gap-1 cursor-pointer shadow-xs"
          >
            <FolderPlus className="w-4 h-4" />
            <span>{t.roster.newCategoryBtn}</span>
          </button>
        </div>

        {/* Griglia Pulsanti Categorie (tutte visibili senza scorrimento nascosto) */}
        <div className="grid grid-cols-1 min-[380px]:grid-cols-2 gap-2">
          {categories.map((cat) => {
            const isSelected = cat.id === selectedCategoryId;
            const count = players.filter((p) => p.categoryId === cat.id).length;

            return (
              <div
                key={cat.id}
                className={`
                  flex items-center rounded-xl border-2 transition-all min-w-0 overflow-hidden
                  ${
                    isSelected
                      ? 'bg-[#00008B] text-white border-amber-400 ring-2 ring-amber-300 shadow-md'
                      : 'bg-white text-neutral-900 border-neutral-300 hover:border-[#00008B]/60'
                  }
                `}
              >
                <button
                  type="button"
                  onClick={() => setSelectedCategoryId(cat.id)}
                  aria-pressed={isSelected}
                  className="min-h-[48px] flex-1 min-w-0 px-3 py-2 text-left flex items-center justify-between gap-2 cursor-pointer"
                >
                  <span className="font-black text-xs sm:text-sm leading-tight break-words min-w-0">
                    {cat.name}
                  </span>
                  <span
                    className={`text-[11px] px-2 py-0.5 rounded-full font-black whitespace-nowrap shrink-0 ${
                      isSelected
                        ? 'bg-amber-400 text-neutral-950'
                        : 'bg-neutral-200 text-neutral-800'
                    }`}
                  >
                    {count}
                  </span>
                </button>

                {/* Azioni Modifica / Elimina Categoria */}
                <div
                  className={`flex items-center shrink-0 border-l ${
                    isSelected ? 'border-white/20' : 'border-neutral-200'
                  }`}
                >
                  <button
                    type="button"
                    title={t.common.edit}
                    aria-label={`${t.common.edit} ${cat.name}`}
                    onClick={() => openEditCategoryModal(cat)}
                    className={`min-h-[48px] min-w-[44px] flex items-center justify-center cursor-pointer transition-colors ${
                      isSelected
                        ? 'text-blue-100 hover:text-amber-300 hover:bg-white/10'
                        : 'text-neutral-600 hover:text-[#00008B] hover:bg-neutral-100'
                    }`}
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  {categories.length > 1 && (
                    <button
                      type="button"
                      title={t.common.delete}
                      aria-label={`${t.common.delete} ${cat.name}`}
                      onClick={() => confirmDeleteCategory(cat)}
                      className={`min-h-[48px] min-w-[44px] flex items-center justify-center cursor-pointer transition-colors ${
                        isSelected
                          ? 'text-red-200 hover:text-red-300 hover:bg-white/10'
                          : 'text-red-600 hover:bg-red-50'
                      }`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Sezione Rosa Giocatori per la categoria attiva (subito accessibile sotto i pulsanti categoria) */}
      <div className="bg-[#F2F2F2] rounded-2xl p-3 border-2 border-neutral-300 shadow-md space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-neutral-300">
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-black uppercase text-neutral-900 break-words">
              {t.roster.categoryRosterTitle}:{' '}
              <span className="text-[#00008B]">
                {categories.find((c) => c.id === selectedCategoryId)?.name || ''}
              </span>
            </h3>
            <p className="text-xs text-neutral-600 font-medium">
              {categoryPlayers.length} {t.roster.totalRegisteredAthletes}
            </p>
          </div>

          <div className="w-36 flex-shrink-0">
            <Button3D
              variant="primary"
              text={t.roster.newAthleteBtn}
              textStyle={{ fontSize: '12px' }}
              textClassName="text-[12px]"
              icon={<UserPlus className="w-4 h-4" />}
              minHeight={46}
              onClick={() => openNewPlayerModal(selectedCategoryId)}
            />
          </div>
        </div>

        {/* Barra Filtro Avanzato di Ricerca Atleti */}
        {categoryPlayers.length > 0 && (
          <div className="bg-white rounded-xl p-2.5 border border-neutral-300 shadow-sm space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-black uppercase text-[#00008B] flex items-center gap-1.5">
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>{t.filters.advancedFilterTitle}</span>
              </span>
              <span className="text-[10px] font-bold text-neutral-500 whitespace-nowrap">
                {t.filters.showingCountPrefix} {filteredPlayers.length} {t.filters.showingOfLabel} {categoryPlayers.length}
              </span>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-neutral-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={rosterSearch}
                onChange={(e) => setRosterSearch(e.target.value)}
                placeholder={t.filters.searchPlayerPlaceholder}
                className="w-full h-11 pl-8 pr-10 bg-neutral-50 border border-neutral-300 rounded-lg text-xs font-bold text-neutral-900 focus:bg-white focus:border-[#00008B] focus:outline-none"
              />
              {rosterSearch && (
                <button
                  type="button"
                  onClick={() => setRosterSearch('')}
                  aria-label={t.common.close}
                  className="absolute right-0.5 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center text-neutral-400 hover:text-neutral-700 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label={t.filters.roleFilterLabel}
                value={rosterRoleFilter}
                onChange={(e) => setRosterRoleFilter(e.target.value as 'ALL' | PlayerRole)}
                className="h-11 px-2.5 bg-neutral-50 border border-neutral-300 rounded-lg text-xs font-bold text-neutral-800 focus:border-[#00008B] focus:outline-none cursor-pointer"
              >
                <option value="ALL">{t.filters.allRoles}</option>
                <option value="PORTIERE">{t.roster.goalkeepersTitle}</option>
                <option value="GIOCATORE">{t.roster.fieldPlayersTitle}</option>
              </select>

              <select
                aria-label={t.filters.sortByLabel}
                value={rosterSortBy}
                onChange={(e) => setRosterSortBy(e.target.value as 'NUMBER' | 'NAME')}
                className="h-11 px-2.5 bg-neutral-50 border border-neutral-300 rounded-lg text-xs font-bold text-neutral-800 focus:border-[#00008B] focus:outline-none cursor-pointer"
              >
                <option value="NUMBER">{t.filters.sortNumberAsc}</option>
                <option value="NAME">{t.filters.sortNameAsc}</option>
              </select>

              {hasActiveRosterFilter && filteredPlayers.length > 0 && (
                <button
                  type="button"
                  onClick={resetRosterFilters}
                  className="min-h-[44px] px-3 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-950 border border-amber-300 text-xs font-black flex items-center gap-1 cursor-pointer ml-auto"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{t.filters.resetFiltersBtn}</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* Nessun risultato dai filtri */}
        {categoryPlayers.length > 0 && filteredPlayers.length === 0 ? (
          <div className="p-4 text-center bg-white rounded-xl border border-dashed border-neutral-300 space-y-2">
            <p className="text-xs font-bold text-neutral-700">{t.filters.noFilterResultsTitle}</p>
            <p className="text-[11px] text-neutral-500">{t.filters.noFilterResultsDesc}</p>
            <button
              type="button"
              onClick={resetRosterFilters}
              className="min-h-[44px] px-4 py-1 rounded-lg bg-[#00008B] text-white text-xs font-bold cursor-pointer hover:bg-blue-900"
            >
              {t.filters.resetFiltersBtn}
            </button>
          </div>
        ) : (
          <>
            {/* Lista Portieri */}
            {(rosterRoleFilter === 'ALL' || rosterRoleFilter === 'PORTIERE') && (
              <div>
                <span className="text-xs font-black uppercase text-emerald-800 tracking-wider block mb-2">
                  {t.roster.goalkeepersTitle} ({goalkeepers.length})
                </span>

                {goalkeepers.length === 0 ? (
                  <div className="p-3 text-center text-xs text-neutral-500 bg-white rounded-xl border border-dashed border-neutral-300">
                    {t.roster.noGoalkeepersInCategory}
                  </div>
                ) : (
                  <div className="space-y-2">
                    {goalkeepers.map((gk) => (
                      <div
                        key={gk.id}
                        className="bg-white p-2.5 rounded-xl border border-neutral-300 shadow-sm flex items-center justify-between gap-2"
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <div className="w-10 h-10 rounded-lg bg-emerald-700 text-white flex items-center justify-center font-black text-base shadow flex-shrink-0">
                            #{gk.number}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="font-bold text-neutral-900 text-sm truncate">{gk.name}</div>
                            <div className="text-[11px] text-neutral-500 font-medium">
                              {t.common.role}: <strong className="text-emerald-700">{t.common.goalkeeper}</strong>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 flex-shrink-0">
                          <button
                            type="button"
                            onClick={() => openEditPlayerModal(gk)}
                            aria-label={t.common.edit}
                            className="min-h-[44px] min-w-[44px] flex items-center justify-center p-2 rounded-lg bg-neutral-100 hover:bg-neutral-200 text-neutral-700 cursor-pointer transition-colors"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => confirmDeletePlayer(gk)}
                            aria-label={t.common.delete}
                            className="min-h-[44px] min-w-[44px] flex items-center justify-center p-2 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 cursor-pointer transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Lista Giocatori di Movimento */}
            {(rosterRoleFilter === 'ALL' || rosterRoleFilter === 'GIOCATORE') && (
              <div>
                <span className="text-xs font-black uppercase text-blue-900 tracking-wider block mb-2">
                  {t.roster.fieldPlayersTitle} ({fieldPlayers.length})
                </span>

                {fieldPlayers.length === 0 ? (
                  <div className="p-3 text-center text-xs text-neutral-500 bg-white rounded-xl border border-dashed border-neutral-300">
                    {t.roster.noFieldPlayersInCategory}
                  </div>
                ) : (
                  <div className="space-y-2">
                    {fieldPlayers.map((fp) => (
                      <div
                        key={fp.id}
                        className="bg-white p-2.5 rounded-xl border border-neutral-300 shadow-sm flex items-center justify-between gap-2"
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <div className="w-10 h-10 rounded-lg bg-[#00008B] text-white flex items-center justify-center font-black text-base shadow flex-shrink-0">
                            #{fp.number}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="font-bold text-neutral-900 text-sm truncate">{fp.name}</div>
                            <div className="text-[11px] text-neutral-500 font-medium">
                              {t.common.role}: <strong className="text-blue-900">{t.common.fieldPlayer}</strong>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 flex-shrink-0">
                          <button
                            type="button"
                            onClick={() => openEditPlayerModal(fp)}
                            aria-label={t.common.edit}
                            className="min-h-[44px] min-w-[44px] flex items-center justify-center p-2 rounded-lg bg-neutral-100 hover:bg-neutral-200 text-neutral-700 cursor-pointer transition-colors"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => confirmDeletePlayer(fp)}
                            aria-label={t.common.delete}
                            className="min-h-[44px] min-w-[44px] flex items-center justify-center p-2 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 cursor-pointer transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>

      {/* Sezione Caricamento Dirigenti di Panchina (A, B, C, D) per la categoria */}
      <div className="bg-[#F2F2F2] rounded-2xl p-3 sm:p-4 border-2 border-neutral-300 shadow-md space-y-3">
        <div className="flex items-center justify-between pb-2 border-b border-neutral-300">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <div className="w-8 h-8 rounded-lg bg-[#00008B] text-amber-300 flex items-center justify-center font-black text-sm shadow flex-shrink-0">
              <Shield className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="text-sm font-black uppercase text-neutral-900 break-words">
                {t.roster.officialsCardTitle}
              </h3>
              <p className="text-[11px] text-neutral-600 font-medium">
                {t.roster.officialsCardSubtitle}
              </p>
            </div>
          </div>

          {officialsSavedNotice && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold animate-in fade-in shrink-0">
              <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />
              {t.common.saved}
            </span>
          )}
        </div>

        <form onSubmit={handleSaveOfficials} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {/* Dirigente A */}
            <div className="bg-white p-2.5 rounded-xl border border-neutral-300 shadow-sm flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-[#00008B] text-white flex items-center justify-center font-black text-sm flex-shrink-0">
                A
              </div>
              <div className="flex-1 min-w-0">
                <label className="block text-[10px] font-black uppercase text-neutral-600 mb-0.5 truncate">
                  {t.roster.officialALabel}
                </label>
                <input
                  type="text"
                  value={officialsA}
                  onChange={(e) => setOfficialsA(e.target.value)}
                  placeholder={t.roster.officialAPlaceholder}
                  className="w-full h-10 px-2 bg-neutral-50 border border-neutral-300 rounded-lg text-xs font-bold text-neutral-900 focus:bg-white focus:border-[#00008B] focus:outline-none"
                />
              </div>
            </div>

            {/* Dirigente B */}
            <div className="bg-white p-2.5 rounded-xl border border-neutral-300 shadow-sm flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-[#00008B] text-white flex items-center justify-center font-black text-sm flex-shrink-0">
                B
              </div>
              <div className="flex-1 min-w-0">
                <label className="block text-[10px] font-black uppercase text-neutral-600 mb-0.5 truncate">
                  {t.roster.officialBLabel}
                </label>
                <input
                  type="text"
                  value={officialsB}
                  onChange={(e) => setOfficialsB(e.target.value)}
                  placeholder={t.roster.officialBPlaceholder}
                  className="w-full h-10 px-2 bg-neutral-50 border border-neutral-300 rounded-lg text-xs font-bold text-neutral-900 focus:bg-white focus:border-[#00008B] focus:outline-none"
                />
              </div>
            </div>

            {/* Dirigente C */}
            <div className="bg-white p-2.5 rounded-xl border border-neutral-300 shadow-sm flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-[#00008B] text-white flex items-center justify-center font-black text-sm flex-shrink-0">
                C
              </div>
              <div className="flex-1 min-w-0">
                <label className="block text-[10px] font-black uppercase text-neutral-600 mb-0.5 truncate">
                  {t.roster.officialCLabel}
                </label>
                <input
                  type="text"
                  value={officialsC}
                  onChange={(e) => setOfficialsC(e.target.value)}
                  placeholder={t.roster.officialCPlaceholder}
                  className="w-full h-10 px-2 bg-neutral-50 border border-neutral-300 rounded-lg text-xs font-bold text-neutral-900 focus:bg-white focus:border-[#00008B] focus:outline-none"
                />
              </div>
            </div>

            {/* Dirigente D */}
            <div className="bg-white p-2.5 rounded-xl border border-neutral-300 shadow-sm flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-[#00008B] text-white flex items-center justify-center font-black text-sm flex-shrink-0">
                D
              </div>
              <div className="flex-1 min-w-0">
                <label className="block text-[10px] font-black uppercase text-neutral-600 mb-0.5 truncate">
                  {t.roster.officialDLabel}
                </label>
                <input
                  type="text"
                  value={officialsD}
                  onChange={(e) => setOfficialsD(e.target.value)}
                  placeholder={t.roster.officialDPlaceholder}
                  className="w-full h-10 px-2 bg-neutral-50 border border-neutral-300 rounded-lg text-xs font-bold text-neutral-900 focus:bg-white focus:border-[#00008B] focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#00008B] hover:bg-blue-900 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm transition-all cursor-pointer active:scale-95"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{t.roster.saveOfficialsBtn}</span>
            </button>
          </div>
        </form>
      </div>

      {/* MODALE INSERIMENTO / MODIFICA ATLETA */}
      {isPlayerModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/70 backdrop-blur-sm"
        >
          <div className="w-full max-w-md max-h-[90dvh] bg-[#F2F2F2] rounded-2xl shadow-2xl border-2 border-[#00008B] overflow-hidden flex flex-col">
            <div className="bg-[#00008B] text-white px-4 py-3 flex items-center justify-between shrink-0 border-b-2 border-amber-400">
              <h3 className="font-black text-base uppercase truncate pr-2">
                {editingPlayer ? t.roster.modalEditAthleteTitle : t.roster.modalAddAthleteTitle}
              </h3>
              <button
                type="button"
                onClick={() => setIsPlayerModalOpen(false)}
                aria-label={t.common.close}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center p-1 rounded-lg hover:bg-white/20 text-white cursor-pointer flex-shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSavePlayer} className="flex flex-col flex-1 min-h-0 overflow-hidden">
              <div className="p-4 space-y-3.5 overflow-y-auto flex-1 min-h-0">
                {quickAddedNotice && (
                  <div className="p-2.5 rounded-xl bg-emerald-100 border border-emerald-300 text-emerald-950 text-xs font-bold flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 flex-shrink-0 text-emerald-700" />
                    <span className="min-w-0 break-words">
                      {t.roster.athleteAddedToast}: {quickAddedNotice}
                    </span>
                  </div>
                )}

                {formError && (
                  <div className="p-2.5 rounded-xl bg-red-100 border border-red-300 text-red-900 text-xs font-bold flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 flex-shrink-0 text-red-600" />
                    <span className="min-w-0 break-words">{formError}</span>
                  </div>
                )}

                {/* Categoria di appartenenza (Pulsanti rapidi di selezione) */}
                <div>
                  <label className="block text-xs font-black uppercase text-neutral-800 mb-1.5">
                    {t.roster.categorySelectLabel}
                  </label>
                  <div
                    role="radiogroup"
                    aria-label={t.roster.categorySelectLabel}
                    className="grid grid-cols-1 min-[340px]:grid-cols-2 gap-2"
                  >
                    {categories.map((c) => {
                      const isSelected = formCategory === c.id;
                      const catCount = players.filter((p) => p.categoryId === c.id).length;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          role="radio"
                          aria-checked={isSelected}
                          onClick={() => setFormCategory(c.id)}
                          className={`min-h-[44px] px-2.5 py-2 rounded-xl border-2 text-left transition-all cursor-pointer flex items-center justify-between gap-1.5 min-w-0 ${
                            isSelected
                              ? 'bg-[#00008B] text-white border-amber-400 ring-2 ring-amber-300 shadow-sm'
                              : 'bg-white text-neutral-900 border-neutral-300 hover:border-blue-400'
                          }`}
                        >
                          <span className="text-xs font-black leading-tight break-words min-w-0 flex-1">
                            {c.name}
                          </span>
                          <span
                            className={`text-[10px] px-1.5 py-0.5 rounded-full font-black whitespace-nowrap shrink-0 flex items-center gap-1 ${
                              isSelected
                                ? 'bg-amber-400 text-neutral-950'
                                : 'bg-neutral-200 text-neutral-700'
                            }`}
                          >
                            {catCount}
                            {isSelected && <Check className="w-3 h-3" />}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Nome e Cognome */}
                <div>
                  <label className="block text-xs font-black uppercase text-neutral-800 mb-1">
                    {t.roster.fullNameLabel}
                  </label>
                  <input
                    ref={nameInputRef}
                    type="text"
                    required
                    placeholder={t.roster.fullNamePlaceholder}
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    className="w-full h-11 px-3 bg-white border-2 border-neutral-300 rounded-xl font-bold text-neutral-900 text-sm focus:border-[#00008B] focus:outline-none"
                  />
                </div>

                {/* Numero Maglia (0-99) */}
                <div>
                  <label className="block text-xs font-black uppercase text-neutral-800 mb-1">
                    {t.roster.jerseyNumberLabel}
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    max={99}
                    placeholder={t.roster.jerseyNumberPlaceholder}
                    value={formNumber}
                    onChange={(e) =>
                      setFormNumber(e.target.value === '' ? '' : parseInt(e.target.value, 10))
                    }
                    className="w-full h-11 px-3 bg-white border-2 border-neutral-300 rounded-xl font-black text-neutral-900 text-base focus:border-[#00008B] focus:outline-none"
                  />
                  <span className="text-[11px] text-neutral-500 font-medium block mt-1">
                    {t.roster.jerseyNumberHelp}
                  </span>
                </div>

                {/* Ruolo */}
                <div>
                  <label className="block text-xs font-black uppercase text-neutral-800 mb-1">
                    {t.roster.roleLabel}
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setFormRole('GIOCATORE')}
                      className={`min-h-[44px] px-2 rounded-xl border-2 font-black text-xs transition-all cursor-pointer ${
                        formRole === 'GIOCATORE'
                          ? 'bg-[#00008B] text-white border-blue-900 shadow'
                          : 'bg-white text-neutral-800 border-neutral-300'
                      }`}
                    >
                      {t.common.fieldPlayer.toUpperCase()}
                    </button>
                    <button
                      type="button"
                      onClick={() => setFormRole('PORTIERE')}
                      className={`min-h-[44px] px-2 rounded-xl border-2 font-black text-xs transition-all cursor-pointer ${
                        formRole === 'PORTIERE'
                          ? 'bg-emerald-700 text-white border-emerald-900 shadow'
                          : 'bg-white text-neutral-800 border-neutral-300'
                      }`}
                    >
                      {t.common.goalkeeper.toUpperCase()}
                    </button>
                  </div>
                </div>
              </div>

              {/* Footer Sticky Modal Atleta */}
              <div
                className="bg-white border-t border-neutral-300 px-4 pt-2.5 shrink-0 sticky bottom-0 space-y-2"
                style={{ paddingBottom: 'calc(0.75rem + env(safe-area-inset-bottom, 0px))' }}
              >
                {!editingPlayer && (
                  <Button3D
                    variant="success"
                    text={t.roster.saveAndAddAnotherBtn}
                    icon={<Plus className="w-4 h-4" />}
                    onClick={() => submitPlayer(true)}
                    minHeight={46}
                  />
                )}
                <div className="grid grid-cols-2 gap-2">
                  <Button3D
                    variant="secondary"
                    text={t.common.cancel}
                    onClick={() => setIsPlayerModalOpen(false)}
                    minHeight={46}
                  />
                  <Button3D
                    variant="primary"
                    type="submit"
                    text={editingPlayer ? t.roster.saveAthleteChangesBtn : t.roster.confirmAthleteBtn}
                    minHeight={46}
                  />
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODALE CATEGORIA */}
      {isCategoryModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
        >
          <div className="w-full max-w-sm max-h-[90dvh] bg-[#F2F2F2] rounded-2xl shadow-2xl border-2 border-[#00008B] overflow-y-auto flex flex-col">
            <div className="bg-[#00008B] text-white px-4 py-3 flex items-center justify-between">
              <h3 className="font-black text-base uppercase">
                {editingCategory ? t.roster.modalEditCategoryTitle : t.roster.modalNewCategoryTitle}
              </h3>
              <button
                type="button"
                onClick={() => setIsCategoryModalOpen(false)}
                aria-label={t.common.close}
                className="w-11 h-11 flex items-center justify-center p-1 rounded-lg hover:bg-white/20 text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveCategory} className="p-4 space-y-3.5">
              {categoryError && (
                <div className="p-2.5 rounded-xl bg-red-100 border border-red-300 text-red-900 text-xs font-bold">
                  {categoryError}
                </div>
              )}

              <div>
                <label className="block text-xs font-black uppercase text-neutral-800 mb-1">
                  {t.roster.categoryNameLabel}
                </label>
                <input
                  type="text"
                  required
                  placeholder={t.roster.categoryNamePlaceholder}
                  value={categoryNameInput}
                  onChange={(e) => setCategoryNameInput(e.target.value)}
                  className="w-full h-11 px-3 bg-white border-2 border-neutral-300 rounded-xl font-bold text-neutral-900 text-sm focus:border-[#00008B] focus:outline-none"
                />
              </div>

              <div className="pt-2 flex gap-2">
                <Button3D
                  variant="secondary"
                  text={t.common.cancel}
                  onClick={() => setIsCategoryModalOpen(false)}
                  minHeight={46}
                />
                <Button3D
                  variant="primary"
                  type="submit"
                  text={t.roster.saveCategoryBtn}
                  minHeight={46}
                />
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DIALOG CONFERMA ELIMINAZIONE */}
      {deleteConfirm && (
        <div
          role="alertdialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
        >
          <div className="w-full max-w-sm max-h-[90dvh] bg-[#F2F2F2] rounded-2xl shadow-2xl border-2 border-red-600 overflow-y-auto flex flex-col p-4 space-y-3">
            <div className="flex items-center gap-2 text-red-600">
              <AlertCircle className="w-6 h-6 flex-shrink-0" />
              <h3 className="font-black text-base uppercase text-neutral-900">
                {deleteConfirm.title}
              </h3>
            </div>

            <p className="text-xs text-neutral-700 font-medium">
              {deleteConfirm.message}
            </p>

            <div className="pt-2 flex gap-2">
              <Button3D
                variant="secondary"
                text={t.common.cancel}
                onClick={() => setDeleteConfirm(null)}
                minHeight={44}
              />
              <Button3D
                variant="destructive"
                text={t.common.confirm}
                onClick={executeDelete}
                minHeight={44}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
