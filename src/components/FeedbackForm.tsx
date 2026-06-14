'use client';
import { useState } from 'react';

// Shown when the experience fell short. The PRIMARY action is private feedback
// (your service-recovery channel). We still surface the Google option lower
// down — never hidden — so we are not "gating" anyone away from Google.
export default function FeedbackForm({
  slug,
  rating,
  reviewEventId,
  googleUrl,
  onGoogle,
}: {
  slug: string;
  rating: number;
  reviewEventId?: string;
  googleUrl: string | null;
  onGoogle: () => void;
}) {
  const [message, setMessage] = useState('');
  const [contact, setContact] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (message.trim().length < 3) return;
    setBusy(true);
    try {
      await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug, rating, message, contact, reviewEventId }),
      });
      setSent(true);
    } finally {
      setBusy(false);
    }
  }

  if (sent) {
    return (
      <div>
        <div className="toast">Thank you for telling us.</div>
        <p className="prompt-sub">
          This goes straight to our team — not a public page. We read every note
          and we’ll work on it. If you left your number, we may reach out to make
          it right.
        </p>
      </div>
    );
  }

  return (
    <div>
      <div className="prompt">We’d love to make this right.</div>
      <p className="prompt-sub">
        Tell us what fell short — it comes straight to our team, privately.
      </p>

      <div className="field">
        <label htmlFor="msg">What happened?</label>
        <textarea
          id="msg"
          rows={4}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="The cake was lovely but the wait was long…"
        />
      </div>

      <div className="field">
        <label htmlFor="contact">Phone or email (optional — if you’d like a reply)</label>
        <input
          id="contact"
          type="text"
          value={contact}
          onChange={(e) => setContact(e.target.value)}
          placeholder="Optional"
        />
      </div>

      <div className="stack">
        <button className="btn btn-gold" onClick={submit} disabled={busy}>
          {busy ? 'Sending…' : 'Send to the team'}
        </button>
      </div>

      {/* Google option remains available to everyone — not hidden, not pushed. */}
      <p className="note">
        You’re also welcome to{' '}
        <a
          href={googleUrl ?? '#'}
          target="_blank"
          rel="noopener noreferrer"
          onClick={onGoogle}
        >
          share this publicly on Google
        </a>{' '}
        if you prefer.
      </p>
    </div>
  );
}
