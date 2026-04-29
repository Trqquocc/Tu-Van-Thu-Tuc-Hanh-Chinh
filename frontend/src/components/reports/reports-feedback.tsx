// Feedback report: summary cards + rating distribution + paginated table
import { useState, useEffect } from 'react';
import apiClient from '../../api/api-client';

type TimeRange = '7' | '30' | '60' | '90';

interface FeedbackStats {
  total_count: number;
  average_rating: number;
  distribution: Record<string, number>;
}

interface FeedbackItem {
  id: number;
  conversation_id: string;
  visitor_name: string;
  rating: number;
  comment: string;
  created_at: string;
  channel_name: string;
}

interface FeedbackList {
  items: FeedbackItem[];
  total: number;
  page: number;
  page_size: number;
}

const TIME_OPTIONS: { label: string; value: TimeRange }[] = [
  { label: '7 ngày', value: '7' },
  { label: '30 ngày', value: '30' },
  { label: '60 ngày', value: '60' },
  { label: '90 ngày', value: '90' },
];

const RATING_FILTER_OPTIONS = [
  { label: 'Tất cả', value: '' },
  { label: '5 sao', value: '5' },
  { label: '4 sao', value: '4' },
  { label: '3 sao', value: '3' },
  { label: '2 sao', value: '2' },
  { label: '1 sao', value: '1' },
];

const EMPTY_STATS: FeedbackStats = { total_count: 0, average_rating: 0, distribution: {} };
const PAGE_SIZE = 20;

