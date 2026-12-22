import { useEffect, useState, type FormEvent } from 'react';
import { Check, Crown, ExternalLink, KeyRound, ShieldCheck, X } from 'lucide-react';
import { getCheckoutUrlForLocale, PRICING } from '../config/monetization';
import { UI_COPY } from '../data/i18n';
import { validateLicenseKey } from '../lib/license';
import type { LicenseRecord, Locale } from '../types/studio';

interface UpgradeModalProps {
  open: boolean;
  locale: Locale;
  license: LicenseRecord | null;
  onClose: () => void;
  onLicenseActivated: (record: LicenseRecord) => void;
  onLicenseDeactivated: () => void;
}

export function UpgradeModal({
  open,
  locale,
  license,
  onClose,
  onLicenseActivated,
  onLicenseDeactivated,
}: UpgradeModalProps) {
  const t = UI_COPY[locale];
  const price = locale === 'ko' ? PRICING.krw : PRICING.usd;
  const checkoutUrl = getCheckoutUrlForLocale(locale);
  const [keyInput, setKeyInput] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [verifying, setVerifying] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setVerifying(true);
    const result = await validateLicenseKey(keyInput);
    setVerifying(false);
    if (!result.ok) {
      setErrorMsg(t.licenseErrors[result.errorCode]);
      return;
    }
    setKeyInput('');
    onLicenseActivated(result.license);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="upgrade-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-white/[0.12] bg-[#111520] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close modal"
          className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="mb-4 flex items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/15 px-2.5 py-1 font-mono text-[10px] font-extrabold text-amber-300">
            <Crown className="h-3 w-3" />
            {t.upgradeBadge}
          </span>
        </div>

        <h2 id="upgrade-modal-title" className="text-xl font-extrabold text-white">
          {t.upgradeTitle}
        </h2>
        <p className="mt-1 text-sm text-slate-300">{t.upgradeSubtitle}</p>

        {/* Price Box */}
        <div className="mt-4 rounded-xl border border-emerald-500/30 bg-emerald-500/[0.06] p-4">
          <div className="flex items-baseline gap-2.5">
            <span className="text-3xl font-black tracking-tight text-white">{price.formattedPrice}</span>
            <span className="text-sm font-semibold text-slate-400 line-through">{price.formattedAnchor}</span>
          </div>
          <p className="mt-1 text-xs font-medium text-emerald-300">{t.oneTimeLabel}</p>

          <ul className="mt-3 space-y-1.5">
            {t.featureCompare.map((item) => (
              <li key={item.label} className="flex items-start gap-2 text-xs text-slate-200">
                <Check
                  className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${item.pro ? 'text-emerald-400' : 'text-slate-600'}`}
                />
                <span>{item.label}</span>
              </li>
            ))}
          </ul>

          {checkoutUrl ? (
            <a
              href={checkoutUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-400 to-teal-400 py-3 text-sm font-extrabold text-[#090B10] shadow-lg shadow-emerald-500/20 transition hover:brightness-110"
            >
              <span>{t.buyNowCta}</span>
              <ExternalLink className="h-4 w-4" />
            </a>
          ) : (
            <p className="mt-4 rounded-lg border border-amber-500/25 bg-amber-500/10 p-3 text-xs leading-relaxed text-amber-200">
              {t.checkoutPendingNote}
            </p>
          )}
        </div>

        {/* License Activation */}
        <div className="mt-5 border-t border-white/[0.08] pt-4">
          {license ? (
            <div className="space-y-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5">
              <div className="flex items-center gap-2 text-xs font-bold text-emerald-300">
                <ShieldCheck className="h-4 w-4" />
                <span>{t.licenseActiveMsg}</span>
              </div>
              <div className="font-mono text-[11px] text-slate-300">
                Plan: {license.plan.toUpperCase()}
                {license.emailHint ? ` · ${license.emailHint}` : ''}
              </div>
              <button
                type="button"
                onClick={onLicenseDeactivated}
                className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-500/20"
              >
                {t.licenseDeactivateBtn}
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-2.5">
              <label className="flex items-center gap-1.5 text-xs font-bold text-slate-200">
                <KeyRound className="h-3.5 w-3.5 text-emerald-400" />
                <span>{t.licenseSectionTitle}</span>
              </label>
              <input
                type="text"
                value={keyInput}
                onChange={(e) => {
                  setKeyInput(e.target.value);
                  if (errorMsg) setErrorMsg('');
                }}
                placeholder={t.licensePlaceholder}
                className="studio-input font-mono text-xs"
              />
              {errorMsg && (
                <p role="alert" className="text-xs font-medium text-rose-300">
                  {errorMsg}
                </p>
              )}
              <button
                type="submit"
                disabled={verifying}
                className="w-full rounded-xl border border-white/15 bg-white/10 py-2.5 text-xs font-bold text-white transition hover:bg-white/20 disabled:opacity-50"
              >
                {verifying ? '...' : t.licenseVerifyBtn}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
