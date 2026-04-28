// User reports panel — Role 3 submits up; Role 2 handles inbox.
// Single component; layout adapts per role.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Send, X } from 'lucide-react';
import apiClient from '../../api/api-client';
import { useAuth } from '../../contexts/auth-context';
import { useCapabilities } from '../../contexts/capabilities-context';
import { Role } from '../../config/permissions';

interface UserReport {
  id: string;
  type: 'bug' | 'escalation' | 'request' | 'feedback';
  subject: string;
  body: string;
  status: 'open' | 'in_progress' | 'resolved' | 'dismissed';
  author_name: string | null;
  assignee_id: string | null;
  assignee_name: string | null;
  resolution: string | null;
  created_at: string;
  updated_at: string;
}

const TYPE_LABELS: Record<UserReport['type'], string> = {
  bug: 'Lỗi kỹ thuật',
  escalation: 'Cần xử lý gấp',
  request: 'Yêu cầu',
  feedback: 'Góp ý',
};

const STATUS_LABELS: Record<UserReport['status'], string> = {
  open: 'Chờ xử lý',
  in_progress: 'Đang xử lý',
  resolved: 'Đã xử lý',
  dismissed: 'Đã bỏ qua',
};

const STATUS_COLORS: Record<UserReport['status'], string> = {
  open: 'bg-amber-50 text-amber-700 border-amber-200',
  in_progress: 'bg-blue-50 text-blue-700 border-blue-200',
  resolved: 'bg-green-50 text-green-700 border-green-200',
  dismissed: 'bg-gray-50 text-gray-600 border-gray-200',
};

