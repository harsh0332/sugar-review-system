'use client';
import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';

// Minimal analytics + feedback inbox. Auth gating omitted for brevity — wire
// Supabase Auth (magic link) and a middleware redirect before going live.
// RLS guarantees a logged-in user only ever sees their own org's rows.
export default function Dashboard() {
  const sb = createClient();
  const [stats, setStats] = useState({ total: 0, avg: 0, google: 0, privateN: 0 });
  const [feedback, setFeedback] = useState<any[]>([]);

  useEffect(() => {
    (async () => {
      const { data: events } = await sb
        .from('review_events')
        .select('rating, path_taken')
        .limit(5000);

      if (events?.length) {
        const total = events.length;
        const avg =
          events.reduce((s, e) => s + (e.rating ?? 0), 0) / total;
        const google = events.filter((e) => e.path_taken === 'google').length;
        const privateN = events.filter((e) => e.path_taken === 'private').length;
        setStats({ total, avg: Math.round(avg * 100) / 100, google, privateN });
      }

      const { data: fb } = await sb
        .from('feedback')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(50);
      setFeedback(fb ?? []);
    })();
  }, []);

  return (
    <div style={{ maxWidth: 960, margin: '0 auto', padding: 32, color: '#F5EDE4' }}>
      <h1 style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: 34 }}>
        Review Dashboard
      </h1>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 14, margin: '20px 0' }}>
        <Stat label="Total scans" value={stats.total} />
        <Stat label="Avg rating" value={stats.avg} />
        <Stat label="→ Google" value={stats.google} />
        <Stat label="Private feedback" value={stats.privateN} />
      </div>

      <h2 style={{ fontFamily: 'Cormorant Garamond, serif' }}>Feedback inbox</h2>
      <div style={{ display: 'grid', gap: 10 }}>
        {feedback.map((f) => (
          <div
            key={f.id}
            style={{
              border: '1px solid rgba(245,237,228,0.12)',
              borderRadius: 12,
              padding: 14,
              background: 'rgba(245,237,228,0.03)',
            }}
          >
            <div style={{ fontSize: 13, color: '#C7B6A8' }}>
              {'★'.repeat(f.rating)} · {f.status} ·{' '}
              {new Date(f.created_at).toLocaleString()}
            </div>
            <div style={{ marginTop: 6 }}>{f.message}</div>
            {f.contact && (
              <div style={{ marginTop: 6, fontSize: 13, color: '#E3C892' }}>
                Contact: {f.contact}
              </div>
            )}
          </div>
        ))}
        {feedback.length === 0 && (
          <p style={{ color: '#C7B6A8' }}>No private feedback yet.</p>
        )}
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div
      style={{
        border: '1px solid rgba(245,237,228,0.12)',
        borderRadius: 12,
        padding: 16,
        background: 'rgba(245,237,228,0.03)',
      }}
    >
      <div style={{ fontSize: 28, fontWeight: 600, color: '#E3C892' }}>{value}</div>
      <div style={{ fontSize: 13, color: '#C7B6A8' }}>{label}</div>
    </div>
  );
}
