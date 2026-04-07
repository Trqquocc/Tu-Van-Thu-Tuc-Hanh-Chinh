// Knowledge base article editor: title, category, tags, widget binding, file upload, status, save/cancel
import { useState, KeyboardEvent } from 'react';
import { X } from 'lucide-react';
import { KbArticle, KbCategory, KbFile } from '../../data/mock-knowledge-base';
import KnowledgeBaseFileUploadZone from './knowledge-base-file-upload-zone';

interface Props {
  article: KbArticle | null; // null = new article
  categories: KbCategory[];
  widgetOptions?: { id: string; name: string }[];
  onSave: (article: KbArticle) => void;
  onCancel: () => void;
}

let newIdCounter = 100;

export default function KnowledgeBaseEditor({ article, categories, widgetOptions = [], onSave, onCancel }: Props) {
  const [title, setTitle] = useState(article?.title ?? '');
  const [categoryId, setCategoryId] = useState(article?.categoryId ?? (categories[0]?.id ?? ''));
  const [content, setContent] = useState(article?.content ?? '');
  const [status, setStatus] = useState<'published' | 'draft'>(article?.status ?? 'draft');
  const [tags, setTags] = useState<string[]>(article?.tags ?? []);
  const [tagInput, setTagInput] = useState('');
  const [widgetIds, setWidgetIds] = useState<string[]>(article?.widgetIds ?? []);
  const [files, setFiles] = useState<KbFile[]>(article?.files ?? []);

  function handleSave() {
    if (!title.trim()) return;
    const now = new Date();
    const dateStr = `${now.getDate().toString().padStart(2, '0')}/${(now.getMonth() + 1).toString().padStart(2, '0')}/${now.getFullYear()}`;
    onSave({
      id: article?.id ?? `new-${newIdCounter++}`,
      title: title.trim(),
      categoryId,
      content,
      status,
      updatedAt: dateStr,
      tags,
      widgetIds,
      files,
    });
  }

  function addTag() {
    const t = tagInput.trim();
    if (t && !tags.includes(t)) setTags([...tags, t]);
    setTagInput('');
  }

  function handleTagKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); addTag(); }
    if (e.key === 'Backspace' && !tagInput && tags.length) setTags(tags.slice(0, -1));
  }

  function toggleWidget(id: string) {
    setWidgetIds((prev) => prev.includes(id) ? prev.filter((w) => w !== id) : [...prev, id]);
  }

  return (
    <div className="flex flex-col h-full bg-white">
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
        <h2 className="text-sm font-bold text-gray-900">
          {article ? 'Chỉnh sửa bài viết' : 'Bài viết mới'}
        </h2>
        <button onClick={onCancel} className="text-gray-400 hover:text-gray-600 transition-colors">
          <X size={18} />
        </button>
      </div>

      {/* Form */}
      <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
        {/* Title */}
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1.5">Tiêu đề</label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Nhập tiêu đề bài viết..."
            className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />
        </div>

        {/* Category + Status row */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1.5">Danh mục</label>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
            >
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>{cat.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1.5">Trạng thái</label>
            <div className="flex gap-2">
              {(['draft', 'published'] as const).map((s) => (
                <button
                  key={s}
                  onClick={() => setStatus(s)}
                  className={[
                    'flex-1 py-1.5 rounded-lg text-sm font-medium transition-colors border',
                    status === s
                      ? s === 'published'
                        ? 'bg-green-50 border-green-300 text-green-700'
                        : 'bg-gray-100 border-gray-300 text-gray-700'
                      : 'border-gray-200 text-gray-400 hover:bg-gray-50',
                  ].join(' ')}
                >
                  {s === 'published' ? 'Xuất bản' : 'Nháp'}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Tags */}
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1.5">Thẻ nhãn</label>
          <div className="flex flex-wrap gap-1.5 px-3 py-2 border border-gray-200 rounded-lg focus-within:ring-2 focus-within:ring-blue-500 min-h-[38px]">
            {tags.map((tag) => (
              <span key={tag} className="flex items-center gap-1 px-2 py-0.5 bg-blue-100 text-blue-700 text-xs rounded-full">
                {tag}
                <button onClick={() => setTags(tags.filter((t) => t !== tag))} className="hover:opacity-70">
                  <X size={10} />
                </button>
              </span>
            ))}
            <input
              type="text"
              value={tagInput}
              onChange={(e) => setTagInput(e.target.value)}
              onKeyDown={handleTagKeyDown}
              onBlur={addTag}
              placeholder={tags.length === 0 ? 'Nhập thẻ, nhấn Enter hoặc dấu phẩy...' : ''}
              className="flex-1 min-w-[120px] text-sm outline-none bg-transparent"
            />
          </div>
        </div>

        {/* Widget binding */}
        {widgetOptions.length > 0 && (
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1.5">Áp dụng cho widget</label>
            <div className="flex flex-wrap gap-2">
              {widgetOptions.map((w) => (
                <button
                  key={w.id}
                  onClick={() => toggleWidget(w.id)}
                  className={[
                    'px-3 py-1 text-xs rounded-full border transition-colors',
                    widgetIds.includes(w.id)
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'border-gray-200 text-gray-500 hover:border-blue-400 hover:text-blue-600',
                  ].join(' ')}
                >
                  {w.name}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Content */}
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1.5">Nội dung</label>
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Nhập nội dung bài viết..."
            rows={10}
            className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-y leading-relaxed"
          />
        </div>

        {/* File uploads */}
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1.5">Tệp đính kèm</label>
          <KnowledgeBaseFileUploadZone
            articleId={article?.id}
            files={files}
            onFilesChange={setFiles}
          />
        </div>
      </div>

      {/* Actions */}
      <div className="flex justify-end gap-2 px-6 py-4 border-t border-gray-100">
        <button
          onClick={onCancel}
          className="px-4 py-2 text-sm text-gray-600 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
        >
          Hủy
        </button>
        <button
          onClick={handleSave}
          disabled={!title.trim()}
          className="px-4 py-2 text-sm text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors"
        >
          Lưu bài viết
        </button>
      </div>
    </div>
  );
}
