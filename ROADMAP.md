# Magic Review System — Architecture & Roadmap

**Project:** QR-driven review funnel for The Sugar Story (multi-tenant, SaaS-ready)
**Stack:** Next.js 15 · Supabase · Claude API · Vercel
**Author's note:** This roadmap reflects the *compliant* design. Read the
Compliance section first — it's the reason the architecture looks the way it does.

---

## 1. The one thing to understand before building

The "magic Google review" trick as it's usually sold has two moves baked in:

1. Send 4–5★ to Google, divert 1–3★ to a private form (**review gating**).
2. Have AI write the review and let the customer paste it (**AI review content**).

As of Google's **April 2026** policy update, *both are explicit violations*, and
enforcement is automated and aggressive:

- **Gating:** Google prohibits "discouraging or prohibiting negative reviews, or
  selectively soliciting positive reviews." Routing customers to different pages
  based on sentiment is the exact named example. Penalty can be removal of **all**
  your reviews, ranking loss, or **profile suspension**.
- **AI-written reviews:** Google's Gemini scans for AI-generated text patterns and
  removes those reviews *even if the experience was real*. Review deletions spiked
  600%+ in 2025. Planting AI reviews = spending effort to get them auto-deleted.
- There's also an FTC fake-review rule (relevant if you ever sell this to US
  businesses): fines up to ~$51,744 per violation.

**What is allowed, and what this build does instead:**

| Goal | Forbidden way | Compliant way (this build) |
|---|---|---|
| More positive reviews | AI writes review to paste | AI gives *talking points*; customer writes their own words |
| Catch unhappy customers before they vent publicly | Hide Google link from them | Show private feedback form **first**, keep Google link visible |
| Tune experience by rating | Block low raters | Adjust *emphasis*, never *access* |

You keep ~90% of the upside (a steady flow of genuine 5★ reviews + a private
inbox of fixable complaints) and lose the part that gets clients suspended. For
KliqCraft, that's the difference between a product you can stand behind and a
liability with a six-month fuse.

---

## 2. System architecture

```
   Customer phone                 Vercel (Next.js)                Supabase
  ┌──────────────┐         ┌──────────────────────────┐      ┌──────────────┐
  │  Scan QR     │────────▶│  /r/[slug]  (funnel page) │      │ organizations│
  │              │         │   • loads location        │◀────▶│ locations    │
  │  Tap a star  │         │   • renders flow          │      │ review_events│
  └──────────────┘         ├──────────────────────────┤      │ feedback     │
                           │  /api/rating              │─────▶│ members      │
                           │  /api/feedback            │─────▶│  (RLS)       │
                           │  /api/review-prompts ─────┼──┐   └──────────────┘
                           ├──────────────────────────┤  │
                           │  /dashboard (RLS, auth)   │  │   ┌──────────────┐
                           └──────────────────────────┘  └──▶│  Claude API  │
                                                              │ sonnet-4-6   │
   Happy → Google Business Profile (write own review)         └──────────────┘
   Unhappy → private feedback → dashboard inbox
```

**Why these choices**

- **Next.js on Vercel** — one repo holds the public funnel, the API, and the
  dashboard. Edge-fast page loads matter (people scan at the counter, on 4G).
- **Supabase** — Postgres + Auth + Row Level Security in one. RLS is what makes
  multi-tenant SaaS safe *cheaply*: one query policy guarantees Client A can never
  see Client B's feedback, even if your app code has a bug.
- **Claude (sonnet-4-6)** — fast + cheap enough for per-scan prompt generation;
  strong at the constrained-JSON output the routes expect.

---

## 3. Database structure

Full DDL is in `supabase/schema.sql`. Shape:

- **organizations** — a tenant (your brand, or an agency client). Has a `plan`.
- **members** — links a Supabase auth user to an org; the anchor every RLS
  policy checks (`auth_org_ids()`).
- **locations** — one row per outlet / Google Business Profile. Holds the slug
  used in the URL, the Google review URL, and the AI context (`business_blurb`,
  `products`, `keywords`) plus `positive_threshold` (default 4).
- **review_events** — every star tap. No PII; just rating, path taken, a hashed
  IP for spam signals, timestamp. Powers analytics.
