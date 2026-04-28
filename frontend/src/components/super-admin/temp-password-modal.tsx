/**
 * Reusable modal for displaying a one-time temp password after org/admin creation or reset.
 * Warns user the password will not be shown again.
 */
import { useState } from 'react';
import { Copy, Check, AlertTriangle, X } from 'lucide-react';

interface Props {
  email: string;
  tempPassword: string;
  title?: string;
  onClose: () => void;
}

export default function TempPasswordModal({ email, tempPassword, title = 'Tài khoản đã tạo', onClose }: Props) {
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [copiedPw, setCopiedPw] = useState(false);

  function copyText(text: string, setter: (v: boolean) => void) {
    navigator.clipboard.writeText(text).then(() => {
      setter(true);
      setTimeout(() => setter(false), 2000);
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-md mx-4 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <h2 className="text-base font-semibold text-gray-900">{title}</h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="px-5 py-5 space-y-4">
          {/* Warning */}
          <div className="flex items-start gap-3 p-3 bg-amber-50 border border-amber-200 rounded-lg">
            <AlertTriangle size={16} className="text-amber-500 flex-shrink-0 mt-0.5" />
            <p className="text-xs text-amber-700 leading-relaxed">
              Mật khẩu tạm thời <strong>sẽ không hiển thị lại</strong>. Hãy sao chép và gửi cho quản trị viên ngay.
            </p>
          </div>

          {/* Email field */}
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">Email đăng nhập</label>
            <div className="flex items-center gap-2">
              <input
                readOnly
                value={email}
                className="flex-1 text-sm bg-gray-50 border border-gray-200 rounded-lg px-3 py-2 text-gray-800 font-mono"
              />
              <button
                onClick={() => copyText(email, setCopiedEmail)}
                className="flex items-center gap-1 px-3 py-2 text-xs bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors cursor-pointer"
              >
                {copiedEmail ? <Check size={13} className="text-green-500" /> : <Copy size={13} />}
                {copiedEmail ? 'Đã sao' : 'Sao chép'}
              </button>
            </div>
          </div>

          {/* Password field */}
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">Mật khẩu tạm thời</label>
            <div className="flex items-center gap-2">
              <input
                readOnly
                value={tempPassword}
                className="flex-1 text-sm bg-gray-50 border border-gray-200 rounded-lg px-3 py-2 text-gray-800 font-mono tracking-widest"
              />
              <button
                onClick={() => copyText(tempPassword, setCopiedPw)}
                className="flex items-center gap-1 px-3 py-2 text-xs bg-blue-50 hover:bg-blue-100 text-blue-600 rounded-lg transition-colors cursor-pointer"
              >
                {copiedPw ? <Check size={13} className="text-green-500" /> : <Copy size={13} />}
                {copiedPw ? 'Đã sao' : 'Sao chép'}
              </button>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-4 bg-gray-50 border-t border-gray-100 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors cursor-pointer"
          >
            Đã hiểu, đóng lại
          </button>
        </div>
      </div>
    </div>
  );
}
