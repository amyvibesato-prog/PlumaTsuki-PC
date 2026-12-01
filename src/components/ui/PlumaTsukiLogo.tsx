interface PlumaTsukiLogoProps {
  size?: number;
  className?: string;
}

export function PlumaTsukiLogo({
  size = 34,
  className = '',
}: PlumaTsukiLogoProps) {
  return (
    <div
      className={`inline-flex shrink-0 items-center justify-center select-none ${className}`}
      style={{
        width: size,
        height: size,
        borderRadius: '5px',
        backgroundColor: 'var(--pt-surface)',
        border: '1px solid var(--pt-accent-border)',
        boxShadow: 'inset 0 1px 0 0 var(--pt-accent-soft)',
      }}
      aria-hidden="true"
    >
      <svg
        width={Math.round(size * 0.68)}
        height={Math.round(size * 0.68)}
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Crescent moon (Tsuki) */}
        <path
          d="M15.8 3.6C12.7 4.2 10.6 7.1 11.2 10.2C11.7 12.8 13.8 14.7 16.4 15.0C14.8 16.3 12.6 16.7 10.5 16.0C7.2 14.9 5.5 11.3 6.6 8.0C7.7 4.8 11.1 3.0 14.4 3.5C14.9 3.5 15.3 3.6 15.8 3.6Z"
          fill="var(--pt-accent)"
          fillOpacity="0.22"
          stroke="var(--pt-accent)"
          strokeWidth="1.45"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Quill feather (Pluma) */}
        <path
          d="M19.8 5.2C16.1 5.6 12.5 8.1 10.2 11.8C9.0 13.7 8.2 15.8 7.8 17.8C10.0 17.5 12.3 16.6 14.3 15.0C17.4 12.5 19.4 9.0 19.8 5.2Z"
          fill="var(--pt-surface)"
          stroke="var(--pt-text)"
          strokeWidth="1.45"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M5.2 20.4L16.2 9.4"
          stroke="var(--pt-accent)"
          strokeWidth="1.55"
          strokeLinecap="round"
        />
        <path
          d="M11.6 14.0L14.4 14.0"
          stroke="var(--pt-text)"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}
