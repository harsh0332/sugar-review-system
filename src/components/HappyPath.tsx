'use client';
import { useEffect, useState } from 'react';
import type { ReviewPromptsResponse } from '@/lib/types';

// Shown to happy customers. Gives talking points (NOT a written review), then
// sends them to Google to write their own words. Compliant by design.
export default function HappyPath({
  slug,
  googleUrl,
  onGoogle,
}: {
  slug: string;
  googleUrl: string | null;
  onGoogle: () => void;
}) {
  const [data, setData] = useState<ReviewPromptsResponse | null>(null);

  useEffect(() => {
    fetch('/api/review-prompts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ slug }),
    })
      .then((r) => r.json())
      .then(setData)
      .catch(() => setData(null));
  }, [slug]);

  return (
    <div>
      <div className="toast">Thank you — that means a lot.</div>
      <p className="prompt-sub">
        If you have a moment, a quick review on Google genuinely helps a small
        bakery like ours. Write it in your own words — here are a few things you
        might mention:
      </p>

      <p className="tp-intro">{data?.intro ?? 'Loading a few ideas…'}</p>
      <ul className="tp-list">
        {(data?.prompts ?? []).map((p, i) => (
          <li className="tp-item" key={i}>
            <span className="dot">◆</span>
            <span>{p}</span>
          </li>
        ))}
      </ul>

      <div className="stack">
        <a
          className="btn btn-gold"
          href={googleUrl ?? '#'}
          target="_blank"
          rel="noopener noreferrer"
          onClick={onGoogle}
        >
          Write our Google review →
        </a>
      </div>

      <p className="note">
        We never pre-write reviews for you. Google only keeps reviews written in
        your own honest words — and so do we.
      </p>
    </div>
  );
}
