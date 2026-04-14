// Workflow editor: visual vertical flow builder with trigger → wait → conditions → actions
import { useState } from 'react';
import { ArrowLeft, Save, ChevronDown } from 'lucide-react';
import { Workflow, WorkflowConfig } from '../../data/mock-workflows';
import WorkflowTriggerSelect from './workflow-trigger-select';
import WorkflowWaitCard from './workflow-wait-card';
import WorkflowConditionBuilder from './workflow-condition-builder';
import WorkflowActionBuilder from './workflow-action-builder';

interface Props {
  workflow: Workflow;
  onSave: (updated: Workflow) => void;
  onBack: () => void;
}

// Vertical connector between flow cards
function FlowConnector({ label }: { label?: string }) {
  return (
    <div className="flex flex-col items-center py-1 select-none">
      <div className="w-px h-4 bg-gray-300" />
      <div className="flex items-center gap-1.5">
        <div className="w-px h-2 bg-gray-300" />
        {label && (
          <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-widest px-1">
            {label}
          </span>
        )}
        <div className="w-px h-2 bg-gray-300" />
      </div>
      <ChevronDown size={12} className="text-gray-300 -mt-0.5" />
    </div>
  );
}

export default function WorkflowEditor({ workflow, onSave, onBack }: Props) {
  const [name, setName] = useState(workflow.name);
  const [config, setConfig] = useState<WorkflowConfig>({ ...workflow.config });
  const [nameEditing, setNameEditing] = useState(false);

  function handleSave() {
    const now = new Date();
    const dateStr = `${now.getDate().toString().padStart(2, '0')}/${(now.getMonth() + 1)
      .toString()
      .padStart(2, '0')}/${now.getFullYear()}`;
    onSave({ ...workflow, name, config, editedAt: dateStr });
  }

  function patchConfig(patch: Partial<WorkflowConfig>) {
    setConfig((prev) => ({ ...prev, ...patch }));
  }

  return (
    <div className="flex flex-col h-full bg-gray-50">
      {/* ── Header ── */}
      <div className="flex items-center gap-3 px-6 py-3 bg-white border-b border-gray-100 flex-shrink-0">
        <button
          onClick={onBack}
          className="p-1.5 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
          title="Quay lại"
        >
          <ArrowLeft size={16} />
        </button>

        {/* Editable workflow name */}
        {nameEditing ? (
          <input
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            onBlur={() => setNameEditing(false)}
            onKeyDown={(e) => e.key === 'Enter' && setNameEditing(false)}
            className="flex-1 text-base font-bold text-gray-900 border-b-2 border-blue-400 focus:outline-none bg-transparent py-0.5"
          />
        ) : (
          <button
            onClick={() => setNameEditing(true)}
            className="flex-1 text-left text-base font-bold text-gray-900 hover:text-blue-700 transition-colors truncate"
            title="Nhấn để đổi tên"
          >
            {name}
          </button>
        )}

        <button
          onClick={handleSave}
          className="flex items-center gap-1.5 px-4 py-1.5 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors flex-shrink-0"
        >
          <Save size={14} />
          Lưu quy trình
        </button>
      </div>

      {/* ── Flow canvas ── */}
      <div className="flex-1 overflow-y-auto py-8 px-4">
        <div className="max-w-xl mx-auto space-y-0">

          {/* Trigger */}
          <WorkflowTriggerSelect
            trigger={config.trigger}
            onChange={(trigger) => patchConfig({ trigger })}
          />

          <FlowConnector label="sau đó" />

          {/* Wait */}
          <WorkflowWaitCard
            wait={config.wait}
            onChange={(wait) => patchConfig({ wait })}
          />

          <FlowConnector label="kiểm tra" />

          {/* Conditions */}
          <WorkflowConditionBuilder
            conditions={config.conditions}
            onChange={(conditions) => patchConfig({ conditions })}
          />

          <FlowConnector label="thực hiện" />

          {/* Actions */}
          <WorkflowActionBuilder
            actions={config.actions}
            onChange={(actions) => patchConfig({ actions })}
          />

          {/* Bottom padding */}
          <div className="h-8" />
        </div>
      </div>
    </div>
  );
}
