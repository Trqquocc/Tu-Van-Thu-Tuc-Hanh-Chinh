// Left-column list of teams on the Teams management page.
import type { AgentTeam } from '../../types';

interface Props {
  teams: AgentTeam[];
  selectedId: string | null;
  loading: boolean;
  onSelect: (id: string) => void;
}

export default function TeamsList({ teams, selectedId, loading, onSelect }: Props) {
  if (loading) {
    return <div className="px-4 py-3 text-xs text-gray-400">Đang tải...</div>;
  }

  if (teams.length === 0) {
    return (
      <div className="px-4 py-6 text-xs text-gray-400 italic text-center">
        Chưa có phòng ban nào. Bấm “+” để tạo phòng ban đầu tiên.
      </div>
    );
  }

  return (
    <nav className="flex-1 overflow-y-auto py-2">
      {teams.map((team) => (
        <button
          key={team.id}
          onClick={() => onSelect(team.id)}
          className={[
            'w-full flex items-center justify-between gap-2 px-4 py-2.5 text-sm text-left transition-colors',
            selectedId === team.id
              ? 'bg-blue-50 text-blue-700 font-medium'
              : 'text-gray-700 hover:bg-gray-50',
          ].join(' ')}
        >
          <span className="truncate flex items-center gap-1.5">
            {team.name}
            {team.is_default && (
              <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-700 font-semibold flex-shrink-0">
                Mặc định
              </span>
            )}
          </span>
          <span
            className={[
              'text-[10px] px-1.5 py-0.5 rounded-full font-semibold flex-shrink-0',
              selectedId === team.id ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-500',
            ].join(' ')}
          >
            {team.member_count}
          </span>
        </button>
      ))}
    </nav>
  );
}
