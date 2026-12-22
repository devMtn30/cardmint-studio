import { Lock } from 'lucide-react';
import { UI_COPY } from '../data/i18n';
import { getBackgroundById, getTemplatesByMode } from '../data/presets';
import type { Locale, StudioMode, TemplatePreset } from '../types/studio';

interface TemplatePickerProps {
  mode: StudioMode;
  locale: Locale;
  activeTemplateId: string;
  isPro: boolean;
  onSelectTemplate: (template: TemplatePreset) => void;
}

export function TemplatePicker({
  mode,
  locale,
  activeTemplateId,
  isPro,
  onSelectTemplate,
}: TemplatePickerProps) {
  const t = UI_COPY[locale];
  const templates = getTemplatesByMode(mode);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
          {t.templatesTitle}
        </span>
        <span className="font-mono text-[10px] text-slate-500">{templates.length}</span>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {templates.map((tpl) => {
          const bg = getBackgroundById(tpl.backgroundId);
          const selected = tpl.id === activeTemplateId;
          const locked = tpl.isPro && !isPro;
          return (
            <button
              key={tpl.id}
              type="button"
              onClick={() => onSelectTemplate(tpl)}
              title={locale === 'ko' ? tpl.descriptionKo : tpl.descriptionEn}
              className={`group relative overflow-hidden rounded-xl border p-2 text-left transition ${
                selected
                  ? 'border-emerald-400 bg-emerald-500/10 ring-1 ring-emerald-400/50'
                  : 'border-white/[0.08] bg-[#141926] hover:border-white/25'
              }`}
            >
              <div
                className="mb-1.5 flex h-10 items-end justify-between rounded-lg p-1.5"
                style={{
                  background: `linear-gradient(${bg.angleDeg}deg, ${bg.stops[0]}, ${bg.stops[1]})`,
                }}
              >
                <span
                  className="h-1.5 w-6 rounded-full"
                  style={{ backgroundColor: tpl.accentColor }}
                />
                {tpl.isPro ? (
                  <span className="flex items-center gap-0.5 rounded bg-amber-400/95 px-1 py-0.5 font-mono text-[8px] font-extrabold text-[#090B10]">
                    {locked && <Lock className="h-2 w-2" />}
                    {t.proTag}
                  </span>
                ) : (
                  <span className="rounded bg-black/50 px-1 py-0.5 font-mono text-[8px] font-bold text-slate-200">
                    {t.freeTag}
                  </span>
                )}
              </div>
              <p className="truncate text-[11px] font-semibold text-slate-100">
                {locale === 'ko' ? tpl.nameKo : tpl.nameEn}
              </p>
            </button>
          );
        })}
      </div>
    </div>
  );
}
