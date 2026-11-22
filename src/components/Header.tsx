/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Shield, Activity, Globe, Building2 } from 'lucide-react';
import { useI18n } from '../i18n';
import { ClubInfo } from '../types/scout';
import { PWAInstallButton } from './PWAInstallButton';

interface HeaderProps {
  title?: string;
  subtitle?: string;
  rightAction?: React.ReactNode;
  onOpenPrivacyModal?: () => void;
  clubInfo?: ClubInfo;
  onOpenClubModal?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  title,
  subtitle,
  rightAction,
  onOpenPrivacyModal,
  clubInfo,
  onOpenClubModal,
}) => {
  const { locale, toggleLocale, t } = useI18n();

  const displayTitle = title || t.common.appName;

  return (
    <header
      className="sticky top-0 z-40 bg-[#00008B] text-white shadow-md"
      style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}
    >
      <div className="max-w-4xl mx-auto px-2.5 sm:px-4 py-2 flex items-center justify-between gap-1.5 sm:gap-3">
        {/* Logo & Titolo */}
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-white/10 flex items-center justify-center border border-white/20 shadow-inner flex-shrink-0 overflow-hidden">
            {clubInfo?.logoUrl ? (
              <img
                src={clubInfo.logoUrl}
                alt={clubInfo.name || t.club.logoAltFallback}
                className="w-full h-full object-contain p-0.5"
              />
            ) : (
              <Shield className="w-5 h-5 sm:w-6 sm:h-6 text-amber-300 fill-amber-300/20" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 flex-nowrap">
              <h1 className="text-[13px] min-[360px]:text-sm sm:text-lg font-black tracking-normal min-[360px]:tracking-wide sm:tracking-wider text-white uppercase whitespace-nowrap flex-shrink-0">
                {displayTitle}
              </h1>
              <span className="hidden sm:inline-flex items-center px-1.5 py-0.2 rounded text-[10px] font-bold bg-white/15 text-white flex-shrink-0">
                v1.3.0 (2026) PWA
              </span>
            </div>
            {subtitle ? (
              <p className="text-[11px] sm:text-xs text-white/85 truncate font-medium">{subtitle}</p>
            ) : clubInfo?.name && clubInfo.name !== t.common.appName ? (
              <p className="text-[10px] sm:text-[11px] text-amber-200 flex items-center gap-1 font-bold truncate">
                <Building2 className="w-3 h-3 text-amber-300 flex-shrink-0" />
                {clubInfo.name} {clubInfo.city ? `• ${clubInfo.city}` : (clubInfo.codeFIGH ? `• FIGH: ${clubInfo.codeFIGH}` : '')}
              </p>
            ) : (
              <p className="text-[10px] sm:text-[11px] text-white/70 flex items-center gap-1 font-medium truncate">
                <Activity className="w-3 h-3 text-emerald-400 flex-shrink-0" />
                {t.header.officialSubtitle}
              </p>
            )}
          </div>
        </div>

        {/* Azioni a destra: PWA Install + Dati Società + Selettore Lingua + Sicurezza & Privacy */}
        <div className="flex items-center gap-1.5 flex-shrink-0">
          {/* Pulsante Installazione PWA */}
          <PWAInstallButton variant="header" />

          {/* Pulsante Dati Società */}
          {onOpenClubModal && (
            <button
              type="button"
              onClick={onOpenClubModal}
              title={t.header.clubBtnAria}
              aria-label={t.header.clubBtnAria}
              className="min-h-[44px] min-w-[44px] px-2 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/25 flex items-center justify-center gap-1 text-[11px] font-bold text-white transition-all cursor-pointer shadow-sm active:scale-95"
            >
              <Building2 className="w-3.5 h-3.5 text-amber-300 flex-shrink-0" />
              <span className="hidden sm:inline">{t.header.clubBtn}</span>
            </button>
          )}

          {/* Pulsante Selettore Lingua (IT / EN) */}
          <button
            type="button"
            onClick={toggleLocale}
            title={t.header.languageToggleAria}
            aria-label={t.header.languageToggleAria}
            className="min-h-[44px] min-w-[44px] px-2 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/25 flex items-center justify-center gap-1 text-[11px] font-bold text-white transition-all cursor-pointer shadow-sm active:scale-95"
          >
            <Globe className="w-3.5 h-3.5 text-amber-300 flex-shrink-0" />
            <span className="uppercase tracking-wider font-extrabold">{locale.toUpperCase()}</span>
          </button>

          {onOpenPrivacyModal && (
            <button
              type="button"
              onClick={onOpenPrivacyModal}
              title={t.header.securityRightsAria}
              aria-label={t.header.securityRightsAria}
              className="min-h-[44px] min-w-[44px] px-2 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/25 flex items-center justify-center gap-1 text-[11px] font-bold text-white transition-all cursor-pointer shadow-sm active:scale-95"
            >
              <Shield className="w-3.5 h-3.5 text-emerald-400 fill-emerald-400/30 flex-shrink-0" />
              <span className="hidden sm:inline">{t.header.securityRightsBtn}</span>
            </button>
          )}
          {rightAction}
        </div>
      </div>

      {/* Fascia Tricolore sul bordo inferiore (6px di altezza, 3 segmenti uguali) */}
      <div className="h-[6px] w-full flex">
        <div className="w-1/3 h-full bg-[#008C45]" aria-hidden="true" />
        <div className="w-1/3 h-full bg-[#F4F5F0]" aria-hidden="true" />
        <div className="w-1/3 h-full bg-[#CD212A]" aria-hidden="true" />
      </div>
    </header>
  );
};
