import { NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/server';
import { rateLimit, hashIp, getIp } from '@/lib/ratelimit';

export const runtime = 'nodejs';

// POST /api/rating  { slug, rating, pathTaken }
// Logs every star tap. This is ANALYTICS ONLY — it never decides whether the
// customer may reach Google. The client controls navigation; we just record it.
export async function POST(req: Request) {
  const ip = getIp(req);
  if (!rateLimit(`rating:${hashIp(ip)}`)) {
    return NextResponse.json({ error: 'Too many requests' }, { status: 429 });
  }

  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Bad JSON' }, { status: 400 });
  }

  const { slug, rating, pathTaken } = body ?? {};
  if (
    typeof slug !== 'string' ||
    typeof rating !== 'number' ||
    rating < 1 ||
    rating > 5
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

  const { data, error } = await sb
    .from('review_events')
    .insert({
      location_id: loc.id,
      rating,
      path_taken: ['google', 'private', 'none'].includes(pathTaken)
        ? pathTaken
        : null,
      ip_hash: hashIp(ip),
      user_agent: req.headers.get('user-agent')?.slice(0, 300) ?? null,
    })
    .select('id')
    .single();

  if (error) {
    return NextResponse.json({ error: 'Insert failed' }, { status: 500 });
  }

  return NextResponse.json({ ok: true, reviewEventId: data.id });
}
