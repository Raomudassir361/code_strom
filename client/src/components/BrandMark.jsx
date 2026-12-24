export function BrandMark({ className = 'w-8 h-8', tone = 'dark' }) {
  const bg = tone === 'light' ? 'rgba(255,255,255,0.14)' : '#14532D';
  const stroke = '#FFFFFF';
  const accent = tone === 'light' ? '#86EFAC' : '#4ADE80';

  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <rect width="36" height="36" rx="10" fill={bg} />
      <path
        d="M18 7.5C13.3 7.5 9.5 11.2 9.5 15.8C9.5 21.8 18 28.5 18 28.5C18 28.5 26.5 21.8 26.5 15.8C26.5 11.2 22.7 7.5 18 7.5Z"
        stroke={stroke}
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M14.2 17.8C14.2 14.5 16.8 12.6 20.8 12.4C20.6 16.4 18.7 19 15.4 19C14.9 19 14.5 18.9 14.2 18.8"
        stroke={accent}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
