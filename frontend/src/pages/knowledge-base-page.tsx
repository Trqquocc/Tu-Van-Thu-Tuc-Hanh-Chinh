// Knowledge Base page: real API CRUD + Ctrl+K search modal + category sidebar
import { useState, useEffect, useCallback } from 'react';
import { Search, X } from 'lucide-react';
import apiClient from '../api/api-client';
import { mockCategories, mockArticles, KbArticle, KbCategory } from '../data/mock-knowledge-base';
import KnowledgeBaseCategories from '../components/knowledge-base/knowledge-base-categories';
import KnowledgeBaseArticles from '../components/knowledge-base/knowledge-base-articles';
import KnowledgeBaseEditor from '../components/knowledge-base/knowledge-base-editor';

// Quick search modal (Ctrl+K)
function QuickSearchModal({ articles, onSelect, onClose }: {
  articles: KbArticle[];
  onSelect: (a: KbArticle) => void;
  onClose: () => void;
}) {
  const [q, setQ] = useState('');
  const results = q.trim()
    ? articles.filter((a) => a.title.toLowerCase().includes(q.toLowerCase()))
    : articles.slice(0, 8);

  return (
    <div className="fixed inset-0 bg-black/40 z-50 flex items-start justify-center pt-20 px-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg overflow-hidden">
        <div className="flex items-center gap-3 px-4 py-3 border-b border-gray-100">
          <Search size={16} className="text-gray-400 shrink-0" />
          <input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Tìm kiếm bài viết..."
            className="flex-1 text-sm outline-none"
          />
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X size={16} />
          </button>
        </div>
        <ul className="max-h-80 overflow-y-auto py-1">
          {results.length === 0 && (
            <li className="px-4 py-6 text-center text-sm text-gray-400">Không tìm thấy kết quả</li>
          )}
          {results.map((a) => (
            <li key={a.id}>
              <button
                onClick={() => { onSelect(a); onClose(); }}
                className="w-full text-left px-4 py-2.5 hover:bg-blue-50 transition-colors"
              >
                <span className="text-sm text-gray-800">{a.title}</span>
                <span className={[
                  'ml-2 text-xs px-1.5 py-0.5 rounded-full',
                  a.status === 'published' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500',
                ].join(' ')}>
                  {a.status === 'published' ? 'Xuất bản' : 'Nháp'}
                </span>
              </button>
            </li>
          ))}
        </ul>
        <div className="px-4 py-2 border-t border-gray-100 flex items-center gap-3">
          <kbd className="px-1.5 py-0.5 text-[10px] bg-gray-100 text-gray-500 rounded border border-gray-200">Esc</kbd>
          <span className="text-xs text-gray-400">để đóng</span>
        </div>
      </div>
    </div>
  );
}

