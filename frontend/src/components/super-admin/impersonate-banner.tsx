/**
 * Sticky top banner shown when super_admin is impersonating an org.
 * Renders only when currentAgent.acting_org_id is set.
 * "Thoát" calls exitImpersonate → saves new token → reloads.
 */
import { useState } from 'react';
import { LogOut, Loader2, Eye } from 'lucide-react';
import { useAuth } from '../../contexts/auth-context';

export default function ImpersonateBanner() {
  const { currentAgent, exitImpersonate } = useAuth();
  const [loading, setLoading] = useState(false);

  if (!currentAgent?.acting_org_id) return null;

  const orgName = currentAgent.acting_organization?.name ?? currentAgent.acting_org_id;

  async function handleExit() {
    setLoading(true);
    try {
      await exitImpersonate();
    } catch {
      setLoading(false);
    }
    // exitImpersonate navigates away; no need to reset loading
  }

  return (
    <div className="w-full bg-amber-400 text-amber-900 flex items-center justify-center gap-3 px-4 py-2 text-sm font-medium flex-shrink-0 z-40">
      <Eye size={15} className="flex-shrink-0" />
      <span>
        Đang xem với quyền của đơn vị{' '}
        <strong className="font-semibold">{orgName}</strong>
      </span>
      <span className="text-amber-700">·</span>
      <button
        onClick={handleExit}
        disabled={loading}
        className="flex items-center gap-1 underline underline-offset-2 hover:text-amber-950 transition-colors disabled:opacity-60 cursor-pointer"
      >
        {loading ? <Loader2 size={13} className="animate-spin" /> : <LogOut size={13} />}
        Thoát impersonate
      </button>
    </div>
  );
}
