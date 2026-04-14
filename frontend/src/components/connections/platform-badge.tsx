/**
 * Small inline badge showing platform label with color accent.
 */
import type { Platform } from '../../api/connections-api';

interface Props {
  platform: Platform;
  size?: 'sm' | 'md';
}

const PLATFORM_META: Record<Platform, { label: string; classes: string }> = {
  facebook: {
    label: 'Facebook',
    classes: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  zalo: {
    label: 'Zalo',
    classes: 'bg-sky-50 text-sky-700 border-sky-200',
  },
};

export default function PlatformBadge({ platform, size = 'sm' }: Props) {
  const meta = PLATFORM_META[platform] ?? { label: platform, classes: 'bg-gray-100 text-gray-600 border-gray-200' };
  const textSize = size === 'md' ? 'text-xs px-2.5 py-1' : 'text-[11px] px-2 py-0.5';
  return (
    <span
      className={`inline-flex items-center rounded-full border font-medium ${textSize} ${meta.classes}`}
    >
      {meta.label}
    </span>
  );
}
