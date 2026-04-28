/**
 * Org-switcher dropdown for super_admin.
 * Shown near user avatar in sidebar bottom area.
 * "Tất cả đơn vị" = exit impersonate; selecting an org = impersonate that org.
 */
import { useState, useEffect, useRef } from 'react';
import { ChevronDown, Building2, Globe, Loader2 } from 'lucide-react';
import { useAuth } from '../../contexts/auth-context';
import { listOrganizations, Organization } from '../../api/super-admin-api';

export default function OrgSwitcher() {
  const { currentAgent, switchOrg, exitImpersonate } = useAuth();
  const [open, setOpen] = useState(false);
  const [orgs, setOrgs] = useState<Organization[]>([]);
  const [loadingOrgs, setLoadingOrgs] = useState(false);
  const [switching, setSwitching] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  // Only render for super_admin
  if (currentAgent?.role !== 'super_admin') return null;

  const activeOrgId = currentAgent.acting_org_id ?? null;
  const activeOrgName = currentAgent.acting_organization?.name ?? null;

  // Load org list when dropdown opens
  useEffect(() => {
    if (!open) return;
    setLoadingOrgs(true);
    listOrganizations(false)
      .then(setOrgs)
      .catch(() => setOrgs([]))
      .finally(() => setLoadingOrgs(false));
  }, [open]);

  // Close on outside click
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    if (open) document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [open]);

  async function handleSelect(orgId: string | null) {
    setOpen(false);
    if (orgId === activeOrgId) return;

    const confirmed = orgId
      ? window.confirm(
          `Chuyển sang xem dữ liệu của đơn vị "${orgs.find((o) => o.id === orgId)?.name ?? orgId}"?\n\nTrang sẽ tải lại.`
        )
      : window.confirm('Thoát chế độ xem đơn vị, quay về toàn quyền hệ thống?');

    if (!confirmed) return;
    setSwitching(true);
    try {
      if (orgId) {
        await switchOrg(orgId);
      } else {
        await exitImpersonate();
      }
    } catch {
      setSwitching(false);
    }
    // Both helpers navigate away; no reset needed
  }

  const label = activeOrgName ?? 'Tất cả đơn vị';

  return (
    <div ref={ref} className="relative w-full">
      <button
        onClick={() => setOpen((v) => !v)}
        disabled={switching}
        className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[11px] text-white/60 hover:text-white hover:bg-white/[0.07] transition-all duration-200 cursor-pointer"
      >
        {switching ? (
          <Loader2 size={13} className="animate-spin flex-shrink-0" />
        ) : activeOrgId ? (
          <Building2 size={13} className="flex-shrink-0" />
        ) : (
          <Globe size={13} className="flex-shrink-0" />
        )}
        <span className="flex-1 text-left truncate">{switching ? 'Đang chuyển...' : label}</span>
        <ChevronDown
          size={11}
          className={['text-white/30 transition-transform duration-200', open ? 'rotate-180' : ''].join(' ')}
        />
      </button>

      {open && (
        <div className="absolute bottom-full left-0 right-0 mb-1 bg-white rounded-xl shadow-xl border border-gray-100 py-1 z-50 max-h-64 overflow-y-auto">
          {/* Global option */}
          <button
            onClick={() => handleSelect(null)}
            className={[
              'w-full flex items-center gap-2.5 px-3 py-2 text-xs hover:bg-gray-50 transition-colors cursor-pointer',
              !activeOrgId ? 'font-semibold text-blue-600' : 'text-gray-700',
            ].join(' ')}
          >
            <Globe size={13} className="flex-shrink-0 text-gray-400" />
            <span>Tất cả đơn vị (toàn quyền)</span>
            {!activeOrgId && (
              <span className="ml-auto text-[10px] bg-blue-100 text-blue-600 px-1.5 py-0.5 rounded-full">
                hiện tại
              </span>
            )}
          </button>

          {loadingOrgs ? (
            <div className="flex items-center justify-center py-3 text-gray-400 text-xs gap-1.5">
              <Loader2 size={12} className="animate-spin" /> Đang tải...
            </div>
          ) : orgs.length === 0 ? (
            <p className="text-center text-xs text-gray-400 py-3">Không có đơn vị</p>
          ) : (
            <>
              <div className="border-t border-gray-100 my-1" />
              {orgs
                .filter((o) => o.status === 'active')
                .map((org) => (
                  <button
                    key={org.id}
                    onClick={() => handleSelect(org.id)}
                    className={[
                      'w-full flex items-center gap-2.5 px-3 py-2 text-xs hover:bg-gray-50 transition-colors cursor-pointer',
                      activeOrgId === org.id ? 'font-semibold text-blue-600' : 'text-gray-700',
                    ].join(' ')}
                  >
                    <Building2 size={13} className="flex-shrink-0 text-gray-400" />
                    <span className="truncate">{org.name}</span>
                    {activeOrgId === org.id && (
                      <span className="ml-auto text-[10px] bg-blue-100 text-blue-600 px-1.5 py-0.5 rounded-full flex-shrink-0">
                        hiện tại
                      </span>
                    )}
                  </button>
                ))}
            </>
          )}
        </div>
      )}
    </div>
  );
}
