import { useRef, useState } from 'react';
import { Camera, Loader2 } from 'lucide-react';
import apiClient from '../../api/api-client';

interface Props {
  /** Current avatar URL (empty string = no avatar yet) */
  value: string;
  onChange: (url: string) => void;
}

/** Team avatar upload — click area opens file picker, uploads to POST /api/uploads */
export default function ChannelsAvatarUpload({ value, onChange }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFile(file: File) {
    if (!file.type.startsWith('image/')) {
      setError('Chỉ chấp nhận file ảnh');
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
      onChange(res.data.url);
    } catch {
      setError('Tải ảnh thất bại. Vui lòng thử lại.');
    } finally {
      setUploading(false);
    }
  }

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
    // Reset input so same file can be re-selected
    e.target.value = '';
  }

  return (
    <div className="space-y-1">
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={uploading}
        className="w-24 h-24 border-2 border-dashed border-gray-300 rounded-xl flex flex-col items-center justify-center cursor-pointer hover:border-blue-400 transition-colors overflow-hidden relative group disabled:opacity-60"
      >
        {value ? (
          <>
            <img src={value} alt="avatar" className="w-full h-full object-cover" />
            {/* Hover overlay */}
            <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
              <Camera size={20} className="text-white" />
            </div>
          </>
        ) : uploading ? (
          <Loader2 size={22} className="text-blue-500 animate-spin" />
        ) : (
          <>
            <Camera size={22} className="text-gray-400" />
            <span className="text-xs text-gray-400 mt-1">Tải ảnh lên</span>
          </>
        )}
      </button>
      {error && <p className="text-xs text-red-500">{error}</p>}
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleChange}
      />
    </div>
  );
}
