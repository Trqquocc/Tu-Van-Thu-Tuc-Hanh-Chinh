import { useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';

interface Props {
  title: string;
  children: React.ReactNode;
  defaultOpen?: boolean;
  danger?: boolean;
  /** HTML id forwarded to the root wrapper div for scroll-to-section anchoring */
  id?: string;
  /** Optional element rendered in the header row (right of title, left of chevron) */
  headerExtra?: React.ReactNode;
}

/** Reusable collapsible card section for the channels page layout */
export default function ChannelsCollapsibleSection({
  title,
  children,
  defaultOpen = true,
  danger = false,
  id,
  headerExtra,
}: Props) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div
      id={id}
      className={`bg-white rounded-2xl border mb-4 transition-shadow duration-200 ${
        danger ? 'border-red-200' : 'border-slate-200'
      } ${open ? 'shadow-sm' : ''}`}
    >
      <div
        className={`flex items-center px-5 py-4 rounded-2xl transition-colors ${
          danger ? 'hover:bg-red-50/50' : 'hover:bg-slate-50/80'
        }`}
      >
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="flex-1 flex items-center gap-2 text-left cursor-pointer"
        >
          <h2
            className={`text-[15px] font-bold ${danger ? 'text-red-600' : 'text-slate-800'}`}
          >
            {title}
          </h2>
        </button>
        {headerExtra && (
          /* Stop click from toggling collapse */
          <div
            onClick={(e) => e.stopPropagation()}
            className="mr-3 shrink-0"
          >
            {headerExtra}
          </div>
        )}
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors shrink-0 cursor-pointer ${
            open ? 'bg-blue-50 text-blue-600' : 'bg-slate-100 text-slate-400'
          }`}
        >
          {open ? (
            <ChevronDown size={16} className="flex-shrink-0" />
          ) : (
            <ChevronRight size={16} className="flex-shrink-0" />
          )}
        </button>
      </div>
      {open && (
        <div className="px-6 pb-6 pt-1 border-t border-slate-100">
          {children}
        </div>
      )}
    </div>
  );
}
