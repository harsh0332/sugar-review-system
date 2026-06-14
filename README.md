# Magic Review System — The Sugar Story

A QR-driven review funnel that turns happy customers into genuine Google reviews
and routes unhappy customers into a **private** service-recovery inbox — built
**multi-tenant** so it can become a SaaS product later.

> **Why this differs from the "classic" magic review trick:** it does **not**
> block low ratings from reaching Google, and it does **not** auto-write reviews
> for customers to paste. Both of those violate Google's 2026 review policy and
> get reviews deleted (or the whole Profile suspended). See `ROADMAP.md` →
> *Compliance*. This version keeps the business upside and drops the landmine.

## Stack
- **Next.js 15** (App Router) — funnel page + API routes + dashboard
- **Supabase** (Postgres + Auth + Row Level Security) — multi-tenant data
- **Claude API** (`claude-sonnet-4-6`) — talking-point prompts + feedback triage
- **qrcode** — printable QR generation

## Quick start
```bash
npm install
cp .env.example .env.local        # fill in your keys

# 1) create the database
#    open Supabase → SQL editor → paste supabase/schema.sql → run

# 2) run it
npm run dev                       # http://localhost:3000/r/sugar-story-bhopal

# 3) generate a QR for the counter
npm run qr -- sugar-story-bhopal https://reviews.thesugarstory.in
```

## How the flow works
1. Customer scans QR → lands on `/r/[slug]` (your branded page, not Google).
2. Taps a star (no name/email asked).
3. **4–5★** → thank-you + AI talking points → "Write our Google review" (they
   write it themselves, in their words) → Google.
4. **1–3★** → private feedback form → stored in your dashboard. The Google link
   is still shown (not hidden) so you're never "gating".
5. `/dashboard` → live stats + the private feedback inbox (RLS-scoped per org).

## Files that matter
| Path | What it is |
|---|---|
| `supabase/schema.sql` | Multi-tenant schema + RLS |
| `src/app/r/[slug]/page.tsx` | The funnel (loads location, renders flow) |
| `src/components/Funnel.tsx` | Client flow orchestrator |
| `src/components/StarRating.tsx` | The signature star interaction |
| `src/components/HappyPath.tsx` | Talking points + Google CTA |
| `src/components/FeedbackForm.tsx` | Private feedback capture |
| `src/app/api/rating/route.ts` | Logs rating events (analytics only) |
| `src/app/api/feedback/route.ts` | Stores private feedback |
| `src/app/api/review-prompts/route.ts` | Claude → talking points |
| `src/lib/claude.ts` | Prompt generation + feedback triage |
| `src/app/dashboard/page.tsx` | Analytics + inbox |

## Before you go live
- Wire **Supabase Auth** (magic link) + middleware to protect `/dashboard`.
- Move the rate limiter to **Upstash Redis** if you run multiple instances.
- Set your real **Google review URL** in the `locations` row (see ROADMAP).
