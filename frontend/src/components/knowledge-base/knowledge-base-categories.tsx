// Knowledge base category sidebar: search input, total count, add/edit/delete
import { useState } from 'react';
import { Plus, Pencil, Trash2, Check, X, Search } from 'lucide-react';
import { KbCategory } from '../../data/mock-knowledge-base';

interface Props {
  categories: KbCategory[];
  selectedId: string | null;
  totalCount: number;
  onSelect: (id: string) => void;
  onAdd: (name: string) => void;
  onEdit: (id: string, name: string) => void;
  onDelete: (id: string) => void;
}

export default function KnowledgeBaseCategories({
  categories, selectedId, totalCount, onSelect, onAdd, onEdit, onDelete,
}: Props) {
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [search, setSearch] = useState('');

  function handleAdd() {
    if (!newName.trim()) return;
    onAdd(newName.trim());
    setNewName('');
    setAdding(false);
  }

  function startEdit(cat: KbCategory) {
    setEditingId(cat.id);
    setEditName(cat.name);
  }

  function handleEdit() {
    if (!editName.trim() || !editingId) return;
    onEdit(editingId, editName.trim());
    setEditingId(null);
  }

  const filtered = search.trim()
    ? categories.filter((c) => c.name.toLowerCase().includes(search.toLowerCase()))
    : categories;

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between px-4 py-4 border-b border-gray-100">
        <h2 className="text-sm font-bold text-gray-900">Danh mục</h2>
        <button
          onClick={() => setAdding(true)}
          className="p-1.5 rounded-lg text-blue-600 hover:bg-blue-50 transition-colors"
          title="Thêm danh mục"
        >
          <Plus size={16} />
        </button>
      </div>

      {/* Search */}
      <div className="px-3 py-2 border-b border-gray-100">
        <div className="relative">
          <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm danh mục..."
            className="w-full pl-7 pr-2 py-1.5 text-xs border border-gray-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-400"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto py-2">
        {/* All categories */}
        <button
          onClick={() => onSelect('all')}
          className={[
            'w-full flex items-center justify-between px-4 py-2.5 text-sm transition-colors',
            selectedId === 'all' || selectedId === null
              ? 'bg-blue-50 text-blue-700 font-medium'
              : 'text-gray-600 hover:bg-gray-50',
          ].join(' ')}
        >
          <span>Tất cả bài viết</span>
          <span className="text-xs text-gray-400">{totalCount}</span>
        </button>

        {filtered.map((cat) => (
          <div
            key={cat.id}
            className={[
              'group flex items-center px-4 py-2.5 transition-colors cursor-pointer',
              selectedId === cat.id
                ? 'bg-blue-50 text-blue-700'
                : 'text-gray-600 hover:bg-gray-50',
            ].join(' ')}
            onClick={() => onSelect(cat.id)}
          >
            {editingId === cat.id ? (
              <div className="flex items-center gap-1 flex-1" onClick={(e) => e.stopPropagation()}>
                <input
                  autoFocus
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleEdit()}
                  className="flex-1 text-sm px-2 py-0.5 border border-blue-300 rounded focus:outline-none"
                />
                <button onClick={handleEdit} className="text-green-500 hover:text-green-600"><Check size={14} /></button>
                <button onClick={() => setEditingId(null)} className="text-gray-400 hover:text-gray-600"><X size={14} /></button>
              </div>
            ) : (
              <>
                <span className="flex-1 text-sm truncate">{cat.name}</span>
                <span className="text-xs text-gray-400 mr-2">{cat.articleCount}</span>
                <div className="hidden group-hover:flex items-center gap-1">
                  <button onClick={(e) => { e.stopPropagation(); startEdit(cat); }} className="text-gray-400 hover:text-blue-600 transition-colors"><Pencil size={13} /></button>
                  <button onClick={(e) => { e.stopPropagation(); onDelete(cat.id); }} className="text-gray-400 hover:text-red-500 transition-colors"><Trash2 size={13} /></button>
                </div>
              </>
            )}
          </div>
        ))}

        {filtered.length === 0 && search && (
          <p className="px-4 py-3 text-xs text-gray-400 italic">Không tìm thấy danh mục</p>
        )}

        {/* Add new category inline */}
        {adding && (
          <div className="flex items-center gap-1 px-4 py-2">
            <input
              autoFocus
              placeholder="Tên danh mục..."
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
              className="flex-1 text-sm px-2 py-1 border border-blue-300 rounded focus:outline-none"
            />
            <button onClick={handleAdd} className="text-green-500 hover:text-green-600"><Check size={14} /></button>
            <button onClick={() => setAdding(false)} className="text-gray-400 hover:text-gray-600"><X size={14} /></button>
          </div>
        )}
      </div>
    </div>
  );
}
