// File upload zone for knowledge base articles: drag & drop + click to upload
import { useState, useRef, DragEvent, ChangeEvent } from 'react';
import { Upload, X, FileText, Download } from 'lucide-react';
import apiClient from '../../api/api-client';
import { KbFile } from '../../data/mock-knowledge-base';

interface Props {
  articleId?: string; // undefined for new articles (upload after save)
  files: KbFile[];
  onFilesChange: (files: KbFile[]) => void;
}

function formatSize(bytes?: number): string {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function KnowledgeBaseFileUploadZone({ articleId, files, onFilesChange }: Props) {
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  async function uploadFile(file: File) {
    if (!articleId) {
      // Queue locally – will upload after article is saved
      const localFile: KbFile = {
        id: `local-${Date.now()}`,
        name: file.name,
        url: URL.createObjectURL(file),
        size: file.size,
        uploadedAt: new Date().toISOString(),
      };
      onFilesChange([...files, localFile]);
      return;
    }

    setUploading(true);
    setError(null);
    try {
      const form = new FormData();
      form.append('file', file);
      const res = await apiClient.post<KbFile>(`/knowledge-base/${articleId}/files`, form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      onFilesChange([...files, res.data]);
    } catch {
      setError('Tải lên thất bại. Vui lòng thử lại.');
    } finally {
      setUploading(false);
    }
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragging(false);
    const dropped = Array.from(e.dataTransfer.files);
    dropped.forEach(uploadFile);
  }

  function handleChange(e: ChangeEvent<HTMLInputElement>) {
    const selected = Array.from(e.target.files ?? []);
    selected.forEach(uploadFile);
    e.target.value = '';
  }

  function removeFile(id: string) {
    onFilesChange(files.filter((f) => f.id !== id));
  }

  return (
    <div className="space-y-3">
      {/* Drop zone */}
      <div
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        onClick={() => inputRef.current?.click()}
        className={[
          'border-2 border-dashed rounded-lg px-4 py-5 text-center cursor-pointer transition-colors',
          dragging ? 'border-blue-400 bg-blue-50' : 'border-gray-200 hover:border-blue-300 hover:bg-gray-50',
        ].join(' ')}
      >
        <Upload size={20} className="mx-auto text-gray-300 mb-2" />
        <p className="text-xs text-gray-400">
          {uploading ? 'Đang tải lên...' : 'Kéo thả tệp vào đây hoặc nhấp để chọn'}
        </p>
        <input ref={inputRef} type="file" multiple className="hidden" onChange={handleChange} />
      </div>

      {error && <p className="text-xs text-red-500">{error}</p>}

      {/* Uploaded files list */}
      {files.length > 0 && (
        <ul className="space-y-1.5">
          {files.map((f) => (
            <li key={f.id} className="flex items-center gap-2 px-3 py-2 bg-gray-50 rounded-lg border border-gray-100">
              <FileText size={14} className="text-blue-400 shrink-0" />
              <span className="flex-1 text-xs text-gray-700 truncate">{f.name}</span>
              {f.size && <span className="text-[10px] text-gray-400 shrink-0">{formatSize(f.size)}</span>}
              <a
                href={f.url}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="text-gray-400 hover:text-blue-600 transition-colors"
              >
                <Download size={12} />
              </a>
              <button onClick={() => removeFile(f.id)} className="text-gray-300 hover:text-red-500 transition-colors">
                <X size={12} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
