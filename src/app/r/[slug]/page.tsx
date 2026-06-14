import { notFound } from 'next/navigation';
import { createServiceClient } from '@/lib/supabase/server';
import Funnel from '@/components/Funnel';
import type { Location } from '@/lib/types';

export const dynamic = 'force-dynamic';

// /r/[slug]  — the page every QR code points to.
export default async function ReviewPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const sb = createServiceClient();

  const { data: loc } = await sb
    .from('locations')
    .select('*')
    .eq('slug', slug)
    .eq('active', true)
    .single<Location>();

  if (!loc) notFound();

  return <Funnel loc={loc} />;
}
