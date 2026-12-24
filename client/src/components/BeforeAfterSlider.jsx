import { useState } from 'react';
import { MoveHorizontal } from 'lucide-react';
import { SafeImage } from './ui.jsx';

export function BeforeAfterSlider({ beforeSrc, afterSrc, beforeAlt, afterAlt }) {
  const [split, setSplit] = useState(50);

  return (
    <div className="space-y-3">
      <div className="relative rounded-2xl overflow-hidden border border-[#DCE4DF] bg-slate-100 aspect-[4/3] select-none shadow-sm">
        {/* After image (base layer) */}
        <SafeImage
          src={afterSrc}
          alt={afterAlt}
          className="absolute inset-0 w-full h-full object-cover"
        />

        {/* Before image (clipped left layer) */}
        <div
          className="absolute inset-0 overflow-hidden"
          style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}
        >
          <SafeImage
            src={beforeSrc}
            alt={beforeAlt}
            className="w-full h-full object-cover"
          />
        </div>

        {/* Corner labels */}
        <span className="absolute top-3 left-3 px-2.5 py-1 rounded-md bg-slate-900/75 backdrop-blur-sm text-white text-xs font-medium pointer-events-none">
          Before report
        </span>
        <span className="absolute top-3 right-3 px-2.5 py-1 rounded-md bg-[#14532D]/85 backdrop-blur-sm text-white text-xs font-medium pointer-events-none">
          After cleanup
        </span>

        {/* Divider line & handle */}
        <div
          className="absolute inset-y-0 w-0.5 bg-white shadow-[0_0_8px_rgba(0,0,0,0.4)] pointer-events-none"
          style={{ left: `${split}%` }}
        >
          <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-9 h-9 rounded-full bg-white text-[#14532D] shadow-lg border border-slate-200 flex items-center justify-center">
            <MoveHorizontal className="w-4 h-4" aria-hidden="true" />
          </div>
        </div>

        {/* Accessible range input spanning the frame */}
        <input
          type="range"
          min={5}
          max={95}
          value={split}
          onChange={(e) => setSplit(Number(e.target.value))}
          aria-label="Slide to compare before and after cleanup photos"
          className="absolute inset-0 w-full h-full opacity-0 cursor-ew-resize"
        />
      </div>
      <p className="text-xs text-slate-500 text-center">
        Drag across the image to compare an illustrative before-report and verified after-cleanup view.
      </p>
    </div>
  );
}
