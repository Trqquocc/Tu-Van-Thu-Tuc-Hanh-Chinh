// Permissions tab — Role 1 + Role 2 manage Role 3 feature toggles.
// Includes the manager display sub-toggle for team performance name visibility.
import { useCallback, useEffect, useState } from 'react';
import apiClient from '../../api/api-client';
import { useCapabilities } from '../../contexts/capabilities-context';
import { MANAGER_CONFIG_LABELS, PERMISSION_GROUPS } from '../../config/permissions';

interface OverrideRow {
  feature_key: string;
  label: string;
  enabled: boolean;
  updated_at: string | null;
  updated_by_name: string | null;
}

interface OverrideList {
  role: string;
  items: OverrideRow[];
}

function formatUpdated(updated_at: string | null, who: string | null): string {
  if (!updated_at) return 'Chưa cập nhật';
  const d = new Date(updated_at);
  const str = d.toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' });
  return who ? `${str} · ${who}` : str;
}

function ToggleRow({
  label,
  enabled,
  onToggle,
  disabled,
  subdued,
  meta,
}: {
  label: string;
  enabled: boolean;
  onToggle: () => void;
  disabled?: boolean;
  subdued?: boolean;
  meta?: string;
}) {
  return (
    <div
      className={[
        'flex items-center justify-between py-2.5 border-b border-gray-50 last:border-b-0',
        subdued ? 'pl-6' : '',
      ].join(' ')}
    >
      <div className="flex-1 min-w-0 mr-4">
        <div className="text-sm text-gray-700">{label}</div>
        {meta && <div className="text-[11px] text-gray-400 mt-0.5">{meta}</div>}
      </div>
      <button
        onClick={onToggle}
        disabled={disabled}
        className={[
          'relative inline-flex h-5 w-9 items-center rounded-full transition-colors disabled:opacity-50',
          enabled ? 'bg-green-500' : 'bg-gray-300',
        ].join(' ')}
      >
        <span
          className={[
            'inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform',
            enabled ? 'translate-x-4' : 'translate-x-1',
          ].join(' ')}
        />
      </button>
    </div>
  );
}

export default function SettingsPermissionsTab() {
  const { refresh } = useCapabilities();
  const [agentOverrides, setAgentOverrides] = useState<OverrideRow[]>([]);
  const [managerConfig, setManagerConfig] = useState<OverrideRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [pendingKey, setPendingKey] = useState<string | null>(null);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const [agentRes, mgrRes] = await Promise.all([
        apiClient.get<OverrideList>('/permissions/overrides?role=agent'),
        apiClient.get<OverrideList>('/permissions/overrides?role=manager_config'),
      ]);
      setAgentOverrides(agentRes.data.items);
      setManagerConfig(mgrRes.data.items);
    } catch {
      /* ignore */
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const getAgentEnabled = (key: string): boolean => {
    const row = agentOverrides.find((o) => o.feature_key === key);
    return row ? row.enabled : true;
  };

  const getManagerConfigEnabled = (key: string): boolean => {
    const row = managerConfig.find((o) => o.feature_key === key);
    return row ? row.enabled : true;
  };

  const toggle = useCallback(
    async (role: 'agent' | 'manager_config', feature_key: string, current: boolean) => {
      setPendingKey(`${role}:${feature_key}`);
      try {
        await apiClient.patch('/permissions/overrides', {
          role,
          feature_key,
          enabled: !current,
        });
        await fetchAll();
        await refresh();
      } catch {
        /* ignore */
      } finally {
        setPendingKey(null);
      }
    },
    [fetchAll, refresh]
  );

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h2 className="text-base font-bold text-gray-900">Phân quyền Nhân viên</h2>
        <p className="text-sm text-gray-500 mt-1">
          Bật/tắt các chức năng mà nhân viên (Role 3) có thể thao tác.
        </p>
      </div>

      {loading && <div className="text-sm text-gray-500">Đang tải...</div>}

      {!loading && (
        <>
          {PERMISSION_GROUPS.map((group) => (
            <section
              key={group.title}
              className="bg-white rounded-xl border border-gray-100 shadow-sm p-5"
            >
              <h3 className="text-sm font-semibold text-gray-800 mb-3">{group.title}</h3>
              <div>
                {group.keys.map((item) => {
                  const row = agentOverrides.find((o) => o.feature_key === item.key);
                  const enabled = getAgentEnabled(item.key);
                  const meta = row ? formatUpdated(row.updated_at, row.updated_by_name) : undefined;
                  const isTeamPerf = item.key === 'report.view_team_performance';
                  return (
                    <div key={item.key}>
                      <ToggleRow
                        label={item.label}
                        enabled={enabled}
                        onToggle={() => toggle('agent', item.key, enabled)}
                        disabled={pendingKey === `agent:${item.key}`}
                        meta={meta}
                      />
                      {isTeamPerf &&
                        enabled &&
                        Object.entries(MANAGER_CONFIG_LABELS).map(([k, label]) => {
                          const sub = managerConfig.find((o) => o.feature_key === k);
                          const subEnabled = getManagerConfigEnabled(k);
                          return (
                            <ToggleRow
                              key={k}
                              label={label}
                              enabled={subEnabled}
                              subdued
                              onToggle={() =>
                                toggle('manager_config', k, subEnabled)
                              }
                              disabled={pendingKey === `manager_config:${k}`}
                              meta={sub ? formatUpdated(sub.updated_at, sub.updated_by_name) : undefined}
                            />
                          );
                        })}
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </>
      )}
    </div>
  );
}
