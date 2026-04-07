# Phase 08 — Frontend: badge nguồn kênh thay status

**Status:** TODO | **Priority:** P1 | **Depends on:** phase-02

## Phạm vi
Thay badge `Bot/Mở/Đóng/Spam` ở `inbox-conversation-list.tsx` bằng badge nguồn `WEB/ZALO/FB`. Status chuyển sang tín hiệu trực quan border-left + chat header.

## File sửa
- `frontend/src/components/inbox/inbox-conversation-list.tsx`
  - Xoá `STATUS_BADGE` map cũ (lines 44-49).
  - Thêm `SOURCE_BADGE`:
    ```ts
    const SOURCE_BADGE: Record<'web'|'facebook'|'zalo', {label: string; cls: string}> = {
      web:      { label: 'WEB',  cls: 'bg-slate-100 text-slate-700' },
      facebook: { label: 'FB',   cls: 'bg-blue-100 text-blue-700' },
      zalo:     { label: 'ZALO', cls: 'bg-sky-100 text-sky-700' },
    };
    ```
  - Render badge dùng `c.source ?? 'web'`.
  - Border-left màu theo status: bot=gray-300, agent=green-500, closed=gray-200 opacity-60, spam=red-400.
- `frontend/src/types/index.ts` — thêm `source: 'web'|'facebook'|'zalo'` vào `Conversation`.
- `frontend/src/components/inbox/inbox-chat-area.tsx` — chat header hiển thị status (đã có 1 phần) đầy đủ chip màu.
- `backend/app/api/conversations.py` — đảm bảo response trả `source`.

## Filter sidebar
- `inbox-filter-sidebar.tsx` — thêm filter theo nguồn (Web/FB/Zalo) bên cạnh filter status hiện tại.

## Todo
- [ ] Update type `Conversation`
- [ ] Thay badge logic + border-left
- [ ] Backend response include `source`
- [ ] Filter theo nguồn
- [ ] Visual check đủ 3 nguồn

## Success criteria
- Danh sách hội thoại hiện đúng badge nguồn.
- Có thể phân biệt status qua border-left không cần badge thứ 2.
- Filter theo nguồn hoạt động.
