// Workflow template picker modal: 10 template cards
import { X } from 'lucide-react';
import { workflowTemplates, WorkflowTemplate } from '../../data/mock-workflows';

interface Props {
  onSelect: (template: WorkflowTemplate) => void;
  onClose: () => void;
}

export default function WorkflowTemplatePicker({ onSelect, onClose }: Props) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl mx-4 max-h-[85vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 flex-shrink-0">
          <div>
            <h2 className="text-base font-bold text-gray-900">Chọn mẫu quy trình</h2>
            <p className="text-xs text-gray-400 mt-0.5">Chọn mẫu có sẵn hoặc bắt đầu từ đầu</p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 transition-colors">
            <X size={18} />
          </button>
        </div>

        {/* Template grid */}
        <div className="flex-1 overflow-y-auto p-6">
          <div className="grid grid-cols-2 gap-3">
            {workflowTemplates.map((tpl) => (
              <button
                key={tpl.id}
                onClick={() => onSelect(tpl)}
                className="flex items-start gap-3 p-4 rounded-xl border border-gray-100 bg-white hover:border-blue-300 hover:bg-blue-50 transition-all text-left group"
              >
                <span className="text-2xl flex-shrink-0 mt-0.5">{tpl.icon}</span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-gray-800 group-hover:text-blue-700 transition-colors">
                    {tpl.name}
                  </p>
                  <p className="text-xs text-gray-500 mt-0.5 leading-relaxed line-clamp-2">
                    {tpl.description}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
