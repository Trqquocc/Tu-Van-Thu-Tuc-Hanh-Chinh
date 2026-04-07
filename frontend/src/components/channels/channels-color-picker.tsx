import { useState, useRef, useCallback, useEffect } from 'react';
import { hsvToHex, hexToHsv, isValidHex } from './channels-color-picker-utils';

const PRESET_COLORS = ['#2563EB', '#0369A1', '#2563EB', '#DC2626', '#16A34A', '#D97706', '#DB2777', '#374151'];

// ── Saturation / Brightness panel ─────────────────────────────────────────────

function SatBrightPanel({
  hue, sat, bright, onChange,
}: {
  hue: number; sat: number; bright: number;
  onChange: (s: number, v: number) => void;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);

  const pick = useCallback((e: MouseEvent | React.MouseEvent) => {
    const el = panelRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    onChange(x, 1 - y);
  }, [onChange]);

  useEffect(() => {
    const onMove = (e: MouseEvent) => { if (dragging.current) pick(e); };
    const onUp = () => { dragging.current = false; };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [pick]);

  return (
    <div
      ref={panelRef}
      className="relative w-full rounded-lg cursor-crosshair select-none"
      style={{ height: 150 }}
      onMouseDown={(e) => { dragging.current = true; pick(e); }}
    >
      <div className="absolute inset-0 rounded-lg" style={{ backgroundColor: hsvToHex(hue, 1, 1) }} />
      <div className="absolute inset-0 rounded-lg" style={{ background: 'linear-gradient(to right,#fff,transparent)' }} />
      <div className="absolute inset-0 rounded-lg" style={{ background: 'linear-gradient(to bottom,transparent,#000)' }} />
      {/* Cursor dot */}
      <div
        className="absolute w-3.5 h-3.5 rounded-full border-2 border-white shadow-md pointer-events-none"
        style={{
          left: `${sat * 100}%`,
          top: `${(1 - bright) * 100}%`,
          transform: 'translate(-50%,-50%)',
          backgroundColor: hsvToHex(hue, sat, bright),
        }}
      />
    </div>
  );
}

// ── Hue slider ─────────────────────────────────────────────────────────────────

function HueSlider({ hue, onChange }: { hue: number; onChange: (h: number) => void }) {
  const sliderRef = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);

  const pick = useCallback((e: MouseEvent | React.MouseEvent) => {
    const el = sliderRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    onChange(Math.round(x * 360));
  }, [onChange]);

  useEffect(() => {
    const onMove = (e: MouseEvent) => { if (dragging.current) pick(e); };
    const onUp = () => { dragging.current = false; };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [pick]);

  return (
    <div
      ref={sliderRef}
      className="relative h-4 rounded-full cursor-pointer select-none mt-3"
      style={{ background: 'linear-gradient(to right,#f00,#ff0,#0f0,#0ff,#00f,#f0f,#f00)' }}
      onMouseDown={(e) => { dragging.current = true; pick(e); }}
    >
      <div
        className="absolute top-1/2 w-4 h-4 rounded-full border-2 border-white shadow-md pointer-events-none"
        style={{
          left: `${(hue / 360) * 100}%`,
          transform: 'translate(-50%,-50%)',
          backgroundColor: hsvToHex(hue, 1, 1),
        }}
      />
    </div>
  );
}

// ── Main component ─────────────────────────────────────────────────────────────

interface Props {
  value: string;
  onChange: (hex: string) => void;
}

export default function ChannelsColorPicker({ value, onChange }: Props) {
  const init = hexToHsv(isValidHex(value) ? value : '#2563EB');
  const [hue, setHue] = useState(init.h);
  const [sat, setSat] = useState(init.s);
  const [bright, setBright] = useState(init.v);
  const [hexInput, setHexInput] = useState(value);

  // Sync when parent changes value (e.g. preset swatch click from outside)
  useEffect(() => {
    if (isValidHex(value) && value.toLowerCase() !== hexInput.toLowerCase()) {
      const hsv = hexToHsv(value);
      setHue(hsv.h); setSat(hsv.s); setBright(hsv.v);
      setHexInput(value);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  function emitHsv(h: number, s: number, v: number) {
    const hex = hsvToHex(h, s, v);
    setHexInput(hex);
    onChange(hex);
  }

  function handleSatBright(s: number, v: number) { setSat(s); setBright(v); emitHsv(hue, s, v); }
  function handleHue(h: number) { setHue(h); emitHsv(h, sat, bright); }

  function handleHexInput(raw: string) {
    setHexInput(raw);
    const hex = raw.startsWith('#') ? raw : `#${raw}`;
    if (isValidHex(hex)) {
      const hsv = hexToHsv(hex);
      setHue(hsv.h); setSat(hsv.s); setBright(hsv.v);
      onChange(hex);
    }
  }

  function handlePreset(hex: string) {
    const hsv = hexToHsv(hex);
    setHue(hsv.h); setSat(hsv.s); setBright(hsv.v);
    setHexInput(hex);
    onChange(hex);
  }

  const currentHex = hsvToHex(hue, sat, bright);

  return (
    <div className="space-y-3 w-full max-w-xs">
      <SatBrightPanel hue={hue} sat={sat} bright={bright} onChange={handleSatBright} />
      <HueSlider hue={hue} onChange={handleHue} />

      {/* Hex input + preview */}
      <div className="flex items-center gap-2 mt-1">
        <div className="w-8 h-8 rounded-lg border border-gray-300 flex-shrink-0" style={{ backgroundColor: currentHex }} />
        <input
          type="text"
          value={hexInput}
          onChange={(e) => handleHexInput(e.target.value)}
          className="flex-1 px-2 py-1.5 text-xs border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 font-mono uppercase"
          placeholder="#2563EB"
          maxLength={7}
          spellCheck={false}
        />
      </div>

      {/* Preset swatches */}
      <div className="flex flex-wrap gap-2">
        {PRESET_COLORS.map((c) => (
          <button
            key={c}
            onClick={() => handlePreset(c)}
            title={c}
            className={`w-7 h-7 rounded-full border-2 transition-transform hover:scale-110 ${
              currentHex.toLowerCase() === c.toLowerCase() ? 'border-gray-800 scale-110' : 'border-transparent'
            }`}
            style={{ backgroundColor: c }}
          />
        ))}
      </div>
    </div>
  );
}
