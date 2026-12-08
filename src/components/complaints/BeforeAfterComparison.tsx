import { useState } from 'react';
import { Columns2, SlidersHorizontal } from 'lucide-react';
import { SafeImage } from '../common/SafeImage';

interface BeforeAfterComparisonProps {
  beforeImage?: string;
  afterImage?: string;
  status: string;
  title?: string;
}

export function BeforeAfterComparison({
  beforeImage,
  afterImage,
  status,
  title = 'Civic repair comparison',
}: BeforeAfterComparisonProps) {
  const [mode, setMode] = useState<'slider' | 'side-by-side'>('slider');
  const [splitPercent, setSplitPercent] = useState<number>(50);

  const hasBothImages = Boolean(beforeImage && afterImage);

  if (!hasBothImages) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500 mb-2">Before · Reported Condition</p>
          <SafeImage
            src={beforeImage}
            alt={`Reported condition: ${title}`}
            className="w-full h-52 object-cover rounded-md"
          />
        </div>
        <div>
          <p className="text-xs font-medium text-slate-500 mb-2">After · Resolution Proof</p>
          <SafeImage
            src={afterImage}
            alt={`Completed repair: ${title}`}
            className="w-full h-52 object-cover rounded-md"
            fallbackLabel={
              status === 'resolved'
                ? 'Resolved without completion photo'
                : 'Awaiting field completion photo'
            }
          />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-slate-500">
          Compare the citizen-reported damage directly against the verified field repair.
        </p>
        <div className="inline-flex items-center p-0.5 bg-slate-100 border border-slate-200 rounded-md">
          <button
            type="button"
            onClick={() => setMode('slider')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded transition-colors ${
              mode === 'slider'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>Interactive Slider</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('side-by-side')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded transition-colors ${
              mode === 'side-by-side'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Columns2 className="h-3.5 w-3.5" />
            <span>Side by Side</span>
          </button>
        </div>
      </div>

      {mode === 'side-by-side' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <span className="text-xs font-semibold text-slate-600">Before · Reported Damage</span>
            <SafeImage
              src={beforeImage}
              alt={`Before repair: ${title}`}
              className="w-full h-60 object-cover rounded-md border border-slate-200"
            />
          </div>
          <div className="space-y-1.5">
            <span className="text-xs font-semibold text-[#15803D]">After · Verified Repair</span>
            <SafeImage
              src={afterImage}
              alt={`After repair: ${title}`}
              className="w-full h-60 object-cover rounded-md border border-slate-200"
            />
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          <div className="relative w-full h-72 sm:h-80 rounded-lg overflow-hidden border border-slate-200 bg-slate-100 select-none">
            {/* Base layer: After (Resolved) */}
            <SafeImage
              src={afterImage}
              alt={`After repair: ${title}`}
              className="absolute inset-0 w-full h-full object-cover"
            />

            {/* Clipped top layer: Before (Reported) */}
            <div
              className="absolute inset-0 overflow-hidden"
              style={{ clipPath: `inset(0 ${100 - splitPercent}% 0 0)` }}
            >
              <SafeImage
                src={beforeImage}
                alt={`Before repair: ${title}`}
                className="w-full h-full object-cover"
              />
            </div>

            {/* Vertical divider line */}
            <div
              className="absolute top-0 bottom-0 w-0.5 bg-white shadow-[0_0_8px_rgba(15,23,42,0.7)] pointer-events-none"
              style={{ left: `${splitPercent}%` }}
            >
              <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-8 h-8 rounded-full bg-[#0F2544] text-white border-2 border-white shadow-md flex items-center justify-center text-[10px] font-bold">
                &#8596;
              </div>
            </div>

            {/* Corner labels */}
            <span className="absolute top-3 left-3 px-2 py-0.5 rounded bg-slate-900/75 text-white text-[11px] font-semibold pointer-events-none">
              BEFORE
            </span>
            <span className="absolute top-3 right-3 px-2 py-0.5 rounded bg-[#15803D]/90 text-white text-[11px] font-semibold pointer-events-none">
              AFTER REPAIR
            </span>

            {/* Invisible accessible range overlay for smooth mouse/touch drag */}
            <input
              type="range"
              min={0}
              max={100}
              value={splitPercent}
              onChange={(e) => setSplitPercent(Number(e.target.value))}
              aria-label="Slide to compare before and after repair photos"
              className="absolute inset-0 w-full h-full opacity-0 cursor-ew-resize"
            />
          </div>
          <div className="flex items-center justify-between text-[11px] text-slate-500">
            <span>Drag left or right across the photo to inspect the repair</span>
            <span className="font-mono tabular-nums">{splitPercent}% Before</span>
          </div>
        </div>
      )}
    </div>
  );
}

export default BeforeAfterComparison;
