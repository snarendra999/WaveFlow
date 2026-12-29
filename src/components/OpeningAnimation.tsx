import { useEffect } from 'react';
import { useI18n } from '../i18n';
import { themeTokens } from '../theme/tokens';

interface OpeningAnimationProps {
  onComplete: () => void;
}

export function OpeningAnimation({ onComplete }: OpeningAnimationProps) {
  const { t } = useI18n();

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const duration = prefersReduced ? 500 : 2000;
    const timer = window.setTimeout(onComplete, duration);
    return () => window.clearTimeout(timer);
  }, [onComplete]);

  return (
    <div
      role="region"
      aria-label={t.app.name}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center px-6 text-white"
      style={{ backgroundColor: themeTokens.colors.indigoDeep }}
    >
      {/* Weave Loom Visual */}
      <div className="relative mb-8 h-36 w-36 overflow-hidden rounded-3xl border-2 border-indigo-400/30 bg-indigo-950/60 p-4 shadow-2xl">
        {/* Vertical warp threads */}
        <div className="animate-warp absolute inset-4 flex justify-between px-2">
          <span className="h-full w-2.5 rounded-full bg-indigo-400/70" />
          <span className="h-full w-2.5 rounded-full bg-indigo-400/70" />
          <span className="h-full w-2.5 rounded-full bg-indigo-400/70" />
          <span className="h-full w-2.5 rounded-full bg-indigo-400/70" />
        </div>
        {/* Horizontal weft threads */}
        <div className="relative flex h-full flex-col justify-between py-2">
          <span
            className="animate-weft h-3.5 w-full rounded-full"
            style={{ backgroundColor: themeTokens.colors.turmericGold }}
          />
          <span
            className="animate-weft h-3.5 w-full rounded-full"
            style={{
              backgroundColor: themeTokens.colors.cyanAccent,
              animationDelay: '150ms',
            }}
          />
          <span
            className="animate-weft h-3.5 w-full rounded-full"
            style={{
              backgroundColor: themeTokens.colors.turmericGold,
              animationDelay: '300ms',
            }}
          />
        </div>
      </div>

      {/* Bilingual Branding */}
      <h1 className="text-4xl font-bold tracking-tight text-white">
        Weave <span className="text-amber-400">•</span> వీవ్
      </h1>
      <p className="mt-2 text-base text-indigo-200">
        {t.app.tagline}
      </p>

      <button
        type="button"
        onClick={onComplete}
        className="touch-target mt-10 rounded-xl border border-white/30 bg-white/10 px-6 py-3 text-base font-semibold text-white transition hover:bg-white/20 focus:outline-none focus:ring-2 focus:ring-amber-400"
      >
        {t.app.skip}
      </button>
    </div>
  );
}
