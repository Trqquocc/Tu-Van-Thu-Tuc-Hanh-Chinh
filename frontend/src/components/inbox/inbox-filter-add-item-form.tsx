// Inline form to add a new colored label or topic in the inbox filter sidebar
import { useState, useRef, useEffect } from 'react';

export interface ColoredItem {
  name: string;
  color: string;
}

export const PRESET_COLORS = [
  '#F59E0B', '#3B82F6', '#10B981', '#8B5CF6',
  '#EC4899', '#EF4444', '#06B6D4', '#F97316',
];

interface Props {
  onAdd: (item: ColoredItem) => void;
  onCancel: () => void;
  placeholder: string;
}

export default function AddItemForm({ onAdd, onCancel, placeholder }: Props) {
  const [name, setName] = useState('');
  const [color, setColor] = useState(PRESET_COLORS[0]);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  function handleAdd() {
    const trimmed = name.trim();
    if (!trimmed) return;
    onAdd({ name: trimmed, color });
    setName('');
  }

  return (
    <div className="mt-1.5 px-2 space-y-1.5">
      <input
        ref={inputRef}
        type="text"
        value={name}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
        placeholder={placeholder}
        className="w-full px-2 py-1 text-xs border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
      />
      {/* Color swatches */}
      <div className="flex gap-1 flex-wrap">
        {PRESET_COLORS.map((c) => (
          <button
            key={c}
            onClick={() => setColor(c)}
            className={`w-4 h-4 rounded-full border-2 transition-all ${color === c ? 'border-gray-700 scale-110' : 'border-transparent'}`}
            style={{ backgroundColor: c }}
            title={c}
          />
        ))}
      </div>
      <div className="flex gap-1.5">
        <button
          onClick={handleAdd}
          className="text-xs px-2 py-1 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
        >
          Thêm
        </button>
        <button
          onClick={onCancel}
          className="text-xs px-2 py-1 text-gray-500 hover:text-gray-700"
        >
          Hủy
        </button>
      </div>
    </div>
  );
}
