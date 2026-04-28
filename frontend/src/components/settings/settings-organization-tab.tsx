// Settings organization tab: org name, description, logo upload – persisted to localStorage
import { useState, useRef, ChangeEvent } from 'react';
import { Camera } from 'lucide-react';
import { DEFAULT_APP_NAME } from '../../lib/branding';

const STORAGE_KEY = 'org_settings';

interface OrgSettings {
  name: string;
  description: string;
  logoUrl: string | null;
}

function load(): OrgSettings {
  try {
    const s = localStorage.getItem(STORAGE_KEY);
    if (s) return JSON.parse(s);
  } catch { /* ignore */ }
  return { name: DEFAULT_APP_NAME, description: '', logoUrl: null };
}

export default function SettingsOrganizationTab() {
  const [org, setOrg] = useState<OrgSettings>(load);
  const [saved, setSaved] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  function handleLogoChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setOrg((prev) => ({ ...prev, logoUrl: reader.result as string }));
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  }

  function handleSave() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(org));
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  const initials = org.name.slice(0, 2).toUpperCase();

  return (
    <div className="max-w-lg space-y-6">
      <h2 className="text-base font-bold text-gray-900">Tổ chức</h2>

      {/* Logo */}
      <div className="flex items-center gap-4">
        <div className="relative">
          <div className="w-16 h-16 rounded-xl bg-blue-100 flex items-center justify-center text-blue-700 text-xl font-bold overflow-hidden border border-blue-200">
            {org.logoUrl
              ? <img src={org.logoUrl} alt="logo" className="w-full h-full object-cover" />
              : initials}
          </div>
          <button
            onClick={() => fileRef.current?.click()}
            className="absolute -bottom-1 -right-1 w-6 h-6 bg-blue-600 rounded-full flex items-center justify-center text-white hover:bg-blue-700 transition-colors"
          >
            <Camera size={12} />
          </button>
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleLogoChange} />
        </div>
        <div>
          <p className="text-sm font-medium text-gray-800">{org.name}</p>
          <p className="text-xs text-gray-400 mt-0.5">Logo tổ chức, tối đa 2MB</p>
        </div>
      </div>

      {/* Name */}
      <div>
        <label className="block text-xs font-semibold text-gray-600 mb-1.5">Tên tổ chức</label>
        <input
          type="text"
          value={org.name}
          onChange={(e) => setOrg((p) => ({ ...p, name: e.target.value }))}
          className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
      </div>

      {/* Description */}
      <div>
        <label className="block text-xs font-semibold text-gray-600 mb-1.5">Mô tả</label>
        <textarea
          value={org.description}
          onChange={(e) => setOrg((p) => ({ ...p, description: e.target.value }))}
          rows={3}
          placeholder="Mô tả ngắn về tổ chức..."
          className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
        />
      </div>

      <button
        onClick={handleSave}
        className="px-5 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors"
      >
        {saved ? 'Đã lưu!' : 'Lưu thay đổi'}
      </button>
    </div>
  );
}
