import { ArrowLeft, Languages, ShieldCheck, Trash2 } from 'lucide-react';
import { useI18n } from '../i18n';
import { themeTokens } from '../theme/tokens';

export type LegalPageKind = 'privacy' | 'delete-account';

const SUPPORT_EMAIL = 'narendrasaka948@gmail.com';
const EFFECTIVE_DATE = '2026-12-30';

interface LegalPagesProps {
  kind: LegalPageKind;
}

export function LegalPages({ kind }: LegalPagesProps) {
  const { lang, toggleLang } = useI18n();
  const isTe = lang === 'te';

  const goHome = () => {
    window.location.assign('/');
  };

  return (
    <div className="min-h-screen bg-[var(--weave-bg)] text-[var(--weave-text)]">
      <header
        className="sticky top-0 z-20 border-b border-indigo-900/40 text-white shadow-sm"
        style={{ backgroundColor: themeTokens.colors.indigoDeep }}
      >
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-2 px-4 py-3">
          <button
            type="button"
            onClick={goHome}
            className="touch-target inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-3 py-2 text-sm font-semibold text-white transition hover:bg-white/20"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>{isTe ? 'యాప్‌కు తిరిగి వెళ్ళండి' : 'Back to Weave'}</span>
          </button>

          <button
            type="button"
            onClick={toggleLang}
            className="touch-target inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-3 py-2 text-sm font-semibold text-amber-300 transition hover:bg-white/20"
          >
            <Languages className="h-4 w-4" aria-hidden="true" />
            <span>{isTe ? 'English' : 'తెలుగు'}</span>
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-6">
        {kind === 'privacy' ? (
          <article className="space-y-5 rounded-2xl border border-[var(--weave-border)] bg-[var(--weave-surface)] p-5 shadow-sm sm:p-6">
            <div className="flex items-start gap-3">
              <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-100 text-indigo-900 dark:bg-indigo-950 dark:text-amber-300">
                <ShieldCheck className="h-6 w-6" aria-hidden="true" />
              </span>
              <div>
                <h1 className="text-2xl font-extrabold">
                  {isTe
                    ? 'గోప్యతా విధానం (Privacy Policy)'
                    : 'Privacy Policy — Weave (Power Loom Notebook)'}
                </h1>
                <p className="text-xs text-[var(--weave-text-muted)]">
                  {isTe ? `అమలు తేదీ: ${EFFECTIVE_DATE}` : `Effective Date: ${EFFECTIVE_DATE}`}
                </p>
              </div>
            </div>

            <section className="space-y-2 text-sm leading-relaxed">
              <h2 className="text-base font-bold">
                {isTe ? '1. మేము సేకరించే సమాచారం' : '1. Information We Collect'}
              </h2>
              <p>
                {isTe
                  ? 'వీవ్ (Weave) మీ పవర్ లూమ్ యూనిట్ ఖాతా పుస్తకాన్ని డిజిటల్‌గా నిర్వహించడానికి మీరు స్వయంగా నమోదు చేసే సమాచారాన్ని మాత్రమే సేకరిస్తుంది:'
                  : 'Weave stores only the information you or your organization members enter to run your power loom notebook:'}
              </p>
              <ul className="list-disc space-y-1 pl-5">
                <li>
                  {isTe
                    ? 'ఖాతా & సంస్థ వివరాలు: సంస్థ పేరు, ఇన్వైట్ కోడ్, యూజర్‌నేమ్, ఎన్‌క్రిప్ట్ చేసిన (scrypt) పాస్‌వర్డ్ మరియు ఐచ్ఛిక Gmail చిరునామా.'
                    : 'Account & Organization: Organization name, invite code, username, salted scrypt-hashed password, role (Owner/Helper), and optional Gmail address.'}
                </li>
                <li>
                  {isTe
                    ? 'వ్యాపార రికార్డులు: మగ్గాలు, కార్మికుల వివరాలు (పేరు, ఐచ్ఛిక ఫోన్ నంబర్, ఊరు, గమనికలు), రోజువారీ చీరల లెక్క, వార్ప్‌లు, వ్యాపారి పాస్‌బుక్, వారపు కూలీలు, ఖర్చులు, కొనవలసినవి, బ్యాంక్ లోన్లు/EMI లు మరియు కార్యాచరణ లాగ్.'
                    : 'Unit Records: Looms, weaver profiles (name, optional phone, village, notes), daily saree counts, warps, buyer passbook, weekly wages, expenses, to-buy items, bank loans/EMIs, and activity logs.'}
                </li>
              </ul>
            </section>

            <section className="space-y-2 text-sm leading-relaxed">
              <h2 className="text-base font-bold">
                {isTe ? '2. డేటాను ఎలా ఉపయోగిస్తాము & సురక్షితం చేస్తాము' : '2. How We Use & Protect Data'}
              </h2>
              <ul className="list-disc space-y-1 pl-5">
                <li>
                  {isTe
                    ? 'మీ యూనిట్ డేటా మీ సంస్థ (unit_id) కు మాత్రమే పరిమితం చేయబడింది. వేరే సంస్థలు మీ వివరాలను చూడలేవు.'
                    : 'Strict organization isolation: every API read and write is scoped to your authenticated organization (unit_id). Other organizations cannot view or modify your records.'}
                </li>
                <li>
                  {isTe
                    ? 'ప్రకటనలు లేవు. మీ డేటాను మేము ఎవరికీ విక్రయించము లేదా మూడవ పక్ష మార్కెటింగ్ కోసం పంచుకోము.'
                    : 'No ads, no data selling, and no third-party advertising trackers.'}
                </li>
                <li>
                  {isTe
                    ? 'లాగిన్ సెషన్ కోసం HttpOnly సురక్షిత కుకీ మాత్రమే ఉపయోగిస్తాము. ఆఫ్‌లైన్‌లో పనిచేయడానికి మీ ఫోన్‌లో IndexedDB మరియు localStorage కాపీలు సేవ్ అవుతాయి.'
                    : 'Session security uses an HMAC-signed HttpOnly cookie. Local IndexedDB and localStorage caches are used strictly for offline support on your device.'}
                </li>
                <li>
                  {isTe
                    ? 'డేటా సింగపూర్ (sin1) రీజియన్‌లో HTTPS ద్వారా ఎన్‌క్రిప్ట్ చేసి నిల్వ చేయబడుతుంది (Neon Postgres & Vercel).'
                    : 'Data is transmitted over HTTPS and stored in cloud infrastructure hosted in Singapore (sin1) on Neon Postgres and Vercel serverless infrastructure.'}
                </li>
              </ul>
            </section>

            <section className="space-y-2 text-sm leading-relaxed">
              <h2 className="text-base font-bold">
                {isTe ? '3. ఆఫ్‌లైన్ లోకల్ క్యాష్' : '3. Local Offline Cache'}
              </h2>
              <p>
                {isTe
                  ? 'మీరు ఆఫ్‌లైన్‌లో నమోదు చేసిన మార్పులు నెట్ వచ్చే వరకు మీ ఫోన్‌లోనే సురక్షితంగా నిల్వ చేయబడి, ఆ తర్వాత సింక్ అవుతాయి.'
                  : 'Offline edits are temporarily stored inside your browser until your device reconnects and syncs them securely.'}
              </p>
            </section>

            <section className="space-y-2 text-sm leading-relaxed">
              <h2 className="text-base font-bold">
                {isTe ? '4. మీ హక్కులు & డేటా తొలగింపు' : '4. Your Rights & Data Deletion'}
              </h2>
              <p>
                {isTe
                  ? 'మీరు ఎప్పుడైనా యాప్ లోని "CSV డౌన్‌లోడ్" ద్వారా మీ పూర్తి డేటా బ్యాకప్ తీసుకోవచ్చు. శాశ్వత ఖాతా లేదా సంస్థ డేటా తొలగింపు కోసం '
                  : 'You can export all your records anytime using Export CSV inside the app. To request permanent deletion of your account or organization data, visit '}
                <a
                  href="/delete-account"
                  className="font-bold text-indigo-700 underline dark:text-amber-400"
                >
                  /delete-account
                </a>
                .
              </p>
            </section>

            <section className="space-y-2 text-sm leading-relaxed">
              <h2 className="text-base font-bold">
                {isTe ? '5. సంప్రదించండి' : '5. Contact Us'}
              </h2>
              <p>
                {isTe ? 'ఈ విధానంపై ప్రశ్నలకు ఇమెయిల్ చేయండి: ' : 'For privacy questions or support, email: '}
                <a
                  href={`mailto:${SUPPORT_EMAIL}`}
                  className="font-bold text-indigo-700 underline dark:text-amber-400"
                >
                  {SUPPORT_EMAIL}
                </a>
              </p>
            </section>
          </article>
        ) : (
          <article className="space-y-5 rounded-2xl border border-[var(--weave-border)] bg-[var(--weave-surface)] p-5 shadow-sm sm:p-6">
            <div className="flex items-start gap-3">
              <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300">
                <Trash2 className="h-6 w-6" aria-hidden="true" />
              </span>
              <div>
                <h1 className="text-2xl font-extrabold">
                  {isTe
                    ? 'ఖాతా & డేటా తొలగింపు'
                    : 'Account & Data Deletion Request'}
                </h1>
                <p className="text-xs text-[var(--weave-text-muted)]">
                  {isTe ? 'వీవ్ (Weave) — పవర్ లూమ్ ఖాతా' : 'Weave — Power Loom Notebook'}
                </p>
              </div>
            </div>

            <section className="space-y-2 text-sm leading-relaxed">
              <h2 className="text-base font-bold">
                {isTe ? '1. యాప్‌లో ఒక నమోదును తొలగించడం' : '1. Deleting Individual Entries Inside the App'}
              </h2>
              <p>
                {isTe
                  ? 'రోజువారీ లెక్కలు, వ్యాపారి నమోదులు, ఖర్చులు, లోన్లు లేదా మగ్గాలను యాప్‌లోని Delete బటన్ ద్వారా తొలగించవచ్చు. భద్రత కోసం అవి కార్యాచరణ లాగ్‌లో "తొలగించబడింది"గా కనిపిస్తాయి.'
                  : 'You can delete individual daily counts, buyer entries, expenses, loans, looms, or weavers using the Delete button inside the app. For audit safety, deleted items are soft-deleted and remain visible in Activity Log.'}
              </p>
            </section>

            <section className="space-y-2 text-sm leading-relaxed">
              <h2 className="text-base font-bold">
                {isTe
                  ? '2. మీ ఖాతా లేదా మొత్తం సంస్థ డేటాను శాశ్వతంగా తొలగించడం'
                  : '2. Requesting Permanent Account or Organization Deletion'}
              </h2>
              <p>
                {isTe
                  ? 'యాప్ లోపల ప్రస్తుతం ఆటోమేటిక్ శాశ్వత ఖాతా తొలగింపు బటన్ లేదు. శాశ్వత తొలగింపు కోసం దిగువ వివరాలతో ఇమెయిల్ పంపండి:'
                  : 'Self-service permanent purge is not yet automated inside the app. To permanently delete your user login or your entire organization and all records, send an email to us with:'}
              </p>
              <ul className="list-disc space-y-1 pl-5">
                <li>{isTe ? 'మీ సంస్థ కోడ్ (Organization Code)' : 'Your Organization Code'}</li>
                <li>{isTe ? 'మీ యూజర్‌నేమ్ (Username)' : 'Your Username'}</li>
                <li>
                  {isTe
                    ? 'మీరు నమోదు చేసిన Gmail చిరునామా (ఉంటే)'
                    : 'Your registered Gmail address (if added)'}
                </li>
                <li>
                  {isTe
                    ? 'మీరు "నా యూజర్ ఖాతా మాత్రమే" లేదా "మొత్తం సంస్థ డేటా" తొలగించాలనుకుంటున్నారో స్పష్టంగా రాయండి.'
                    : 'Whether to delete only your user account or the entire organization data.'}
                </li>
              </ul>

              <div className="mt-3 rounded-xl border border-indigo-200 bg-indigo-50 p-4 dark:border-indigo-800 dark:bg-indigo-950/40">
                <p className="text-xs font-semibold uppercase tracking-wide text-indigo-800 dark:text-amber-300">
                  {isTe ? 'తొలగింపు అభ్యర్థన ఇమెయిల్' : 'Deletion Request Email'}
                </p>
                <a
                  href={`mailto:${SUPPORT_EMAIL}?subject=Weave%20Account%20Deletion%20Request`}
                  className="mt-1 inline-block text-base font-extrabold text-indigo-900 underline dark:text-amber-300"
                >
                  {SUPPORT_EMAIL}
                </a>
                <p className="mt-2 text-xs text-[var(--weave-text-muted)]">
                  {isTe
                    ? 'గుర్తింపు నిర్ధారణ తర్వాత 7 పని దినాల్లోపు శాశ్వతంగా తొలగిస్తాము. అంతకుముందు మీ డేటా కోసం "CSV డౌన్‌లోడ్" తీసుకోవచ్చు.'
                    : 'After verifying ownership, we permanently remove the requested account/data from our active database within 7 business days. Please export a CSV backup beforehand if you need to keep records.'}
                </p>
              </div>
            </section>

            <section className="space-y-2 text-sm leading-relaxed">
              <h2 className="text-base font-bold">
                {isTe ? '3. ఫోన్ లోకల్ క్యాష్ తొలగించడం' : '3. Clearing Local Device Data'}
              </h2>
              <p>
                {isTe
                  ? 'ఆఫ్‌లైన్ క్యాష్ మీ ఫోన్‌లో మాత్రమే ఉంటుంది. Chrome → Settings → Site settings → weave-app-three.vercel.app → Clear & reset ద్వారా వెంటనే తొలగించవచ్చు.'
                  : 'Offline caches live only on your device. You can erase them immediately via Chrome → Settings → Site settings → weave-app-three.vercel.app → Clear & reset.'}
              </p>
            </section>

            <p className="pt-2 text-xs text-[var(--weave-text-muted)]">
              <a
                href="/privacy"
                className="font-semibold text-indigo-700 underline dark:text-amber-400"
              >
                {isTe ? 'గోప్యతా విధానం చదవండి' : 'Read our Privacy Policy'}
              </a>
            </p>
          </article>
        )}
      </main>
    </div>
  );
}