- **feedback** — private detailed feedback. Optional `contact`. AI triage fields
  (`sentiment`, `category`, `ai_summary`) filled server-side, never shown to the
  customer.

**Tenant isolation:** RLS on every table. Dashboard users read only rows under an
org they belong to. The public funnel never touches the DB directly — all writes
go through server routes using the service-role key, which are validated and
rate-limited.

---

## 4. Customer flow (screen by screen)

1. **Landing** (`/r/[slug]`) — brand mark + "How was your visit? One tap."
2. **Star tap** — logs a `review_event`. Branches on `positive_threshold`.
3. **Happy (≥4)** — warm thank-you → AI talking points ("What did you order?
   Who served you?") → **Write our Google review** button (opens GBP write-review
   link in a new tab). Customer types their own words there.
4. **Needs work (≤3)** — "We'd love to make this right" → private feedback
   textarea + optional contact → stored to `feedback`. A low-key "you can also
   share this on Google" link stays visible (no gating).
5. **Dashboard** — stats + the feedback inbox, scoped by RLS.

---

## 5. AI workflow (compliant)

Claude does three jobs — none of them is "write a fake review":

1. **Talking-point prompts** (`generateReviewPrompts`) — per-location, returns
   4 short memory-jogging questions so the customer writes a specific, genuine,
   naturally keyword-rich review *themselves*. Strict JSON, no example sentences.
2. **Feedback triage** (`triageFeedback`) — classifies each private complaint by
   sentiment + category + a 20-word summary so you can sort the inbox. Internal
   only.
3. **(Roadmap) Response drafting** — draft your public replies to existing Google
   reviews and your private follow-ups to unhappy customers. Replies written by
   the *business* are fine; only fake *reviews* are the problem.

**Cost control:** cache prompts per location for ~24h (they barely change), so you
call Claude once per location per day, not once per scan.

---

## 6. Google Business Profile integration

Two layers, increasing effort:

**A. The review link (do this on day one — no API needed).**
Find your Place ID via Google's Place ID Finder, then your direct write-review URL
is `https://search.google.com/local/writereview?placeid=YOUR_PLACE_ID`. Drop it in
the `locations.google_review_url` column. That's all the funnel needs.

**B. The Business Profile API (later — for reading/replying to reviews).**
Requires applying for access to the Google Business Profile API (OAuth, a
verified GBP, and an access request that Google approves). With it you can:
pull existing reviews into the dashboard, post replies programmatically, and show
your true live rating. Gate this behind the "Pro/Agency" tier — it's the upsell.

> Heads-up: Google's API does **not** let you create reviews. There is no
> compliant API path to "auto-post" a review. That door is closed by design.

---

## 7. QR code generation

`npm run qr -- <slug> <baseUrl>` (script in `src/scripts/generate-qr.ts`) outputs
a high-error-correction PNG + SVG into `qr-codes/`. Use:

- **Table tents** at the cafe corner, **receipt footers**, **packaging stickers**
  on cake boxes (point-of-delight = highest conversion).
- One QR per location (each `slug`). For SaaS, generate these in-dashboard.
- Print at ≥ 2.5 cm; test scan from 30 cm before printing 500.

---

## 8. Analytics dashboard

MVP (in `src/app/dashboard`): total scans, average rating, count → Google vs →
private, and the live feedback inbox. Next additions:

- Rating trend over time, scan heat-map by hour/day (staffing insight).
- Conversion funnel: scans → star tap → Google click (find drop-off).
- Per-location comparison once you're multi-outlet.
- "Reply needed" queue from unresolved `feedback`.

---

## 9. Customer feedback management (service recovery)

This is the real business value — the private inbox. Workflow:

