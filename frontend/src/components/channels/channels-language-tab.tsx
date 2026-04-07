import { useState } from 'react';
import { Plus, X } from 'lucide-react';
import ChannelsTranslationEditor, { TranslationMap } from './channels-translation-editor';

const AVAILABLE_LANGUAGES = [
  { code: 'vi', label: 'Tiếng Việt', flag: '🇻🇳' },
  { code: 'en', label: 'English', flag: '🇺🇸' },
  { code: 'zh', label: '中文', flag: '🇨🇳' },
  { code: 'ja', label: '日本語', flag: '🇯🇵' },
  { code: 'ko', label: '한국어', flag: '🇰🇷' },
  { code: 'fr', label: 'Français', flag: '🇫🇷' },
];

const DIRECTIONALITY = [
  { value: 'ltr', label: 'LTR – Trái sang phải' },
  { value: 'rtl', label: 'RTL – Phải sang trái' },
  { value: 'auto', label: 'Tự động phát hiện' },
];

export default function ChannelsLanguageTab() {
  const [activeLanguages, setActiveLanguages] = useState(['vi']);
  const [selectedLang, setSelectedLang] = useState('vi');
  const [directionality, setDirectionality] = useState('ltr');
  const [showPicker, setShowPicker] = useState(false);
  // translations[langCode][fieldKey] = value
  const [translations, setTranslations] = useState<TranslationMap>({ vi: {} });

  function addLanguage(code: string) {
    if (!activeLanguages.includes(code)) {
      setActiveLanguages((prev) => [...prev, code]);
      setTranslations((prev) => ({ ...prev, [code]: {} }));
    }
    setShowPicker(false);
    setSelectedLang(code);
  }

  function removeLanguage(code: string) {
    if (activeLanguages.length <= 1) return;
    const next = activeLanguages.filter((l) => l !== code);
    setActiveLanguages(next);
    // Switch selection away from removed language
    if (selectedLang === code) setSelectedLang(next[0]);
    setTranslations((prev) => {
      const copy = { ...prev };
      delete copy[code];
      return copy;
    });
  }

  const selectedLangMeta = AVAILABLE_LANGUAGES.find((l) => l.code === selectedLang);

  return (
    <div className="space-y-6">
      {/* Language list */}
      <section>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold text-gray-700">Ngôn ngữ hỗ trợ</h3>
          <button
            onClick={() => setShowPicker(!showPicker)}
            className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-700 font-medium"
          >
            <Plus size={14} /> Thêm ngôn ngữ
          </button>
        </div>

        {showPicker && (
          <div className="mb-3 p-3 border border-gray-200 rounded-lg bg-gray-50">
            <p className="text-xs text-gray-500 mb-2">Chọn ngôn ngữ:</p>
            <div className="flex flex-wrap gap-2">
              {AVAILABLE_LANGUAGES.filter((l) => !activeLanguages.includes(l.code)).map((l) => (
                <button
                  key={l.code}
                  onClick={() => addLanguage(l.code)}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs bg-white border border-gray-300 rounded-lg hover:border-blue-400 hover:text-blue-600 transition-colors"
                >
                  <span>{l.flag}</span>
                  <span>{l.label}</span>
                </button>
              ))}
              {AVAILABLE_LANGUAGES.filter((l) => !activeLanguages.includes(l.code)).length === 0 && (
                <p className="text-xs text-gray-400 italic">Đã thêm tất cả ngôn ngữ.</p>
              )}
            </div>
          </div>
        )}

        <div className="space-y-2">
          {activeLanguages.map((code) => {
            const lang = AVAILABLE_LANGUAGES.find((l) => l.code === code);
            if (!lang) return null;
            const isSelected = selectedLang === code;
            return (
              <div
                key={code}
                className={`flex items-center justify-between px-3 py-2.5 border rounded-lg cursor-pointer transition-colors ${
                  isSelected
                    ? 'border-blue-400 bg-blue-50'
                    : 'border-gray-200 bg-white hover:border-blue-200'
                }`}
                onClick={() => setSelectedLang(code)}
              >
                <div className="flex items-center gap-2">
                  <span className="text-base">{lang.flag}</span>
                  <span className="text-sm text-gray-700">{lang.label}</span>
                  {code === activeLanguages[0] && (
                    <span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full font-medium">
                      Mặc định
                    </span>
                  )}
                </div>
                {activeLanguages.length > 1 && (
                  <button
                    onClick={(e) => { e.stopPropagation(); removeLanguage(code); }}
                    className="text-gray-400 hover:text-red-500 transition-colors"
                  >
                    <X size={15} />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Translation editor for selected language */}
      {selectedLangMeta && (
        <section>
          <h3 className="text-sm font-semibold text-gray-700 mb-1">Văn bản widget</h3>
          <p className="text-xs text-gray-400 mb-2">
            Tuỳ chỉnh nội dung hiển thị cho ngôn ngữ đang chọn.
          </p>
          <ChannelsTranslationEditor
            langCode={selectedLang}
            langLabel={`${selectedLangMeta.flag} ${selectedLangMeta.label}`}
            translations={translations}
            onChange={setTranslations}
          />
        </section>
      )}

      {/* Text directionality */}
      <section>
        <h3 className="text-sm font-semibold text-gray-700 mb-3">Hướng văn bản</h3>
        <div className="space-y-2">
          {DIRECTIONALITY.map((d) => (
            <label key={d.value} className="flex items-center gap-2 cursor-pointer">
              <input
                type="radio"
                name="directionality"
                value={d.value}
                checked={directionality === d.value}
                onChange={() => setDirectionality(d.value)}
                className="accent-blue-600"
              />
              <span className="text-sm text-gray-700">{d.label}</span>
            </label>
          ))}
        </div>
      </section>
    </div>
  );
}
