import { NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/server';
import { generateReviewPrompts } from '@/lib/claude';
import { rateLimit, hashIp, getIp } from '@/lib/ratelimit';
import type { Location } from '@/lib/types';

export const runtime = 'nodejs';

// POST /api/review-prompts  { slug }
// Returns personalized TALKING POINTS that help a happy customer write their
// own genuine review. Returns NO ready-made review text. (Compliance by design.)
export async function POST(req: Request) {
  const ip = getIp(req);
  if (!rateLimit(`prompts:${hashIp(ip)}`, 6)) {
    return NextResponse.json({ error: 'Too many requests' }, { status: 429 });
  }

  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Bad JSON' }, { status: 400 });
  }

  const { slug } = body ?? {};
  if (typeof slug !== 'string') {
    return NextResponse.json({ error: 'Invalid input' }, { status: 400 });
  }

  const sb = createServiceClient();
  const { data: loc } = await sb
    .from('locations')
    .select('*')
    .eq('slug', slug)
    .eq('active', true)
    .single<Location>();

  if (!loc) {
    return NextResponse.json({ error: 'Unknown location' }, { status: 404 });
  }

  try {
    const prompts = await generateReviewPrompts(loc);
    return NextResponse.json(prompts);
  } catch {
    return NextResponse.json(
      {
        intro: 'A few things you might mention:',
        prompts: [
          'What did you order today?',
          'Was it for a special occasion?',
          'How was the service?',
          'What would bring you back?',
        ],
      },
      { status: 200 }
    );
  }
}
