// Settings profile tab: avatar upload via POST /api/uploads, save via PATCH /api/agents/{id}
import { useState, useRef, ChangeEvent } from 'react';
import { Camera } from 'lucide-react';
import { useAuth } from '../../contexts/auth-context';
import apiClient from '../../api/api-client';

const TIMEZONES = [
  'Asia/Ho_Chi_Minh',
  'Asia/Bangkok',
  'Asia/Singapore',
  'Asia/Tokyo',
  'America/New_York',
  'Europe/London',
];

export default function SettingsProfileTab() {
  const { currentAgent } = useAuth();
  const [name, setName] = useState(currentAgent?.full_name ?? '');
  const [timezone, setTimezone] = useState('Asia/Ho_Chi_Minh');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const initials = name.split(' ').slice(-2).map((w) => w[0]).join('').toUpperCase();

  async function handleAvatarChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setUploadError('Ảnh phải nhỏ hơn 5MB');
      return;
    }
    setUploadError(null);
    // Preview immediately
    const localUrl = URL.createObjectURL(file);
    setAvatarUrl(localUrl);
    // Upload to server
    try {
      const form = new FormData();
      form.append('file', file);
      const res = await apiClient.post<{ url: string }>('/uploads', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setAvatarUrl(res.data.url);
    } catch {
      setUploadError('Tải ảnh lên thất bại. Ảnh xem trước chỉ hiển thị tạm thời.');
    }
    e.target.value = '';
  }

  async function handleSave() {
    if (!currentAgent?.id) return;
    setSaving(true);
    try {
      await apiClient.patch(`/agents/${currentAgent.id}`, {
        full_name: name,
        timezone,
        ...(avatarUrl ? { avatar_url: avatarUrl } : {}),
      });
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch {
      // silent – user sees no change
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-lg space-y-6">
      <h2 className="text-base font-bold text-gray-900">Hồ sơ cá nhân</h2>

      {/* Avatar */}
      <div className="flex items-center gap-4">
        <div className="relative">
          <div className="w-16 h-16 rounded-full bg-blue-100 flex items-center justify-center text-blue-700 text-xl font-bold overflow-hidden">
            {avatarUrl
              ? <img src={avatarUrl} alt="avatar" className="w-full h-full object-cover" />
              : (initials || '?')}
          </div>
          <button
            onClick={() => fileInputRef.current?.click()}
            className="absolute -bottom-1 -right-1 w-6 h-6 bg-blue-600 rounded-full flex items-center justify-center text-white hover:bg-blue-700 transition-colors"
            title="Thay đổi ảnh đại diện"
          >
            <Camera size={12} />
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleAvatarChange}
          />
        </div>
        <div>
          <p className="text-sm font-medium text-gray-800">{name || 'Chưa có tên'}</p>
          <p className="text-xs text-gray-400 mt-0.5">Ảnh đại diện tối đa 5MB</p>
          {uploadError && <p className="text-xs text-red-500 mt-0.5">{uploadError}</p>}
        </div>
      </div>

      {/* Email (read-only) */}
      <div>
        <label className="block text-xs font-semibold text-gray-600 mb-1.5">Email</label>
        <div className="flex gap-2">
          <input
            type="email"
            value={currentAgent?.email ?? ''}
            disabled
            className="flex-1 px-3 py-2 text-sm border border-gray-200 rounded-lg bg-gray-50 text-gray-500"
          />
          <button className="px-3 py-2 text-sm text-blue-600 border border-blue-200 rounded-lg hover:bg-blue-50 transition-colors">
            Thay đổi
          </button>
        </div>
      </div>

      {/* Name */}
      <div>
        <label className="block text-xs font-semibold text-gray-600 mb-1.5">Họ và tên</label>
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
        />
      </div>

      {/* Timezone */}
      <div>
        <label className="block text-xs font-semibold text-gray-600 mb-1.5">Múi giờ</label>
        <select
          value={timezone}
          onChange={(e) => setTimezone(e.target.value)}
          className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
        >
          {TIMEZONES.map((tz) => (
            <option key={tz} value={tz}>{tz}</option>
          ))}
        </select>
      </div>

      <button
        onClick={handleSave}
        disabled={saving}
        className="px-5 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-60 transition-colors"
      >
        {saving ? 'Đang lưu...' : saved ? 'Đã lưu!' : 'Lưu thay đổi'}
      </button>
    </div>
  );
}