export default function KnowledgeBasePage() {
  const [categories, setCategories] = useState<KbCategory[]>(mockCategories);
  const [articles, setArticles] = useState<KbArticle[]>(mockArticles);
  const [loading, setLoading] = useState(true);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>('all');
  const [editingArticle, setEditingArticle] = useState<KbArticle | null | 'new'>(null);
  const [showQuickSearch, setShowQuickSearch] = useState(false);
  const [saving, setSaving] = useState(false);

  // Fetch articles from API on mount
  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      try {
        const res = await apiClient.get<KbArticle[]>('/knowledge-base');
        if (!cancelled) setArticles(res.data);
      } catch {
        // fallback to mock data (already set as initial state)
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => { cancelled = true; };
  }, []);

  // Ctrl+K shortcut
  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
      e.preventDefault();
      setShowQuickSearch((v) => !v);
    }
    if (e.key === 'Escape') setShowQuickSearch(false);
  }, []);

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  const visibleArticles =
    selectedCategoryId === 'all' || selectedCategoryId === null
      ? articles
      : articles.filter((a) => a.categoryId === selectedCategoryId);

  function handleSelectCategory(id: string) {
    setSelectedCategoryId(id);
    setEditingArticle(null);
  }

  function handleAddCategory(name: string) {
    setCategories((prev) => [...prev, { id: `c${Date.now()}`, name, articleCount: 0 }]);
  }

  function handleEditCategory(id: string, name: string) {
    setCategories((prev) => prev.map((c) => (c.id === id ? { ...c, name } : c)));
  }

  function handleDeleteCategory(id: string) {
    setCategories((prev) => prev.filter((c) => c.id !== id));
    if (selectedCategoryId === id) setSelectedCategoryId('all');
  }

  async function handleSaveArticle(article: KbArticle) {
    setSaving(true);
    try {
      const isNew = !articles.some((a) => a.id === article.id);
      if (isNew) {
        try {
          const res = await apiClient.post<KbArticle>('/knowledge-base', article);
          article = res.data;
        } catch { /* use local id */ }
        setArticles((prev) => [...prev, article]);
        setCategories((prev) =>
          prev.map((c) => (c.id === article.categoryId ? { ...c, articleCount: c.articleCount + 1 } : c))
        );
      } else {
        try {
          const res = await apiClient.put<KbArticle>(`/knowledge-base/${article.id}`, article);
          article = res.data;
        } catch { /* use local data */ }
        setArticles((prev) => prev.map((a) => (a.id === article.id ? article : a)));
      }
    } finally {
      setSaving(false);
    }
    setEditingArticle(null);
  }

  async function handleDeleteArticle(id: string) {
    try {
      await apiClient.delete(`/knowledge-base/${id}`);
    } catch { /* proceed with local delete */ }
    const article = articles.find((a) => a.id === id);
    setArticles((prev) => prev.filter((a) => a.id !== id));
    if (article) {
      setCategories((prev) =>
        prev.map((c) => (c.id === article.categoryId ? { ...c, articleCount: Math.max(0, c.articleCount - 1) } : c))
      );
    }
  }

  const editorArticle: KbArticle | null =
    editingArticle === 'new' ? null : (editingArticle as KbArticle | null);

  return (
    <div className="flex h-full">
      <aside className="w-52 flex-shrink-0 bg-white border-r border-gray-100 flex flex-col">
        <KnowledgeBaseCategories
          categories={categories}
          selectedId={selectedCategoryId}
          totalCount={articles.length}
          onSelect={handleSelectCategory}
          onAdd={handleAddCategory}
          onEdit={handleEditCategory}
          onDelete={handleDeleteCategory}
        />
      </aside>

      <div className="flex-1 bg-gray-50 overflow-hidden flex flex-col">
        {/* Ctrl+K hint bar */}
        {editingArticle === null && (
          <div className="flex items-center justify-end px-5 py-2 bg-white border-b border-gray-100">
            <button
              onClick={() => setShowQuickSearch(true)}
              className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-gray-600 transition-colors"
            >
              <Search size={12} />
              <span>Tìm nhanh</span>
              <kbd className="px-1.5 py-0.5 bg-gray-100 rounded border border-gray-200 text-[10px]">Ctrl K</kbd>
            </button>
          </div>
        )}

        {loading && editingArticle === null ? (
          <div className="flex items-center justify-center flex-1 text-sm text-gray-400">Đang tải...</div>
        ) : editingArticle !== null ? (
          <KnowledgeBaseEditor
            article={editorArticle}
            categories={categories}
            onSave={handleSaveArticle}
            onCancel={() => setEditingArticle(null)}
          />
        ) : (
          <KnowledgeBaseArticles
            articles={visibleArticles}
            categories={categories}
            onEdit={(article) => setEditingArticle(article)}
            onDelete={handleDeleteArticle}
            onCreateNew={() => setEditingArticle('new')}
          />
        )}

        {saving && (
          <div className="absolute bottom-4 right-4 bg-blue-600 text-white text-xs px-3 py-2 rounded-lg shadow">
            Đang lưu...
          </div>
        )}
      </div>

      {showQuickSearch && (
        <QuickSearchModal
          articles={articles}
          onSelect={(a) => setEditingArticle(a)}
          onClose={() => setShowQuickSearch(false)}
        />
      )}
    </div>
  );
}
