import {useId, type SVGProps} from 'react';

export function BrandLogoMark(props: SVGProps<SVGSVGElement>) {
  const maskId = useId();
  return (
    <svg
      viewBox="0 0 32 32"
      width={32}
      height={32}
      fill="none"
      aria-hidden="true"
      {...props}>
      <defs>
        <mask id={maskId}>
          <rect x="0" y="0" width="32" height="32" fill="white" />
          {/* Letter Р */}
          <path
            d="M8.5 22.5V9.5H13C15.1 9.5 16.5 10.8 16.5 12.9C16.5 15 15.1 16.3 13 16.3H10.8V22.5H8.5ZM10.8 14.3H12.8C13.7 14.3 14.2 13.7 14.2 12.9C14.2 12.1 13.7 11.5 12.8 11.5H10.8V14.3Z"
            fill="black"
          />
          {/* Letter Г */}
          <path
            d="M18.2 22.5V9.5H24V11.6H20.5V22.5H18.2Z"
            fill="black"
          />
        </mask>
      </defs>
      <rect
        x="1"
        y="1"
        width="30"
        height="30"
        rx="9"
        fill="currentColor"
        mask={`url(#${maskId})`}
      />
    </svg>
  );
}