function renderStars(rating: number) {
  return Array.from({ length: 5 }, (_, i) => (
    <span key={i} className={i < rating ? 'text-yellow-400' : 'text-gray-300'}>★</span>
  ));
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function SummaryCards({ stats, loading }: { stats: FeedbackStats; loading: boolean }) {
  const avg = stats.average_rating ?? 0;
  return (
    <div className="grid grid-cols-2 gap-4">
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
        <p className="text-xs text-gray-500 mb-1">Tổng phản hồi</p>
        {loading ? (
          <div className="h-10 bg-gray-100 rounded animate-pulse" />
        ) : (
          <p className="text-4xl font-bold text-gray-900">{stats.total_count.toLocaleString('vi-VN')}</p>
        )}
      </div>
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
        <p className="text-xs text-gray-500 mb-1">Điểm trung bình</p>
        {loading ? (
          <div className="h-10 bg-gray-100 rounded animate-pulse" />
        ) : (
          <>
            <p className="text-4xl font-bold text-gray-900">{avg.toFixed(1)} <span className="text-xl font-normal text-gray-400">/ 5</span></p>
            <div className="flex gap-0.5 mt-1 text-lg">{renderStars(Math.round(avg))}</div>
          </>
        )}
      </div>
    </div>
  );
}

function RatingDistribution({ stats, loading }: { stats: FeedbackStats; loading: boolean }) {
  const total = stats.total_count || 1;
  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
      <h3 className="text-sm font-semibold text-gray-700 mb-4">Phân bố đánh giá</h3>
      {loading ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="h-6 bg-gray-100 rounded animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="space-y-2">
          {[5, 4, 3, 2, 1].map((star) => {
            const count = stats.distribution[String(star)] ?? 0;
            const pct = Math.round((count / total) * 100);
            return (
              <div key={star} className="flex items-center gap-3">
                <span className="w-10 text-sm text-gray-600 shrink-0">{star} ★</span>
                <div className="flex-1 bg-gray-100 rounded-full h-3 overflow-hidden">
                  <div
                    className="h-3 rounded-full bg-blue-500 transition-all duration-500"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <span className="w-20 text-xs text-gray-500 text-right shrink-0">{count} ({pct}%)</span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function FeedbackTable({
  items, total, page, loading,
  ratingFilter, onRatingFilter, onPrev, onNext,
}: {
  items: FeedbackItem[];
  total: number;
  page: number;
  loading: boolean;
  ratingFilter: string;
  onRatingFilter: (v: string) => void;
  onPrev: () => void;
  onNext: () => void;
}) {
  const totalPages = Math.ceil(total / PAGE_SIZE);
  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-semibold text-gray-700">Danh sách phản hồi</h3>
        <select
          value={ratingFilter}
          onChange={(e) => onRatingFilter(e.target.value)}
          className="text-sm border border-gray-200 rounded-lg px-3 py-1.5 text-gray-600 bg-white focus:outline-none focus:ring-1 focus:ring-blue-500"
        >
          {RATING_FILTER_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-32 text-sm text-gray-400">Đang tải...</div>
      ) : items.length === 0 ? (
        <div className="flex items-center justify-center h-32 text-sm text-gray-400">Chưa có dữ liệu</div>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100">
                  <th className="text-left py-2 pr-4 text-xs font-semibold text-gray-500 uppercase tracking-wide">Phiên chat</th>
                  <th className="text-left py-2 pr-4 text-xs font-semibold text-gray-500 uppercase tracking-wide">Đánh giá</th>
                  <th className="text-left py-2 pr-4 text-xs font-semibold text-gray-500 uppercase tracking-wide">Nhận xét</th>
                  <th className="text-left py-2 text-xs font-semibold text-gray-500 uppercase tracking-wide">Thời gian</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id} className="border-b border-gray-50 hover:bg-gray-50 transition-colors">
                    <td className="py-2.5 pr-4 text-gray-600 font-mono text-xs">{item.conversation_id.slice(0, 8)}</td>
                    <td className="py-2.5 pr-4">
                      <div className="flex gap-0.5 text-sm">{renderStars(item.rating)}</div>
                    </td>
                    <td className="py-2.5 pr-4 text-gray-700 max-w-xs truncate">{item.comment || <span className="text-gray-400 italic">—</span>}</td>
                    <td className="py-2.5 text-gray-500 text-xs whitespace-nowrap">{formatDate(item.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between mt-4 pt-3 border-t border-gray-100">
            <span className="text-xs text-gray-400">
              Trang {page} / {totalPages} &bull; {total} phản hồi
            </span>
            <div className="flex gap-2">
              <button
                onClick={onPrev}
                disabled={page <= 1}
                className="px-3 py-1.5 rounded-lg text-sm font-medium border border-gray-200 text-gray-600 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                Trước
              </button>
              <button
                onClick={onNext}
                disabled={page >= totalPages}
                className="px-3 py-1.5 rounded-lg text-sm font-medium border border-gray-200 text-gray-600 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                Sau
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export default function ReportsFeedback() {
  const [range, setRange] = useState<TimeRange>('30');
  const [stats, setStats] = useState<FeedbackStats>(EMPTY_STATS);
  const [loadingStats, setLoadingStats] = useState(false);
  const [listData, setListData] = useState<FeedbackList>({ items: [], total: 0, page: 1, page_size: PAGE_SIZE });
  const [loadingList, setLoadingList] = useState(false);
  const [page, setPage] = useState(1);
  const [ratingFilter, setRatingFilter] = useState('');

  useEffect(() => {
    setLoadingStats(true);
    apiClient
      .get<FeedbackStats>('/feedback/stats', { params: { days: Number(range) } })
      .then((res) => setStats(res.data))
      .catch(() => setStats(EMPTY_STATS))
      .finally(() => setLoadingStats(false));
  }, [range]);

  useEffect(() => {
    setLoadingList(true);
    const params: Record<string, unknown> = { page, page_size: PAGE_SIZE };
    if (ratingFilter) params.rating = Number(ratingFilter);
    apiClient
      .get<FeedbackList>('/feedback/list', { params })
      .then((res) => setListData(res.data))
      .catch(() => setListData({ items: [], total: 0, page, page_size: PAGE_SIZE }))
      .finally(() => setLoadingList(false));
  }, [page, ratingFilter]);

  const handleRatingFilter = (v: string) => {
    setRatingFilter(v);
    setPage(1);
  };

  return (
    <div className="space-y-6 p-6">
      {/* Time filter */}
      <div className="flex items-center gap-2">
        <span className="text-sm text-gray-500 mr-2">Khoảng thời gian:</span>
        {TIME_OPTIONS.map((opt) => (
          <button
            key={opt.value}
            onClick={() => setRange(opt.value)}
            className={[
              'px-3 py-1.5 rounded-lg text-sm font-medium transition-colors',
              range === opt.value
                ? 'bg-blue-600 text-white'
                : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50',
            ].join(' ')}
          >
            {opt.label}
          </button>
        ))}
      </div>

      <SummaryCards stats={stats} loading={loadingStats} />
      <RatingDistribution stats={stats} loading={loadingStats} />
      <FeedbackTable
        items={listData.items}
        total={listData.total}
        page={page}
        loading={loadingList}
        ratingFilter={ratingFilter}
        onRatingFilter={handleRatingFilter}
        onPrev={() => setPage((p) => Math.max(1, p - 1))}
        onNext={() => setPage((p) => p + 1)}
      />
    </div>
  );
}
