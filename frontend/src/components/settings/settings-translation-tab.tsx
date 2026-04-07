// Settings translation tab: language tabs + translatable fields list
import { useState } from 'react';
import { Plus } from 'lucide-react';

interface LangTab { code: string; label: string; }
interface TranslatableField { id: string; key: string; value: string; }

const DEFAULT_LANGS: LangTab[] = [
  { code: 'vi', label: 'Tiếng Việt' },
  { code: 'en', label: 'English' },
];

const TRANSLATABLE_FIELDS: TranslatableField[] = [
  { id: 'tf1', key: 'Nhãn tên', value: 'Họ và tên' },
  { id: 'tf2', key: 'Gợi ý nhập tên', value: 'Nhập họ và tên của bạn' },
  { id: 'tf3', key: 'Nhãn email', value: 'Email' },
  { id: 'tf4', key: 'Gợi ý nhập email', value: 'Nhập địa chỉ email' },
  { id: 'tf5', key: 'Nhãn số điện thoại', value: 'Số điện thoại' },
  { id: 'tf6', key: 'Gợi ý nhập số điện thoại', value: 'Nhập số điện thoại' },
  { id: 'tf7', key: 'Nút bắt đầu chat', value: 'Bắt đầu trò chuyện' },
  { id: 'tf8', key: 'Tiếp tục với tư cách khách', value: 'Tiếp tục không cần đăng nhập' },
];

const EN_TRANSLATIONS: Record<string, string> = {
  'Nhãn tên': 'Full name',
  'Gợi ý nhập tên': 'Enter your full name',
  'Nhãn email': 'Email',
  'Gợi ý nhập email': 'Enter your email address',
  'Nhãn số điện thoại': 'Phone number',
  'Gợi ý nhập số điện thoại': 'Enter your phone number',
  'Nút bắt đầu chat': 'Start chat',
  'Tiếp tục với tư cách khách': 'Continue as guest',
};

export default function SettingsTranslationTab() {
  const [langs, setLangs] = useState<LangTab[]>(DEFAULT_LANGS);
  const [activeLang, setActiveLang] = useState('vi');
  const [fields, setFields] = useState<TranslatableField[]>(TRANSLATABLE_FIELDS);

  function handleAddLang() {
    const code = prompt('Mã ngôn ngữ (ví dụ: ja, ko, fr):');
    if (!code?.trim()) return;
    const label = prompt('Tên ngôn ngữ:') ?? code;
    setLangs((prev) => [...prev, { code: code.trim(), label: label.trim() }]);
  }

  function getFieldValue(field: TranslatableField): string {
    if (activeLang === 'vi') return field.value;
    return EN_TRANSLATIONS[field.key] ?? field.value;
  }

  function handleFieldChange(id: string, value: string) {
    if (activeLang !== 'vi') return; // read-only for non-vi in mock
    setFields((prev) => prev.map((f) => f.id === id ? { ...f, value } : f));
  }

  return (
    <div className="space-y-6">
      <h2 className="text-base font-bold text-gray-900">Bản dịch</h2>

      {/* Language tabs */}
      <div className="flex items-center gap-2 flex-wrap">
        {langs.map((lang) => (
          <button
            key={lang.code}
            onClick={() => setActiveLang(lang.code)}
            className={[
              'px-4 py-1.5 rounded-lg text-sm font-medium transition-colors border',
              activeLang === lang.code
                ? 'bg-blue-600 text-white border-blue-600'
                : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50',
            ].join(' ')}
          >
            {lang.label}
          </button>
        ))}
        <button
          onClick={handleAddLang}
          className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-sm text-blue-600 border border-dashed border-blue-300 hover:bg-blue-50 transition-colors"
        >
          <Plus size={13} />
          Thêm ngôn ngữ
        </button>
      </div>

      {/* Translatable fields */}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden max-w-2xl">
        <div className="px-5 py-3 border-b border-gray-50 bg-gray-50">
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Trường có thể dịch</p>
        </div>
        <div className="divide-y divide-gray-50">
          {fields.map((field) => (
            <div key={field.id} className="flex items-center gap-4 px-5 py-3">
              <span className="w-44 text-xs text-gray-500 flex-shrink-0">{field.key}</span>
              <input
                type="text"
                value={getFieldValue(field)}
                onChange={(e) => handleFieldChange(field.id, e.target.value)}
                readOnly={activeLang !== 'vi'}
                className={[
                  'flex-1 px-2 py-1 text-sm border rounded focus:outline-none focus:ring-1 focus:ring-blue-400',
                  activeLang !== 'vi' ? 'bg-gray-50 text-gray-500 border-gray-100' : 'border-gray-200',
                ].join(' ')}
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
