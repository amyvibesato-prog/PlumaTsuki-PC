import { useMemo } from 'react';
import { clampBgDimming, clampBgOpacity } from '../../storage/StorageAdapter';
import { parseCustomBackground } from '../../utils/themeEngine';

interface CustomBackgroundLayerProps {
  uriOrPreset: string | null | undefined;
  dimming?: number;
  opacity?: number;
  className?: string;
}

export function CustomBackgroundLayer({
  uriOrPreset,
  dimming = 0.4,
  opacity = 1.0,
  className = '',
}: CustomBackgroundLayerProps) {
  const parsed = useMemo(
    () => parseCustomBackground(uriOrPreset),
    [uriOrPreset],
  );

  if (!parsed) {
    return null;
  }

  const safeDimming = clampBgDimming(dimming);
  const safeOpacity = clampBgOpacity(opacity);

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 overflow-hidden select-none ${className}`}
    >
      <div
        className="absolute inset-0 transition-opacity duration-200"
        style={
          parsed.kind === 'gradient'
            ? {
                background: parsed.cssValue,
                opacity: safeOpacity,
              }
            : {
                backgroundImage: parsed.cssValue,
                backgroundSize: 'cover',
                backgroundPosition: 'center',
                backgroundRepeat: 'no-repeat',
                opacity: safeOpacity,
              }
        }
      />
      {safeDimming > 0 ? (
        <div
          className="absolute inset-0 transition-colors duration-200"
          style={{
            backgroundColor: `rgba(0, 0, 0, ${safeDimming})`,
          }}
        />
      ) : null}
    </div>
  );
}
