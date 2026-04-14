import { MessageCircle } from 'lucide-react';

export interface LiveVisitor {
  id: string;
  session_id: string;
  name: string | null;
  connected_at: string;
  has_active_chat: boolean;
  country: string | null;
  city: string | null;
  labels: string[];
}

interface Props {
  visitors: LiveVisitor[];
  loading?: boolean;
}

/** Calculate elapsed time since connection */
function timeOnSite(connectedAt: string): string {
  const diff = Math.floor((Date.now() - new Date(connectedAt).getTime()) / 1000);
  const mins = Math.floor(diff / 60);
  const secs = diff % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export default function VisitorsTable({ visitors, loading }: Props) {
  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center gap-2 px-4 py-3 border-b border-gray-100 shrink-0">
        <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
        <h2 className="text-sm font-semibold text-gray-800">Khách đang truy cập</h2>
        <span className="text-xs bg-red-100 text-red-600 font-semibold px-2 py-0.5 rounded-full ml-1">
          {visitors.length} LIVE
        </span>
      </div>

      {/* Table */}
      <div className="flex-1 overflow-auto">
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <p className="text-sm text-gray-400">Đang tải...</p>
          </div>
        ) : (
          <table className="w-full text-sm min-w-[600px]">
            <thead className="sticky top-0 bg-gray-50 border-b border-gray-100 z-10">
              <tr>
                {['Khách', 'Chat', 'Thời gian', 'Vị trí', 'Nhãn'].map((h) => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider whitespace-nowrap">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {visitors.map((v) => (
                <tr key={v.id} className="hover:bg-blue-50/40 transition-colors">
                  <td className="px-4 py-3 whitespace-nowrap">
                    <div className="flex items-center gap-2">
                      <div className="relative">
                        <div className="w-7 h-7 rounded-full bg-gray-100 flex items-center justify-center">
                          <span className="text-xs font-semibold text-gray-500">
                            {(v.name || v.session_id).charAt(0).toUpperCase()}
                          </span>
                        </div>
                        <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-white bg-green-500" />
                      </div>
                      <span className="text-sm text-gray-700">
                        {v.name || `Khách #${v.session_id.slice(0, 8)}`}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    {v.has_active_chat ? (
                      <div className="flex items-center gap-1 text-blue-600">
                        <MessageCircle size={13} />
                        <span className="text-xs font-medium">Đang chat</span>
                      </div>
                    ) : (
                      <span className="text-xs text-gray-400">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <span className="text-xs font-mono text-gray-600">{timeOnSite(v.connected_at)}</span>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-xs text-gray-600">
                    {[v.city, v.country].filter(Boolean).join(', ') || '—'}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <div className="flex gap-1 flex-wrap">
                      {v.labels.map((lbl) => (
                        <span key={lbl} className="text-xs bg-gray-100 text-gray-600 px-1.5 py-0.5 rounded">
                          {lbl}
                        </span>
                      ))}
                    </div>
                  </td>
                </tr>
              ))}
              {visitors.length === 0 && (
                <tr>
                  <td colSpan={5} className="text-center py-12 text-sm text-gray-400">
                    Hiện không có khách nào đang truy cập.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
