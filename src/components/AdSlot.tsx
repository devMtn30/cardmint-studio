import { useEffect } from 'react';
import { Sparkles } from 'lucide-react';
import { getMonetizationConfig } from '../config/monetization';
import { UI_COPY } from '../data/i18n';
import type { Locale } from '../types/studio';

interface AdSlotProps {
  locale: Locale;
  isPro: boolean;
  onOpenUpgrade: () => void;
}

declare global {
  interface Window {
    adsbygoogle?: unknown[];
  }
}

export function AdSlot({ locale, isPro, onOpenUpgrade }: AdSlotProps) {
  const config = getMonetizationConfig();
  const t = UI_COPY[locale];
  const adsenseEnabled =
    !isPro &&
    config.adProvider === 'adsense' &&
    Boolean(config.adsenseClientId) &&
    Boolean(config.adsenseSlotMain);

  useEffect(() => {
    if (!adsenseEnabled) return;
    const scriptId = 'cardmint-adsense-script';
    if (!document.getElementById(scriptId)) {
      const script = document.createElement('script');
      script.id = scriptId;
      script.async = true;
      script.crossOrigin = 'anonymous';
      script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(config.adsenseClientId)}`;
      document.head.appendChild(script);
    }
    try {
      window.adsbygoogle = window.adsbygoogle || [];
      window.adsbygoogle.push({});
    } catch {
      // Ignore ad blocker or uninitialized push errors
    }
  }, [adsenseEnabled, config.adsenseClientId]);

  if (isPro) return null;

  if (adsenseEnabled) {
    return (
      <div className="mx-auto my-4 max-w-[1600px] px-3 sm:px-5" aria-label="Advertisement">
        <div className="overflow-hidden rounded-xl border border-white/[0.06] bg-[#111520] p-2 text-center">
          <ins
            className="adsbygoogle block"
            style={{ display: 'block' }}
            data-ad-client={config.adsenseClientId}
            data-ad-slot={config.adsenseSlotMain}
            data-ad-format="auto"
            data-full-width-responsive="true"
          />
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto my-3 max-w-[1600px] px-3 sm:px-5">
      <div className="flex flex-col items-start justify-between gap-2 rounded-xl border border-emerald-500/20 bg-gradient-to-r from-emerald-500/[0.08] via-[#111520] to-teal-500/[0.08] px-4 py-2.5 sm:flex-row sm:items-center">
        <div className="flex items-center gap-2 text-xs text-slate-200">
          <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-emerald-500/20 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-300">
            <Sparkles className="h-3 w-3" />
            {t.houseTipBadge}
          </span>
          <span>{t.houseTipText}</span>
        </div>
        <button
          type="button"
          onClick={onOpenUpgrade}
          className="shrink-0 rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-200 transition hover:bg-emerald-500/25"
        >
          {t.houseTipCta}
        </button>
      </div>
    </div>
  );
}
