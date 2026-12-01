import { RotateCcw, Star } from 'lucide-react';
import { useState } from 'react';

interface StarRatingProps {
  value: number | null;
  onChange: (next: number | null) => void;
  max?: number;
  disabled?: boolean;
}

export function StarRating({
  value,
  onChange,
  max = 10,
  disabled = false,
}: StarRatingProps) {
  const [hovered, setHovered] = useState<number | null>(null);
  const displayValue = hovered ?? value ?? 0;

  return (
    <div className="flex flex-wrap items-center gap-3">
      <div
        role="radiogroup"
        aria-label="Оцінка від 1 до 10"
        onMouseLeave={() => setHovered(null)}
        className="inline-flex items-center gap-0.5 p-1"
        style={{
          backgroundColor: 'var(--pt-surface-2)',
          border: '1px solid var(--pt-border)',
          borderRadius: 'var(--pt-radius-sm)',
        }}
      >
        {Array.from({ length: max }, (_, idx) => {
          const score = idx + 1;
          const isActive = score <= displayValue;
          const isSelected = value === score;

          return (
            <button
              key={score}
              type="button"
              role="radio"
              aria-checked={isSelected}
              aria-label={`Оцінка ${score} з ${max}`}
              disabled={disabled}
              onMouseEnter={() => setHovered(score)}
              onFocus={() => setHovered(score)}
              onBlur={() => setHovered(null)}
              onClick={() => onChange(score)}
              onKeyDown={(e) => {
                if (e.code === 'ArrowRight' || e.code === 'ArrowUp') {
                  e.preventDefault();
                  onChange(Math.min(max, (value ?? 0) + 1));
                } else if (e.code === 'ArrowLeft' || e.code === 'ArrowDown') {
                  e.preventDefault();
                  const next = (value ?? 1) - 1;
                  onChange(next >= 1 ? next : null);
                }
              }}
              className="flex h-7 w-7 items-center justify-center transition-transform duration-100 hover:scale-110 disabled:opacity-50"
              style={{
                borderRadius: '3px',
                color: isActive ? 'var(--pt-star-gold)' : 'var(--pt-border-strong)',
              }}
            >
              <Star
                size={16}
                fill={isActive ? 'currentColor' : 'none'}
                strokeWidth={1.75}
              />
            </button>
          );
        })}
      </div>

      <div className="flex items-center gap-2.5">
        <span
          className="font-mono-tech min-w-[3.5rem] text-sm font-semibold"
          style={{
            color:
              displayValue > 0 ? 'var(--pt-star-gold)' : 'var(--pt-muted)',
          }}
        >
          {displayValue > 0 ? `${displayValue} / ${max}` : 'Без оцінки'}
        </span>

        {value !== null ? (
          <button
            type="button"
            disabled={disabled}
            onClick={() => onChange(null)}
            className="inline-flex h-7 items-center gap-1 px-2 text-[11px] font-medium whitespace-nowrap transition-colors duration-150 hover:bg-[var(--pt-surface-3)]"
            style={{
              backgroundColor: 'var(--pt-surface-2)',
              border: '1px solid var(--pt-border)',
              borderRadius: 'var(--pt-radius-sm)',
              color: 'var(--pt-muted)',
            }}
          >
            <RotateCcw size={11} />
            Очистити
          </button>
        ) : null}
      </div>
    </div>
  );
}
