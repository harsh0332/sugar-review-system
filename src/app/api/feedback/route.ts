import { NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/server';
import { rateLimit, hashIp, getIp } from '@/lib/ratelimit';

export const runtime = 'nodejs';

// POST /api/feedback  { slug, rating, message, contact?, reviewEventId? }
// Stores private, detailed feedback in YOUR dashboard. This is the legitimate
// core: capture problems privately so you can fix them and follow up.
export async function POST(req: Request) {
  const ip = getIp(req);
  if (!rateLimit(`feedback:${hashIp(ip)}`, 4)) {
    return NextResponse.json({ error: 'Too many requests' }, { status: 429 });
  }

  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Bad JSON' }, { status: 400 });
  }

  const { slug, rating, message, contact, reviewEventId } = body ?? {};
  if (
    typeof slug !== 'string' ||
    typeof rating !== 'number' ||
    typeof message !== 'string' ||
    message.trim().length < 3 ||
    message.length > 4000
  ) {
    return NextResponse.json({ error: 'Invalid input' }, { status: 400 });
  }

  const sb = createServiceClient();
  const { data: loc } = await sb
    .from('locations')
    .select('id')
    .eq('slug', slug)
    .eq('active', true)
    .single();

  if (!loc) {
    return NextResponse.json({ error: 'Unknown location' }, { status: 404 });
  }

  const { error } = await sb.from('feedback').insert({
    location_id: loc.id,
    review_event_id: reviewEventId ?? null,
    rating,
    message: message.trim(),
    contact: typeof contact === 'string' ? contact.slice(0, 200) : null,
  });

  if (error) {
    return NextResponse.json({ error: 'Insert failed' }, { status: 500 });
  }

  // Optional: enqueue async AI triage here (see lib/claude.ts triageFeedback),
  // or run it from the dashboard so the customer response stays instant.

  return NextResponse.json({ ok: true });
}
