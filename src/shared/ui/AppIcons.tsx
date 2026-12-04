import type {SVGProps} from 'react';
import {
  ArrowDown2,
  ArrowLeft,
  ArrowRight,
  Chart2,
  ClipboardText,
  Clock,
  Copy,
  DocumentDownload,
  People,
  ScanBarcode,
  SearchNormal1,
  Setting4,
  ShieldTick,
  type Icon as IconsaxIcon,
} from 'iconsax-reactjs';

/** Wraps a standard Linear Iconsax glyph for Astryx <Icon /> components. */
function withLinearIconsax(Glyph: IconsaxIcon, displayName: string) {
  function AppIcon(props: SVGProps<SVGSVGElement>) {
    return (
      <Glyph
        variant="Linear"
        color="currentColor"
        aria-hidden="true"
        {...props}
      />
    );
  }
  AppIcon.displayName = displayName;
  return AppIcon;
}

export const ArrowLeftIcon = withLinearIconsax(ArrowLeft, 'ArrowLeftIcon');
export const ArrowRightIcon = withLinearIconsax(ArrowRight, 'ArrowRightIcon');
export const ChevronDownIcon = withLinearIconsax(
  ArrowDown2,
  'ChevronDownIcon',
);
export const SearchIcon = withLinearIconsax(SearchNormal1, 'SearchIcon');
export const FilterIcon = withLinearIconsax(Setting4, 'FilterIcon');
export const QrCodeIcon = withLinearIconsax(ScanBarcode, 'QrCodeIcon');
export const ShieldCheckIcon = withLinearIconsax(
  ShieldTick,
  'ShieldCheckIcon',
);
export const ClockIcon = withLinearIconsax(Clock, 'ClockIcon');
export const UsersIcon = withLinearIconsax(People, 'UsersIcon');
export const DownloadIcon = withLinearIconsax(
  DocumentDownload,
  'DownloadIcon',
);
export const BarChartIcon = withLinearIconsax(Chart2, 'BarChartIcon');
export const ClipboardListIcon = withLinearIconsax(
  ClipboardText,
  'ClipboardListIcon',
);
export const CopyIcon = withLinearIconsax(Copy, 'CopyIcon');