function SubmitModal({ onClose, onSubmitted }: { onClose: () => void; onSubmitted: () => void }) {
  const [type, setType] = useState<UserReport['type']>('request');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit() {
    if (!subject.trim() || !body.trim()) {
      setError('Vui lòng nhập đủ tiêu đề và nội dung');
      return;
    }
    setSending(true);
    setError('');
    try {
      await apiClient.post('/user-reports', {
        type,
        subject: subject.trim(),
        body: body.trim(),
      });
      onSubmitted();
      onClose();
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Không thể gửi báo cáo');
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg mx-4">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <h2 className="text-base font-bold text-gray-900">Gửi báo cáo</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X size={18} />
          </button>
        </div>
        <div className="px-6 py-5 space-y-3">
          {error && <div className="px-3 py-2 text-sm text-red-600 bg-red-50 rounded-lg">{error}</div>}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Loại</label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value as UserReport['type'])}
              className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg bg-white"
            >
              {Object.entries(TYPE_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Tiêu đề</label>
            <input
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Ngắn gọn, rõ ràng"
              className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Nội dung</label>
            <textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Mô tả chi tiết..."
              rows={6}
              className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg"
            />
          </div>
        </div>
        <div className="flex justify-end gap-2 px-6 py-4 border-t border-gray-100">
          <button onClick={onClose} className="px-4 py-2 text-sm text-gray-600 bg-gray-100 rounded-lg">
            Hủy
          </button>
          <button
            onClick={handleSubmit}
            disabled={sending}
            className="flex items-center gap-2 px-4 py-2 text-sm text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-60"
          >
            <Send size={14} />
            {sending ? 'Đang gửi...' : 'Gửi'}
          </button>
        </div>
      </div>
    </div>
  );
}

function ReportDetailDrawer({
  report,
  canHandle,
  onClose,
  onChanged,
}: {
  report: UserReport;
  canHandle: boolean;
  onClose: () => void;
  onChanged: () => void;
}) {
  const [resolution, setResolution] = useState(report.resolution || '');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  async function act(status: 'resolved' | 'dismissed') {
    if (!resolution.trim()) {
      setError('Cần nhập lý do/giải pháp');
      return;
    }
    setPending(true);
    setError('');
    try {
      await apiClient.patch(`/user-reports/${report.id}/status`, { status, resolution: resolution.trim() });
      onChanged();
      onClose();
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Không cập nhật được');
    } finally {
      setPending(false);
    }
  }

  async function assign() {
    setPending(true);
    try {
      await apiClient.patch(`/user-reports/${report.id}/assign`, {});
      onChanged();
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Không nhận được');
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/30" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="h-full w-full max-w-lg bg-white shadow-xl overflow-y-auto"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <div>
            <div className="text-xs text-gray-400">{TYPE_LABELS[report.type]}</div>
            <h3 className="text-sm font-bold text-gray-900">{report.subject}</h3>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X size={18} />
          </button>
        </div>
        <div className="px-6 py-5 space-y-4 text-sm">
          <div className="flex items-center gap-2 text-xs">
            <span
              className={[
                'inline-flex px-2 py-0.5 rounded-full border',
                STATUS_COLORS[report.status],
              ].join(' ')}
            >
              {STATUS_LABELS[report.status]}
            </span>
            {report.assignee_name && (
              <span className="text-gray-500">Xử lý bởi: {report.assignee_name}</span>
            )}
          </div>
          <div>
            <div className="text-xs text-gray-400 mb-1">Người gửi</div>
            <div>{report.author_name || '—'}</div>
          </div>
          <div>
            <div className="text-xs text-gray-400 mb-1">Nội dung</div>
            <div className="whitespace-pre-wrap text-gray-700 bg-gray-50 p-3 rounded-lg">{report.body}</div>
          </div>

          {canHandle && report.status !== 'resolved' && report.status !== 'dismissed' && (
            <>
              {!report.assignee_id && (
                <button
                  onClick={assign}
                  disabled={pending}
                  className="w-full py-2 text-sm text-white bg-blue-600 rounded-lg hover:bg-blue-700"
                >
                  Tôi nhận xử lý
                </button>
              )}
              <div>
                <div className="text-xs text-gray-400 mb-1">Giải pháp / Lý do</div>
                <textarea
                  value={resolution}
                  onChange={(e) => setResolution(e.target.value)}
                  rows={4}
                  placeholder="Bắt buộc khi đóng/bỏ qua báo cáo"
                  className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg"
                />
              </div>
              {error && <div className="px-3 py-2 text-sm text-red-600 bg-red-50 rounded-lg">{error}</div>}
              <div className="flex gap-2">
                <button
                  onClick={() => act('resolved')}
                  disabled={pending}
                  className="flex-1 py-2 text-sm text-white bg-green-600 rounded-lg hover:bg-green-700"
                >
                  Đã xử lý
                </button>
                <button
                  onClick={() => act('dismissed')}
                  disabled={pending}
                  className="flex-1 py-2 text-sm text-white bg-gray-600 rounded-lg hover:bg-gray-700"
                >
                  Bỏ qua
                </button>
              </div>
            </>
          )}

          {report.resolution && (
            <div>
              <div className="text-xs text-gray-400 mb-1">Kết quả xử lý</div>
              <div className="whitespace-pre-wrap text-gray-700 bg-gray-50 p-3 rounded-lg">
                {report.resolution}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function ReportsUserReports() {
  const { currentAgent } = useAuth();
  const role = (currentAgent?.role || 'agent') as Role;
  const { has } = useCapabilities();
  const canHandle = role === 'admin' || role === 'super_admin' || role === 'manager';
  const canSubmit = has('report.submit');
  const [rows, setRows] = useState<UserReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<UserReport['status'] | 'all'>('all');
  const [showSubmit, setShowSubmit] = useState(false);
  const [selected, setSelected] = useState<UserReport | null>(null);

  const fetch = useCallback(async () => {
    setLoading(true);
    try {
      const url = statusFilter === 'all'
        ? '/user-reports'
        : `/user-reports?status=${statusFilter}`;
      const res = await apiClient.get<UserReport[]>(url);
      setRows(res.data);
    } catch {
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    fetch();
  }, [fetch]);

  const tabs = useMemo(
    () => [
      { id: 'all', label: 'Tất cả' },
      { id: 'open', label: 'Chờ xử lý' },
      { id: 'in_progress', label: 'Đang xử lý' },
      { id: 'resolved', label: 'Đã xử lý' },
    ] as const,
    []
  );

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-base font-bold text-gray-900">
            {canHandle ? 'Hộp báo cáo đã nhận' : 'Báo cáo của tôi'}
          </h2>
          <p className="text-sm text-gray-500 mt-0.5">
            {canHandle
              ? 'Báo cáo do nhân viên gửi lên để bạn xử lý.'
              : 'Báo cáo bạn đã gửi + trạng thái xử lý.'}
          </p>
        </div>
        {canSubmit && !canHandle && (
          <button
            onClick={() => setShowSubmit(true)}
            className="flex items-center gap-2 px-3 py-1.5 text-sm text-white bg-blue-600 rounded-lg hover:bg-blue-700"
          >
            <Send size={14} />
            Gửi báo cáo
          </button>
        )}
      </div>

      <div className="flex gap-2 mb-4 border-b border-gray-100">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setStatusFilter(t.id as any)}
            className={[
              'px-3 py-2 text-sm border-b-2 transition-colors',
              statusFilter === t.id
                ? 'border-blue-600 text-blue-700 font-medium'
                : 'border-transparent text-gray-500 hover:text-gray-700',
            ].join(' ')}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
        {loading && <div className="px-4 py-6 text-sm text-gray-500">Đang tải...</div>}
        {!loading && rows.length === 0 && (
          <div className="px-4 py-6 text-sm text-gray-400 text-center">Chưa có báo cáo nào</div>
        )}
        {!loading &&
          rows.map((r) => (
            <button
              key={r.id}
              onClick={() => setSelected(r)}
              className="w-full text-left px-4 py-3 border-b border-gray-50 last:border-b-0 hover:bg-gray-50"
            >
              <div className="flex items-center justify-between mb-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs text-gray-400">{TYPE_LABELS[r.type]}</span>
                  <span
                    className={[
                      'inline-flex px-2 py-0.5 rounded-full border text-[11px]',
                      STATUS_COLORS[r.status],
                    ].join(' ')}
                  >
                    {STATUS_LABELS[r.status]}
                  </span>
                </div>
                <span className="text-[11px] text-gray-400">
                  {new Date(r.created_at).toLocaleString('vi-VN')}
                </span>
              </div>
              <div className="text-sm font-medium text-gray-800 truncate">{r.subject}</div>
              <div className="text-xs text-gray-500 truncate mt-0.5">
                {r.author_name && <span>Gửi bởi: {r.author_name}</span>}
                {r.assignee_name && <span className="ml-3">· Xử lý: {r.assignee_name}</span>}
              </div>
            </button>
          ))}
      </div>

      {showSubmit && <SubmitModal onClose={() => setShowSubmit(false)} onSubmitted={fetch} />}
      {selected && (
        <ReportDetailDrawer
          report={selected}
          canHandle={canHandle}
          onClose={() => setSelected(null)}
          onChanged={fetch}
        />
      )}
    </div>
  );
}
