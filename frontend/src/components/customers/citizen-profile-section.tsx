import { useEffect, useState } from 'react';
import apiClient from '../../api/api-client';

interface CitizenProfile {
  visitor_id: string;
  topics: string[];
  categories: string[];
  frequency: {
    total: number;
    last_1_day: number;
    last_7_days: number;
    last_30_days: number;
  };
  sessions_analyzed: number;
  summary: string;
}

interface CitizenProfileSectionProps {
  visitorId: string;
}

function frequencyText(f: CitizenProfile['frequency']): string {
  if (f.last_1_day > 0) return `${f.last_1_day} lần trong 1 ngày qua`;
  if (f.last_7_days > 0) return `${f.last_7_days} lần trong 7 ngày qua`;
  if (f.last_30_days > 0) return `${f.last_30_days} lần trong 30 ngày qua`;
  return `${f.total} lần tổng cộng`;
}

function Skeleton() {
  return (
    <div className="space-y-2 animate-pulse">
      <div className="h-3 bg-gray-100 rounded w-1/3" />
      <div className="flex gap-1">
        <div className="h-5 bg-gray-100 rounded-full w-16" />
        <div className="h-5 bg-gray-100 rounded-full w-20" />
        <div className="h-5 bg-gray-100 rounded-full w-14" />
      </div>
      <div className="h-3 bg-gray-100 rounded w-1/3 mt-2" />
      <div className="flex gap-1">
        <div className="h-5 bg-gray-100 rounded-full w-18" />
        <div className="h-5 bg-gray-100 rounded-full w-24" />
      </div>
      <div className="h-3 bg-gray-100 rounded w-2/3 mt-2" />
      <div className="h-3 bg-gray-100 rounded w-full" />
    </div>
  );
}

export default function CitizenProfileSection({ visitorId }: CitizenProfileSectionProps) {
  const [profile, setProfile] = useState<CitizenProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    setLoading(true);
    setError(false);
    setProfile(null);
    apiClient
      .get<CitizenProfile>(`/citizen-profile/${visitorId}`)
      .then((res) => setProfile(res.data))
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, [visitorId]);

  if (loading) return <Skeleton />;

  if (error) {
    return <p className="text-xs text-gray-400 italic">Không thể tải chân dung</p>;
  }

  if (!profile || (profile.topics.length === 0 && profile.categories.length === 0)) {
    return <p className="text-xs text-gray-400 italic">Chưa đủ dữ liệu</p>;
  }

  return (
    <div className="space-y-3">
      {profile.topics.length > 0 && (
        <div>
          <p className="text-xs font-semibold text-gray-600 mb-1.5">Vấn đề quan tâm</p>
          <div className="flex flex-wrap gap-1">
            {profile.topics.map((t) => (
              <span
                key={t}
                className="text-xs rounded-full px-2 py-0.5 border font-medium bg-blue-50 text-blue-700 border-blue-200"
              >
                {t}
              </span>
            ))}
          </div>
        </div>
      )}

      {profile.categories.length > 0 && (
        <div>
          <p className="text-xs font-semibold text-gray-600 mb-1.5">Lĩnh vực quan tâm</p>
          <div className="flex flex-wrap gap-1">
            {profile.categories.map((c) => (
              <span
                key={c}
                className="text-xs rounded-full px-2 py-0.5 border font-medium bg-green-50 text-green-700 border-green-200"
              >
                {c}
              </span>
            ))}
          </div>
        </div>
      )}

      <div>
        <p className="text-xs font-semibold text-gray-600 mb-1">Tần suất</p>
        <p className="text-xs text-gray-700">{frequencyText(profile.frequency)}</p>
        <p className="text-xs text-gray-400 mt-0.5">
          · Đã phân tích {profile.sessions_analyzed} phiên
        </p>
      </div>

      {profile.summary && (
        <div>
          <p className="text-xs font-semibold text-gray-600 mb-1">Tóm tắt</p>
          <p className="text-xs text-gray-500 italic leading-relaxed">{profile.summary}</p>
        </div>
      )}
    </div>
  );
}
