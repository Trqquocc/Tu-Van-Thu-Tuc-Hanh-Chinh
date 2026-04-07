// Workflow rules table: name, status toggle, dates, action menu
import { useState } from 'react';
import { MoreVertical, Pencil, Trash2 } from 'lucide-react';
import { Workflow } from '../../data/mock-workflows';

interface Props {
  workflows: Workflow[];
  onToggleStatus: (id: string) => void;
  onDelete: (id: string) => void;
  onEdit: (workflow: Workflow) => void;
}

function Toggle({ active, onToggle }: { active: boolean; onToggle: () => void }) {
  return (
    <button
      onClick={onToggle}
      className={[
        'relative inline-flex h-5 w-9 items-center rounded-full transition-colors duration-200 focus:outline-none flex-shrink-0',
        active ? 'bg-blue-600' : 'bg-gray-200',
      ].join(' ')}
    >
      <span
        className={[
          'inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform duration-200',
          active ? 'translate-x-4' : 'translate-x-0.5',
        ].join(' ')}
      />
    </button>
  );
}

function ActionMenu({ onEdit, onDelete }: { onEdit: () => void; onDelete: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <button
        onClick={() => setOpen((p) => !p)}
        className="p-1 rounded text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
      >
        <MoreVertical size={15} />
      </button>
      {open && (
        <div
          className="absolute right-0 mt-1 w-36 bg-white rounded-lg shadow-lg border border-gray-100 z-10 py-1"
          onMouseLeave={() => setOpen(false)}
        >
          <button
            onClick={() => { onEdit(); setOpen(false); }}
            className="w-full flex items-center gap-2 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50"
          >
            <Pencil size={13} />
            Chỉnh sửa
          </button>
          <button
            onClick={() => { onDelete(); setOpen(false); }}
            className="w-full flex items-center gap-2 px-3 py-2 text-sm text-red-600 hover:bg-red-50"
          >
            <Trash2 size={13} />
            Xóa
          </button>
        </div>
      )}
    </div>
  );
}

export default function WorkflowTable({ workflows, onToggleStatus, onDelete, onEdit }: Props) {
  if (workflows.length === 0) {
    return (
      <div className="flex items-center justify-center h-48 text-sm text-gray-400">
        Không có quy trình nào
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="bg-gray-50 text-left">
            <th className="px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Tên quy trình</th>
            <th className="px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Trạng thái</th>
            <th className="px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Chỉnh sửa lúc</th>
            <th className="px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Tạo lúc</th>
            <th className="px-4 py-3 w-10"></th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-50">
          {workflows.map((wf) => (
            <tr
              key={wf.id}
              className="hover:bg-gray-50 transition-colors cursor-pointer"
              onDoubleClick={() => onEdit(wf)}
            >
              <td className="px-5 py-3 font-medium text-gray-800">{wf.name}</td>
              <td className="px-4 py-3">
                <div className="flex items-center gap-2">
                  <Toggle
                    active={wf.status === 'active'}
                    onToggle={() => onToggleStatus(wf.id)}
                  />
                  <span className={[
                    'text-xs font-medium',
                    wf.status === 'active' ? 'text-blue-600' : 'text-gray-400',
                  ].join(' ')}>
                    {wf.status === 'active' ? 'Đang hoạt động' : 'Tắt'}
                  </span>
                </div>
              </td>
              <td className="px-4 py-3 text-gray-400 text-xs">{wf.editedAt}</td>
              <td className="px-4 py-3 text-gray-400 text-xs">{wf.createdAt}</td>
              <td className="px-4 py-3">
                <ActionMenu
                  onEdit={() => onEdit(wf)}
                  onDelete={() => onDelete(wf.id)}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
