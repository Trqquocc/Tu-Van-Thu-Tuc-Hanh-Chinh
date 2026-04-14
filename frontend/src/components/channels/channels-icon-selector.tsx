import { useRef, useState } from 'react';
import { Upload, Loader2 } from 'lucide-react';
import apiClient from '../../api/api-client';

const PRESET_ICONS = ['💬', '🤖', '📞'];

interface Props {
  /** Current selected icon — either an emoji string or a URL */
  value: string;
  onChange: (icon: string) => void;
}

/** Icon selector — preset emojis + custom image/SVG upload */
export default function ChannelsIconSelector({ value, onChange }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadedIcons, setUploadedIcons] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  async function handleFile(file: File) {
    const allowed = ['image/png', 'image/jpeg', 'image/gif', 'image/webp', 'image/svg+xml'];
    if (!allowed.includes(file.type)) {
      setError('Chỉ chấp nhận PNG, JPG, GIF, WebP hoặc SVG');
      return;
    }
    setError(null);
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await apiClient.post<{ url: string }>('/uploads', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      const url = res.data.url;
      setUploadedIcons((prev) => [...prev, url]);
      onChange(url);
    } catch {
      setError('Tải icon thất bại. Vui lòng thử lại.');
    } finally {
      setUploading(false);
    }
  }

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
    e.target.value = '';
  }

  const allOptions = [...PRESET_ICONS, ...uploadedIcons];

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-3 items-center">
        {allOptions.map((icon) => {
          const isUrl = icon.startsWith('http') || icon.startsWith('/');
          const isSelected = value === icon;
          return (
            <button
              key={icon}
              type="button"
              onClick={() => onChange(icon)}
              className={`w-12 h-12 rounded-xl border-2 flex items-center justify-center transition-all overflow-hidden ${
                isSelected
                  ? 'border-blue-600 bg-blue-50'
                  : 'border-gray-200 hover:border-blue-300'
              }`}
            >
              {isUrl ? (
                <img src={icon} alt="icon" className="w-8 h-8 object-contain" />
              ) : (
                <span className="text-2xl">{icon}</span>
              )}
            </button>
          );
        })}

        {/* Upload button */}
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
          className="w-12 h-12 rounded-xl border-2 border-dashed border-gray-300 flex flex-col items-center justify-center hover:border-blue-400 transition-colors disabled:opacity-60"
          title="Tải icon lên"
        >
          {uploading ? (
            <Loader2 size={16} className="text-blue-500 animate-spin" />
          ) : (
            <>
              <Upload size={14} className="text-gray-400" />
              <span className="text-[9px] text-gray-400 mt-0.5 leading-tight">Tải lên</span>
            </>
          )}
        </button>
      </div>

      {error && <p className="text-xs text-red-500">{error}</p>}

      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/gif,image/webp,image/svg+xml"
        className="hidden"
        onChange={handleChange}
      />
    </div>
  );
}
