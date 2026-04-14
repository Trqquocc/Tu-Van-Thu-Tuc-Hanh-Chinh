// Workflow page: filter tabs + rules table + template picker modal + inline editor
import { useState } from 'react';
import { Plus } from 'lucide-react';
import { mockWorkflows, Workflow, WorkflowTemplate, emptyConfig } from '../data/mock-workflows';
import WorkflowTable from '../components/workflow/workflow-table';
import WorkflowTemplatePicker from '../components/workflow/workflow-template-picker';
import WorkflowEditor from '../components/workflow/workflow-editor';

type FilterTab = 'all' | 'active' | 'inactive';

const TABS: { label: string; value: FilterTab }[] = [
  { label: 'Tất cả', value: 'all' },
  { label: 'Đang hoạt động', value: 'active' },
  { label: 'Tắt', value: 'inactive' },
];

export default function WorkflowPage() {
  const [workflows, setWorkflows] = useState<Workflow[]>(mockWorkflows);
  const [activeTab, setActiveTab] = useState<FilterTab>('all');
  const [showPicker, setShowPicker] = useState(false);
  // null = list view; Workflow = editor view
  const [editingWorkflow, setEditingWorkflow] = useState<Workflow | null>(null);

  const filtered = workflows.filter((wf) => {
    if (activeTab === 'all') return true;
    return wf.status === activeTab;
  });

  function handleToggleStatus(id: string) {
    setWorkflows((prev) =>
      prev.map((wf) =>
        wf.id === id ? { ...wf, status: wf.status === 'active' ? 'inactive' : 'active' } : wf
      )
    );
  }

  function handleDelete(id: string) {
    setWorkflows((prev) => prev.filter((wf) => wf.id !== id));
  }

  function handleSelectTemplate(template: WorkflowTemplate) {
    const now = new Date();
    const dateStr = `${now.getDate().toString().padStart(2, '0')}/${(now.getMonth() + 1)
      .toString()
      .padStart(2, '0')}/${now.getFullYear()}`;
    const newWf: Workflow = {
      id: `w${Date.now()}`,
      name: template.name === 'Trống' ? 'Quy trình mới' : template.name,
      status: 'inactive',
      editedAt: dateStr,
      createdAt: dateStr,
      config: emptyConfig(),
    };
    setWorkflows((prev) => [newWf, ...prev]);
    setShowPicker(false);
    // Open editor immediately after creating from template
    setEditingWorkflow(newWf);
  }

  function handleSaveWorkflow(updated: Workflow) {
    setWorkflows((prev) =>
      prev.map((wf) => (wf.id === updated.id ? updated : wf))
    );
    setEditingWorkflow(null);
  }

  // ── Editor view ──────────────────────────────────────────────────────────
  if (editingWorkflow) {
    return (
      <WorkflowEditor
        workflow={editingWorkflow}
        onSave={handleSaveWorkflow}
        onBack={() => setEditingWorkflow(null)}
      />
    );
  }

  // ── List view ────────────────────────────────────────────────────────────
  return (
    <div className="flex h-full">
      {/* Left filter panel */}
      <aside className="w-44 flex-shrink-0 bg-white border-r border-gray-100 py-4">
        <div className="px-4 mb-4">
          <h2 className="text-base font-bold text-gray-900">Quy trình</h2>
        </div>
        <nav className="space-y-0.5">
          {TABS.map((tab) => (
            <button
              key={tab.value}
              onClick={() => setActiveTab(tab.value)}
              className={[
                'w-full text-left px-4 py-2.5 text-sm transition-colors',
                activeTab === tab.value
                  ? 'bg-blue-50 text-blue-700 font-medium border-r-2 border-blue-600'
                  : 'text-gray-600 hover:bg-gray-50',
              ].join(' ')}
            >
              {tab.label}
            </button>
          ))}
        </nav>
      </aside>

      {/* Main content */}
      <div className="flex-1 bg-gray-50 flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 bg-white border-b border-gray-100">
          <h1 className="text-base font-bold text-gray-900">
            {TABS.find((t) => t.value === activeTab)?.label}
            <span className="ml-2 text-sm font-normal text-gray-400">({filtered.length})</span>
          </h1>
          <button
            onClick={() => setShowPicker(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors"
          >
            <Plus size={14} />
            Tạo quy trình mới
          </button>
        </div>

        <div className="flex-1 overflow-y-auto bg-white mx-6 my-4 rounded-xl border border-gray-100 shadow-sm">
          <WorkflowTable
            workflows={filtered}
            onToggleStatus={handleToggleStatus}
            onDelete={handleDelete}
            onEdit={setEditingWorkflow}
          />
        </div>
      </div>

      {showPicker && (
        <WorkflowTemplatePicker
          onSelect={handleSelectTemplate}
          onClose={() => setShowPicker(false)}
        />
      )}
    </div>
  );
}
