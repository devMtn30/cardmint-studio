import { Crown, Globe, Layers, Link2, MonitorSmartphone, Quote, Sparkles, Type } from 'lucide-react';
import { MODE_LABELS, UI_COPY } from '../data/i18n';
import type { Locale, StudioMode } from '../types/studio';

interface TopBarProps {
  mode: StudioMode;
  locale: Locale;
  isPro: boolean;
  onModeChange: (mode: StudioMode) => void;
  onLocaleToggle: () => void;
  onShare: () => void;
  onOpenUpgrade: () => void;
}

const MODE_ICONS: Record<StudioMode, typeof Layers> = {
  carousel: Layers,
  quote: Quote,
  mockup: MonitorSmartphone,
  thumbnail: Type,
};

const MODES: StudioMode[] = ['carousel', 'quote', 'mockup', 'thumbnail'];

export function TopBar({
  mode,
  locale,
  isPro,
  onModeChange,
  onLocaleToggle,
  onShare,
  onOpenUpgrade,
}: TopBarProps) {
  const t = UI_COPY[locale];

  return (
    <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#090B10]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-2 px-3 py-2.5 sm:px-5">
        {/* Brand */}
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-teal-600 shadow-lg shadow-emerald-500/20">
            <Sparkles className="h-5 w-5 text-[#090B10]" strokeWidth={2.4} />
          </div>
          <div className="min-w-0 leading-tight">
            <div className="flex items-center gap-1.5">
              <span className="truncate text-sm font-extrabold tracking-tight text-white sm:text-base">
                CardMint
              </span>
              <span className="hidden rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-emerald-300 sm:inline-block">
                Studio
              </span>
            </div>
            <p className="hidden truncate text-[11px] text-slate-400 lg:block">{t.tagline}</p>
          </div>
        </div>

        {/* Center Mode Switcher (Desktop) */}
        <nav
          aria-label="Studio modes"
          className="hidden items-center gap-1 rounded-xl border border-white/[0.08] bg-[#111520] p-1 md:flex"
        >
          {MODES.map((m) => {
            const Icon = MODE_ICONS[m];
            const active = m === mode;
            return (
              <button
                key={m}
                type="button"
                onClick={() => onModeChange(m)}
                aria-pressed={active}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? 'bg-emerald-500 text-[#090B10] shadow-sm'
                    : 'text-slate-300 hover:bg-white/[0.06] hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{MODE_LABELS[locale][m]}</span>
              </button>
            );
          })}
        </nav>

        {/* Actions */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={onLocaleToggle}
            aria-label="Switch language"
            className="flex h-9 items-center gap-1 rounded-lg border border-white/[0.1] bg-[#111520] px-2.5 text-xs font-bold text-slate-200 transition hover:border-white/25 hover:text-white"
          >
            <Globe className="h-3.5 w-3.5 text-emerald-400" />
            <span>{locale === 'ko' ? 'KO' : 'EN'}</span>
          </button>

          <button
            type="button"
            onClick={onShare}
            className="flex h-9 items-center gap-1.5 rounded-lg border border-white/[0.1] bg-[#111520] px-2.5 text-xs font-semibold text-slate-200 transition hover:border-white/25 hover:text-white sm:px-3"
          >
            <Link2 className="h-3.5 w-3.5 text-slate-300" />
            <span className="hidden sm:inline">{t.shareBtn}</span>
          </button>

          <button
            type="button"
            onClick={onOpenUpgrade}
            className={`flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-extrabold transition ${
              isPro
                ? 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                : 'bg-gradient-to-r from-emerald-400 to-teal-400 text-[#090B10] shadow-lg shadow-emerald-500/20 hover:brightness-110'
            }`}
          >
            <Crown className="h-3.5 w-3.5" />
            <span>{isPro ? t.proActiveBadge : t.upgradeBtn}</span>
          </button>
        </div>
      </div>

      {/* Mobile Mode Switcher */}
      <nav
        aria-label="Studio modes mobile"
        className="grid grid-cols-4 gap-1 border-t border-white/[0.06] bg-[#0C1018] px-2 py-1.5 md:hidden"
      >
        {MODES.map((m) => {
          const Icon = MODE_ICONS[m];
          const active = m === mode;
          return (
            <button
              key={m}
              type="button"
              onClick={() => onModeChange(m)}
              aria-pressed={active}
              className={`flex flex-col items-center justify-center gap-0.5 rounded-lg py-1.5 text-[11px] font-semibold transition ${
                active ? 'bg-emerald-500 text-[#090B10]' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span className="truncate">{MODE_LABELS[locale][m]}</span>
            </button>
          );
        })}
      </nav>
    </header>
  );
}
