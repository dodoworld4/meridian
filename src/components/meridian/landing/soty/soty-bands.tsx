"use client";

/*
 * Meridian bands — the middle of the page. One world:
 * the page-wide ScrollSilk canvas breathes behind every band
 * (grounds are translucent veils, not solids), ivory serif
 * display and hairline rules above. Editorial, calm, premium.
 *   Ticker    → aubergine veil, serif italic
 *   Product   → hairline capability cards with serif numerals
 *   Flow      → numbered steps under hairline rules
 *   Command   → the signals feed, framed like an instrument
 *   Stats     → serif numerals that count into place
 *   Voices    → scattered serif quotes on black
 */

import { CountUp, MaskReveal, Reveal, SpotlightCard, Ticker } from "./soty-fx";

/* ------------------------------------------------------------------ */
/* Brand ticker band — deep aubergine, serif italic                    */
/* ------------------------------------------------------------------ */

export function RoyalTicker() {
  return (
    <section
      aria-label="What Meridian does"
      className="soty border-y border-[rgba(241,234,246,0.08)] bg-[rgba(28,14,51,0.55)] py-7 text-[var(--soty-paper)]"
    >
      <Ticker
        items={[
          "One sentence in,",
          "prospects with public emails,",
          "research with receipts,",
          "emails worth opening,",
          "meetings booked.",
        ]}
        speed={34}
        separator={
          <span className="mx-7 inline-block size-1.5 rotate-45 bg-[rgba(198,180,234,0.6)]" aria-hidden />
        }
        itemClassName="soty-display italic text-[clamp(22px,3vw,40px)] leading-none"
      />
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Product band — hairline cards, serif numerals                       */
/* ------------------------------------------------------------------ */

const CAPABILITIES = [
  {
    n: "01",
    title: "Public-email sourcing",
    body: "Prospects are only accepted when their email is published on the open web — directories, press pages, team pages. Every lead carries the exact source site. No guessed addresses, ever.",
    chip: "Sourcing",
  },
  {
    n: "02",
    title: "Intent-based signals",
    body: "Campaign signals fit your product — hiring sprees, stack changes, funding news. The AI reads live pages and ranks who to call first by observable trigger events.",
    chip: "Signals",
  },
  {
    n: "03",
    title: "Framework-wheel emails",
    body: "Six rotating personalization frameworks keep every email different, specific and never generic. The first line mirrors an observable trigger — so replies feel earned.",
    chip: "Writing",
  },
  {
    n: "04",
    title: "Priority scoring",
    body: "Every lead gets a 0–100 priority score. Anything above 85 gets called today; 75–84 gets queued for the week. The work order builds itself.",
    chip: "Ranking",
  },
];

export function ProductBand({ onNavigate }: { onNavigate: (v: "signup" | "app") => void }) {
  return (
    <section
      id="product"
      className="soty relative overflow-hidden py-24 text-[var(--soty-paper)] md:py-36"
      aria-label="What Meridian does for your team"
    >
      <div
        className="pointer-events-none absolute inset-0"
        aria-hidden
        style={{
          background:
            "radial-gradient(44% 36% at 14% 0%, rgba(95,47,180,0.10), transparent 70%), radial-gradient(40% 34% at 90% 100%, rgba(69,33,126,0.09), transparent 72%)",
        }}
      />
      <div className="relative z-10 mx-auto max-w-[1400px] px-5 md:px-10">
        <Reveal>
          <p className="hud mb-8 flex items-center gap-4 text-[var(--soty-mut)]">
            <span className="inline-block h-px w-10 bg-[rgba(198,180,234,0.5)]" aria-hidden />
            01 — What it does
          </p>
          <MaskReveal
            className="soty-display max-w-[980px] text-[clamp(36px,4.6vw,68px)] text-[var(--soty-paper)]"
            lines={[
              <>An outbound engine with a{" "}
                <em className="text-[var(--soty-acid)]">spine</em> — sourcing,</>,
              <>research, writing and ranking{" "}
                <span className="text-[var(--soty-mut)]">in one layer.</span></>,
            ]}
          />
        </Reveal>

        <div className="mt-16 grid gap-5 md:grid-cols-2">
          {CAPABILITIES.map((cap, i) => (
            <Reveal key={cap.n} delay={i * 90} className="h-full">
              <SpotlightCard className="h-full">
                <article className="soty-card-dark group flex h-full flex-col p-8 md:p-10">
                  <div className="flex items-start justify-between">
                    <p className="soty-display text-[clamp(40px,4vw,64px)] leading-none text-[rgba(198,180,234,0.30)] transition-colors duration-500 group-hover:text-[rgba(198,180,234,0.55)]">
                      {cap.n}
                    </p>
                    <span className="hud rounded-full border border-[var(--soty-line-d)] px-3 py-1.5 text-[var(--soty-mut)]">
                      {cap.chip}
                    </span>
                  </div>
                  <h3 className="soty-display mt-10 text-[24px] text-[var(--soty-paper)] md:text-[27px]">
                    {cap.title}
                  </h3>
                  <p className="soty-grotesk mt-4 max-w-[440px] text-[14.5px] leading-relaxed text-[var(--soty-mut)]">
                    {cap.body}
                  </p>
                </article>
              </SpotlightCard>
            </Reveal>
          ))}
        </div>

        <Reveal delay={120}>
          <div className="mt-12 flex flex-wrap items-center gap-x-8 gap-y-4">
            <button
              type="button"
              onClick={() => onNavigate("signup")}
              className="soty-btn-royal group flex items-center gap-3 rounded-full px-7 py-4 text-[14px] font-medium tracking-[0.01em]"
            >
              Build your first campaign
              <span className="transition-transform duration-300 group-hover:translate-x-1" aria-hidden>
                →
              </span>
            </button>
            <p className="hud text-[var(--soty-mut)]">
              Free plan — no credit card — 30 second signup
            </p>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Flow band — numbered editorial steps                                */
/* ------------------------------------------------------------------ */

const STEPS = [
  {
    n: "01",
    title: "Describe the ICP",
    body: "One sentence about who you sell to — plain words, no spreadsheet poetry. The AI turns it into a full sourcing plan.",
  },
  {
    n: "02",
    title: "Source & verify",
    body: "Public-web sourcing accepts only leads whose emails are publicly visible, each with its source site attached.",
  },
  {
    n: "03",
    title: "Research everyone",
    body: "Every account gets a brief with live intent signals, call openers and icebreakers — grounded in real pages.",
  },
  {
    n: "04",
    title: "Send what fits",
    body: "A different, intent-based email for every lead. Approve, send, and let the signals tell you who to push next.",
  },
];

export function FlowBand() {
  return (
    <section
      id="flow"
      className="soty relative overflow-hidden bg-[rgba(28,14,51,0.52)] py-24 text-[var(--soty-paper)] md:py-36"
      aria-label="How Meridian works"
    >
      <div
        className="pointer-events-none absolute inset-0"
        aria-hidden
        style={{
          background:
            "radial-gradient(50% 40% at 85% 10%, rgba(124,77,208,0.12), transparent 72%), radial-gradient(46% 40% at 6% 90%, rgba(69,33,126,0.14), transparent 72%)",
        }}
      />
      <div className="relative z-10 mx-auto max-w-[1400px] px-5 md:px-10">
        <Reveal>
          <p className="hud mb-8 flex items-center gap-4 text-[var(--soty-mut)]">
            <span className="inline-block h-px w-10 bg-[rgba(198,180,234,0.5)]" aria-hidden />
            02 — The flow
          </p>
          <MaskReveal
            className="soty-display max-w-[1000px] text-[clamp(40px,5.6vw,84px)] text-[var(--soty-paper)]"
            lines={[
              <>One sentence in.</>,
              <><em className="text-[var(--soty-acid)]">Meetings out.</em></>,
            ]}
          />
        </Reveal>

        <div className="mt-20 grid gap-x-10 gap-y-14 md:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((step, i) => (
            <Reveal key={step.n} delay={i * 100}>
              <div className="border-t border-[rgba(198,180,234,0.35)] pt-7">
                <p className="soty-display text-[clamp(48px,5vw,84px)] leading-none text-[rgba(198,180,234,0.22)]">
                  {step.n}
                </p>
                <h3 className="soty-display mt-6 text-[22px] text-[var(--soty-paper)]">{step.title}</h3>
                <p className="soty-grotesk mt-3 text-[14.5px] leading-relaxed text-[rgba(241,234,246,0.60)]">
                  {step.body}
                </p>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Command band — black stage, live signals                            */
/* ------------------------------------------------------------------ */

const SIGNAL_ROWS = [
  { tag: "HIRING", text: "Brightpath just opened 4 SDR roles — pain is fresh", score: "94", hot: true },
  { tag: "STACK", text: "Northwind moved off HubSpot to HubSpot AI tier", score: "88", hot: true },
  { tag: "FUNDING", text: "Halcyon Labs raised $22M Series B — 6 days ago", score: "91", hot: false },
  { tag: "PRESSURE", text: "Riveta lost an enterprise AE — team stretched thin", score: "83", hot: false },
];

const COMMAND_CARDS = [
  {
    label: "COMMAND CENTER",
    title: "Everything on one screen",
    body: "Pipeline, signals and conversations side by side — with the AI telling you where to push this week.",
  },
  {
    label: "SALES MEMORY",
    title: "Every reply teaches the next one",
    body: "Objections, winning openers and patterns compound across campaigns — so outreach gets sharper every week.",
  },
];

export function CommandBand() {
  return (
    <section
      id="command"
      className="soty relative overflow-hidden py-24 text-[var(--soty-paper)] md:py-36"
      aria-label="Command center and sales memory"
    >
      <div
        className="pointer-events-none absolute inset-0"
        aria-hidden
        style={{
          background:
            "radial-gradient(46% 38% at 82% 22%, rgba(95,47,180,0.10), transparent 70%)",
        }}
      />
      <div className="relative z-10 mx-auto max-w-[1400px] px-5 md:px-10">
        <Reveal>
          <p className="hud mb-8 flex items-center gap-4 text-[var(--soty-mut)]">
            <span className="inline-block h-px w-10 bg-[rgba(198,180,234,0.5)]" aria-hidden />
            03 — The cockpit
          </p>
          <MaskReveal
            className="soty-display text-[clamp(44px,5.6vw,88px)] text-[var(--soty-paper)]"
            lines={[<>The command <em className="text-[var(--soty-acid)]">center.</em></>]}
          />
        </Reveal>

        <div className="mt-16 grid gap-6 lg:grid-cols-[1.25fr_1fr]">
          {/* signals feed */}
          <Reveal>
            <div className="overflow-hidden border border-[var(--soty-line-d)] bg-[rgba(241,234,246,0.02)]">
              <div className="flex items-center justify-between border-b border-[var(--soty-line-d)] px-6 py-4">
                <p className="hud flex items-center gap-2.5 text-[var(--soty-acid)]">
                  <span className="soty-blip inline-block size-1.5 rounded-full bg-[var(--soty-acid)] align-middle" aria-hidden />
                  Live signals feed
                </p>
                <p className="hud text-[var(--soty-mut)]">4 of 128 shown</p>
              </div>
              <ul className="divide-y divide-[var(--soty-line-d)]">
                {SIGNAL_ROWS.map((row) => (
                  <li
                    key={row.tag}
                    className="flex flex-col gap-2 px-6 py-5 transition-colors hover:bg-[rgba(95,47,180,0.08)] sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex items-start gap-4">
                      <span className="hud mt-0.5 shrink-0 border border-[rgba(198,180,234,0.45)] px-2 py-1 text-[var(--soty-acid)]">
                        {row.tag}
                      </span>
                      <p className="soty-grotesk max-w-[440px] text-[14.5px] text-[var(--soty-paper)]/90">
                        {row.text}
                      </p>
                    </div>
                    <p className="hud shrink-0 text-[var(--soty-mut)]">
                      Fit <span className="text-[var(--soty-paper)]">{row.score}</span>/100
                    </p>
                  </li>
                ))}
              </ul>
              <div className="border-t border-[var(--soty-line-d)] px-6 py-4">
                <p className="hud text-[var(--soty-mut)]">
                  Signals refresh weekly — every row links to the source page
                </p>
              </div>
            </div>
          </Reveal>

          {/* capability cards */}
          <div className="flex flex-col gap-6">
            {COMMAND_CARDS.map((card, i) => (
              <Reveal key={card.label} delay={100 + i * 90}>
                <SpotlightCard>
                  <div className="soty-card-dark flex h-full flex-col p-8">
                    <p className="hud text-[var(--soty-mut)]">{card.label}</p>
                    <h3 className="soty-display mt-6 text-[24px] text-[var(--soty-paper)]">
                      {card.title}
                    </h3>
                    <p className="soty-grotesk mt-3 text-[14.5px] leading-relaxed text-[var(--soty-mut)]">
                      {card.body}
                    </p>
                  </div>
                </SpotlightCard>
              </Reveal>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Stats band — serif numerals that count into place                   */
/* ------------------------------------------------------------------ */

export function StatsBand() {
  return (
    <section
      className="soty border-t border-[var(--soty-line-d)] py-20 text-[var(--soty-paper)] md:py-28"
      aria-label="Meridian by the numbers"
    >
      <div className="mx-auto grid max-w-[1400px] gap-10 px-5 sm:grid-cols-2 md:px-10 lg:grid-cols-4">
        <Reveal delay={0}>
          <div className="border-l border-[rgba(198,180,234,0.35)] pl-6">
            <p className="soty-display text-[clamp(48px,5.6vw,84px)] leading-none text-[var(--soty-paper)]">
              1–<CountUp to={3} /><span className="text-[var(--soty-acid)]">%</span>
            </p>
            <p className="hud mt-5 text-[var(--soty-paper)]/80">TYPICAL COLD-EMAIL REPLY RATE</p>
            <p className="hud mt-1.5 text-[var(--soty-mut)]">the bar nobody enjoys</p>
          </div>
        </Reveal>
        <Reveal delay={80}>
          <div className="border-l border-[rgba(198,180,234,0.35)] pl-6">
            <p className="soty-display text-[clamp(48px,5.6vw,84px)] leading-none text-[var(--soty-paper)]">
              <CountUp to={0} />
            </p>
            <p className="hud mt-5 text-[var(--soty-paper)]/80">HOURS OF MANUAL RESEARCH PER LEAD</p>
            <p className="hud mt-1.5 text-[var(--soty-mut)]">the AI reads so you don&apos;t</p>
          </div>
        </Reveal>
        <Reveal delay={160}>
          <div className="border-l border-[rgba(198,180,234,0.35)] pl-6">
            <p className="soty-display text-[clamp(48px,5.6vw,84px)] leading-none text-[var(--soty-paper)]">
              <CountUp to={6} />
            </p>
            <p className="hud mt-5 text-[var(--soty-paper)]/80">PERSONALIZATION FRAMEWORKS</p>
            <p className="hud mt-1.5 text-[var(--soty-mut)]">no two emails alike</p>
          </div>
        </Reveal>
        <Reveal delay={240}>
          <div className="border-l border-[rgba(198,180,234,0.35)] pl-6">
            <p className="soty-display text-[clamp(48px,5.6vw,84px)] leading-none text-[var(--soty-paper)]">
              <CountUp to={100} /><span className="text-[var(--soty-acid)]">%</span>
            </p>
            <p className="hud mt-5 text-[var(--soty-paper)]/80">LEADS WITH A PUBLIC EMAIL</p>
            <p className="hud mt-1.5 text-[var(--soty-mut)]">sourcing with a spine</p>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Voices — scattered serif quotes on black                            */
/* ------------------------------------------------------------------ */

const QUOTES = [
  {
    quote: "The first line of every email references something real. Prospects reply to that.",
    who: "HEAD OF GROWTH, B2B SAAS",
  },
  {
    quote: "I stopped paying for three data subscriptions. Meridian's rule is stricter than mine was.",
    who: "FOUNDER, SERVICES COMPANY",
  },
  {
    quote: "It reads the room before I walk in. Every brief is a cheat sheet I actually trust.",
    who: "SDR TEAM LEAD, FINTECH",
  },
];

export function VoicesBand() {
  return (
    <section
      className="soty relative overflow-hidden py-24 text-[var(--soty-paper)] md:py-36"
      aria-label="What teams say about Meridian"
    >
      <div className="mx-auto max-w-[1400px] px-5 md:px-10">
        <Reveal>
          <p className="hud mb-14 flex items-center gap-4 text-[var(--soty-mut)]">
            <span className="inline-block h-px w-10 bg-[rgba(198,180,234,0.5)]" aria-hidden />
            04 — Voices
          </p>
        </Reveal>
        <div className="space-y-16 md:space-y-24">
          {QUOTES.map((q, i) => (
            <div
              key={q.who}
              className={
                i % 3 === 0
                  ? "md:ml-0 md:max-w-[880px]"
                  : i % 3 === 1
                    ? "md:ml-auto md:max-w-[820px]"
                    : "md:ml-[12%] md:max-w-[860px]"
              }
            >
              <figure>
                <MaskReveal
                  as="blockquote"
                  className="soty-display text-balance text-[clamp(26px,3.2vw,46px)] text-[var(--soty-paper)]"
                  step={120}
                  lines={[
                    <>
                      <span className="text-[var(--soty-acid)]" aria-hidden>
                        &ldquo;
                      </span>
                      {q.quote}
                    </>,
                  ]}
                />
                <figcaption className="hud mt-6 flex items-center gap-3 text-[var(--soty-mut)]">
                  <span className="inline-block h-px w-8 bg-[rgba(198,180,234,0.5)]" aria-hidden />
                  {q.who}
                </figcaption>
              </figure>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
