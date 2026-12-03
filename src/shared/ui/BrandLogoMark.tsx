import type {SVGProps} from 'react';

export function BrandLogoMark(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 32 32"
      width={28}
      height={28}
      fill="none"
      aria-hidden="true"
      {...props}>
      <rect
        x="2"
        y="2"
        width="28"
        height="28"
        rx="7"
        stroke="currentColor"
        strokeWidth="2.2"
      />
      <rect x="8" y="8.5" width="16" height="4.5" rx="1.5" fill="currentColor" />
      <rect x="8" y="16.5" width="9" height="4.5" rx="1.5" fill="currentColor" />
      <circle cx="21.5" cy="18.75" r="2.25" fill="currentColor" />
    </svg>
  );
}
