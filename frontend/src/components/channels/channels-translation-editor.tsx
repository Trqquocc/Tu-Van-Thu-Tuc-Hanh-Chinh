import { useState } from 'react';

/** Keys the widget displays, with Vietnamese defaults */
export const TRANSLATION_FIELDS: { key: string; label: string; defaultVi: string }[] = [
  { key: 'welcome_message',  label: 'Tin nhắn chào',         defaultVi: 'Xin chào! Tôi có thể giúp gì cho bạn? 👋' },
  { key: 'header_title',     label: 'Tiêu đề header',        defaultVi: 'Tư vấn TTHC' },
  { key: 'header_subtitle',  label: 'Phụ đề header',         defaultVi: 'Hỗ trợ 24/7' },
  { key: 'send_button',      label: 'Nút gửi',               defaultVi: 'Gửi' },
  { key: 'input_placeholder',label: 'Placeholder input',     defaultVi: 'Nhập tin nhắn...' },
  { key: 'offline_message',  label: 'Tin nhắn ngoài giờ',   defaultVi: 'Chúng tôi hiện không trực tuyến. Vui lòng để lại tin nhắn.' },
  { key: 'auto_reply',       label: 'Tự động trả lời',       defaultVi: 'Cảm ơn bạn đã liên hệ. Chúng tôi sẽ phản hồi sớm nhất.' },
];

export type TranslationMap = Record<string, Record<string, string>>;

interface Props {
  /** Language code being edited, e.g. 'vi', 'en' */
  langCode: string;
  /** Language label for display */
  langLabel: string;
  /** Full translations object: { vi: { key: value }, en: { key: value } } */
  translations: TranslationMap;
  onChange: (updated: TranslationMap) => void;
}

/** Inline editor for all widget text strings for a given language */
export default function ChannelsTranslationEditor({
  langCode,
  langLabel,
  translations,
  onChange,
}: Props) {
  // Whether the editor panel is collapsed
  const [open, setOpen] = useState(true);

  const langTranslations = translations[langCode] ?? {};

  function handleFieldChange(key: string, value: string) {
    onChange({
      ...translations,
      [langCode]: { ...langTranslations, [key]: value },
    });
  }

  return (
    <div className="border border-gray-200 rounded-lg overflow-hidden mt-2">
      {/* Panel header */}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between px-4 py-2.5 bg-gray-50 hover:bg-gray-100 transition-colors text-left"
      >
        <span className="text-xs font-semibold text-gray-600">
          Chỉnh sửa văn bản — {langLabel}
        </span>
        <span className="text-gray-400 text-xs">{open ? '▲' : '▼'}</span>
      </button>

      {open && (
        <div className="px-4 py-3 space-y-3">
          {TRANSLATION_FIELDS.map(({ key, label, defaultVi }) => (
            <div key={key}>
              <label className="block text-xs text-gray-500 mb-1">{label}</label>
              <input
                type="text"
                value={langTranslations[key] ?? (langCode === 'vi' ? defaultVi : '')}
                onChange={(e) => handleFieldChange(key, e.target.value)}
                placeholder={langCode === 'vi' ? defaultVi : `${label} (${langLabel})`}
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