1. New feedback lands → AI triages sentiment/category.
2. Owner sees it within minutes, can mark `in_progress` → `resolved`.
3. If the customer left contact, follow up personally ("Saw your note about the
   wait — your next box is on us"). A recovered customer often becomes a 5★ one.
4. Patterns (e.g. "wait_time" spiking on weekends) feed operational fixes.

---

## 10. SEO considerations

- The funnel pages are **noindex** (set in `layout.tsx`) — they're utilities, not
  content; you don't want them competing in search.
- The SEO payoff is **indirect and powerful**: a steady stream of genuine,
  detailed, keyword-natural reviews is one of the strongest **local pack** ranking
  signals. Authenticity now outweighs volume — 50 real reviews beat 200 suspicious
  ones, and Google's AI Overviews lean on real review text.
- The talking points nudge customers to mention real specifics ("ordered the
  truffle cake for my daughter's birthday in Bhopal") — which naturally surfaces
  products + location without you scripting anything.
- Respond to reviews (good and bad) — response rate is itself a ranking signal.

---

## 11. Security & anti-spam

Already in the build:
- Public visitors never hit the DB directly; all writes via validated server
  routes using the service-role key (never shipped to the browser).
- **Rate limiting** per hashed-IP on every public route (`src/lib/ratelimit.ts`).
- **IP hashing** with a daily-rotating salt — spam signal, zero PII stored.
- RLS isolates every tenant.
- Input validation + length caps on feedback.

Before production:
- Move rate limiting to **Upstash Redis** (the in-memory limiter resets per
  serverless instance).
- Add **Cloudflare Turnstile** (invisible captcha) on the feedback submit.
- Protect `/dashboard` with Supabase Auth + middleware redirect.
- Optional: one-time signed tokens in the QR so a link can't be mass-replayed.

---

## 12. Hosting recommendations

| Layer | Pick | Why / cost |
|---|---|---|
| App | **Vercel** | Native Next.js, generous free tier, scales to SaaS |
| DB + Auth | **Supabase** | Free tier covers The Sugar Story; ~$25/mo Pro when you grow |
| AI | **Claude API** | Pennies/day with per-location prompt caching |
| Redis (later) | **Upstash** | Serverless, pay-per-request rate limiting |
| Domain | `reviews.thesugarstory.in` | A subdomain reads as trustworthy on the QR |

The Sugar Story runs essentially free until real volume.

---

## 13. Multi-tenant SaaS path

The schema is already multi-tenant, so productizing is mostly UI + billing:

1. **Onboarding** — self-serve: create org → add location → paste Google review
   URL → auto-generate QR. (You're doing this manually for tenant #1 now.)
2. **Billing** — Razorpay/Stripe; tier on `organizations.plan`:
   - **Free:** 1 location, basic funnel + inbox.
   - **Pro (~₹999/mo):** AI prompts, analytics, GBP review reading.
   - **Agency (~₹2,999/mo):** multi-location, white-label domain, API replies,
     team seats.
3. **White-label** — per-location branding already in `locations` (color, name);
   add logo upload + custom domain mapping.
4. **Positioning** — sell it as *"compliant review growth"*. Your wedge against
   the grey-hat tools flooding the market is exactly the thing they skip: it won't
   get the client's listing nuked. That's a real sales line for KliqCraft.

---

## 14. Step-by-step implementation plan

**Phase 0 — Sugar Story live (½ day)**
- Create Supabase project → run `schema.sql`.
- Find Place ID, set `google_review_url` on the seeded location.
- `npm install` → fill `.env.local` → `npm run dev` → test `/r/sugar-story-bhopal`.
- `npm run qr` → print one table tent → soft-launch at the counter.

**Phase 1 — Dashboard + auth (2–3 days)**
- Supabase Auth (magic link) + middleware protecting `/dashboard`.
- Wire feedback triage (`triageFeedback`) on insert or on dashboard load.
- Add rating-trend chart.

**Phase 2 — Hardening (2 days)**
- Upstash rate limiting + Turnstile on feedback.
- Prompt caching per location.
- Analytics funnel view.

**Phase 3 — GBP API (1 week, when approved)**
- OAuth + pull reviews into dashboard + AI-drafted replies.

**Phase 4 — SaaS (2–3 weeks)**
- Self-serve onboarding, Razorpay billing, white-label domains, QR-in-dashboard.

---

## 15. What I deliberately did *not* build, and why

- **Sentiment-based gating of the Google link** — would get the Profile penalized
  or suspended. Replaced with "private form first, Google always reachable."
- **AI-written review to copy-paste** — auto-deleted by Google + deceptive.
  Replaced with talking-point prompts the customer writes from.

If you still want the gated/auto-paste behavior for a specific reason, that's your
call as the operator — but I'd strongly advise against shipping it on any listing
you care about, and never on a client's. The compliant version is the one worth
building a SaaS on.
