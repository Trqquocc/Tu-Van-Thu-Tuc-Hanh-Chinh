// Bulk action bar: shown when customers are selected. Actions: set type, delete
import { useState } from 'react';
import { UserPlus, UserMinus, Trash2, X } from 'lucide-react';
import apiClient from '../../api/api-client';

interface Props {
  selectedIds: string[];
  onClear: () => void;
  onDone: () => void;
}

export default function CustomersBulkActions({ selectedIds, onClear, onDone }: Props) {
  const [loading, setLoading] = useState(false);

  const count = selectedIds.length;

  async function handleSetType(type: string) {
    setLoading(true);
    try {
      await apiClient.post('/visitors/bulk/update-type', { ids: selectedIds, type });
      onDone();
    } catch (err) {
      alert('Cập nhật loại khách hàng thất bại. Vui lòng thử lại.');
      console.error('Bulk update type failed:', err);
    } finally {
      setLoading(false);
    }
  }

  async function handleDelete() {
    if (!confirm(`Xoá ${count} khách hàng? Hành động này không thể hoàn tác.`)) return;
    setLoading(true);
    try {
      await apiClient.post('/visitors/bulk/delete', { ids: selectedIds });
      onDone();
    } catch (err) {
      alert('Xoá khách hàng thất bại. Vui lòng thử lại.');
      console.error('Bulk delete failed:', err);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex items-center gap-3 px-4 py-2.5 bg-blue-600 text-white text-sm">
      <span className="font-medium">Đã chọn {count} khách hàng</span>

      <div className="flex items-center gap-1 ml-4">
        <button
          onClick={() => handleSetType('customer')}
          disabled={loading}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-white/20 rounded-md hover:bg-white/30 transition-colors disabled:opacity-50"
        >
          <UserPlus size={14} />
          Thêm khách hàng
        </button>
        <button
          onClick={() => handleSetType('guest')}
          disabled={loading}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-white/20 rounded-md hover:bg-white/30 transition-colors disabled:opacity-50"
        >
          <UserMinus size={14} />
          Bỏ khách hàng
        </button>
        <button
          onClick={handleDelete}
          disabled={loading}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-red-500/80 rounded-md hover:bg-red-500 transition-colors disabled:opacity-50"
        >
          <Trash2 size={14} />
          Xoá
        </button>
      </div>

      <button
        onClick={onClear}
        className="ml-auto p-1 hover:bg-white/20 rounded transition-colors"
        title="Bỏ chọn"
      >
        <X size={16} />
      </button>
    </div>
  );
}
