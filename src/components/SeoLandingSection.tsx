import { Check, Minus, ShieldCheck, Zap } from 'lucide-react';
import { PRICING } from '../config/monetization';
import { UI_COPY } from '../data/i18n';
import type { Locale } from '../types/studio';

interface SeoLandingSectionProps {
  locale: Locale;
  onOpenUpgrade: () => void;
}

export function SeoLandingSection({ locale, onOpenUpgrade }: SeoLandingSectionProps) {
  const t = UI_COPY[locale];
  const price = locale === 'ko' ? PRICING.krw : PRICING.usd;

  return (
    <div className="mx-auto mt-10 max-w-[1200px] space-y-12 px-4 pb-16 sm:px-6">
      {/* Value & Privacy */}
      <section className="grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-white/[0.08] bg-[#111520] p-6">
          <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
            <Zap className="h-5 w-5" />
          </div>
          <h2 className="text-lg font-extrabold text-white">{t.seoHeading}</h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-300">{t.seoSubheading}</p>
        </div>

        <div className="rounded-2xl border border-white/[0.08] bg-[#111520] p-6">
          <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500/15 text-sky-400">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <h2 className="text-lg font-extrabold text-white">{t.privacyTitle}</h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-300">{t.privacyDesc}</p>
        </div>
      </section>

      {/* Free vs Pro Table */}
      <section className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#111520]">
        <div className="flex flex-col items-start justify-between gap-3 border-b border-white/[0.08] px-6 py-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-base font-extrabold text-white">Free vs Pro Lifetime</h2>
            <p className="text-xs text-slate-400">{t.oneTimeLabel}</p>
          </div>
          <button
            type="button"
            onClick={onOpenUpgrade}
            className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-extrabold text-[#090B10] transition hover:brightness-110"
          >
            {price.formattedPrice} · {t.upgradeBtn}
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-white/[0.06] text-slate-400">
                <th className="px-6 py-3 font-semibold">Feature</th>
                <th className="px-4 py-3 text-center font-semibold">Free</th>
                <th className="px-4 py-3 text-center font-semibold text-emerald-300">Pro</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {t.featureCompare.map((row) => (
                <tr key={row.label}>
                  <td className="px-6 py-3 text-slate-200">{row.label}</td>
                  <td className="px-4 py-3 text-center">
                    {row.free ? (
                      <Check className="mx-auto h-4 w-4 text-emerald-400" />
                    ) : (
                      <Minus className="mx-auto h-4 w-4 text-slate-600" />
                    )}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <Check className="mx-auto h-4 w-4 text-emerald-400" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* FAQ */}
      <section className="space-y-3">
        <h2 className="text-lg font-extrabold text-white">{t.faqTitle}</h2>
        <div className="grid gap-3 md:grid-cols-2">
          {t.faqs.map((faq) => (
            <details
              key={faq.q}
              className="group rounded-xl border border-white/[0.08] bg-[#111520] p-4"
            >
              <summary className="cursor-pointer list-none text-sm font-bold text-slate-100">
                {faq.q}
              </summary>
              <p className="mt-2 text-xs leading-relaxed text-slate-300">{faq.a}</p>
            </details>
          ))}
        </div>
      </section>

      <footer className="border-t border-white/[0.08] pt-6 text-center text-xs text-slate-500">
        {t.footerNote}
      </footer>
    </div>
  );
}
