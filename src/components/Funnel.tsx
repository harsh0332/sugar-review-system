'use client';
import { useState } from 'react';
import StarRating from './StarRating';
import HappyPath from './HappyPath';
import FeedbackForm from './FeedbackForm';
import type { Location } from '@/lib/types';

type Stage = 'rate' | 'happy' | 'feedback';

export default function Funnel({ loc }: { loc: Location }) {
  const [stage, setStage] = useState<Stage>('rate');
  const [rating, setRating] = useState(0);
  const [eventId, setEventId] = useState<string | undefined>();

  const threshold = loc.positive_threshold ?? 4;

  async function handlePick(r: number) {
    setRating(r);
    const happy = r >= threshold;
    setStage(happy ? 'happy' : 'feedback');

    // log the rating event (analytics only — never blocks navigation)
    try {
      const res = await fetch('/api/rating', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slug: loc.slug,
          rating: r,
          pathTaken: happy ? 'google' : 'private',
        }),
      });
      const json = await res.json();
      if (json?.reviewEventId) setEventId(json.reviewEventId);
    } catch {
      /* analytics failure must never block the customer */
    }
  }

  function markGoogle() {
    navigator.sendBeacon?.(
      '/api/rating',
      JSON.stringify({ slug: loc.slug, rating, pathTaken: 'google' })
    );
  }

  return (
    <div className="shell">
      <div className="brand">
        <div className="brand-mark">
          The Sugar <em>Story</em>
        </div>
        <div className="brand-sub">{loc.city ?? 'Artisan Bakery'}</div>
      </div>

      <div className="card">
        {stage === 'rate' && (
          <>
            <div className="prompt">How was your visit?</div>
            <p className="prompt-sub">One tap. That’s it.</p>
            <StarRating onPick={handlePick} />
          </>
        )}

        {stage === 'happy' && (
          <HappyPath
            slug={loc.slug}
            googleUrl={loc.google_review_url}
            onGoogle={markGoogle}
          />
        )}

        {stage === 'feedback' && (
          <FeedbackForm
            slug={loc.slug}
            rating={rating}
            reviewEventId={eventId}
            googleUrl={loc.google_review_url}
            onGoogle={markGoogle}
          />
        )}
      </div>
    </div>
  );
}
