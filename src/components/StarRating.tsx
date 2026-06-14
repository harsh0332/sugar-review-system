'use client';
import { useState } from 'react';

const HINTS = [
  '',
  'We let you down',
  'Not our best',
  'Room to improve',
  'Glad you enjoyed it',
  'You made our day',
];

export default function StarRating({
  onPick,
}: {
  onPick: (rating: number) => void;
}) {
  const [hover, setHover] = useState(0);
  const [picked, setPicked] = useState(0);
  const active = hover || picked;

  return (
    <div>
      <div className="stars" role="radiogroup" aria-label="Rate your experience">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={picked === n}
            aria-label={`${n} star${n > 1 ? 's' : ''}`}
            className={`star ${n <= active ? 'lit' : ''}`}
            onMouseEnter={() => setHover(n)}
            onMouseLeave={() => setHover(0)}
            onFocus={() => setHover(n)}
            onBlur={() => setHover(0)}
            onClick={() => {
              setPicked(n);
              // brief beat so the star animation reads before we transition
              setTimeout(() => onPick(n), 260);
            }}
          >
            ★
          </button>
        ))}
      </div>
      <div className="star-hint" style={{ opacity: active ? 1 : 0 }}>
        {HINTS[active]}
      </div>
    </div>
  );
}
