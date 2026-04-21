# ChatHub Hasontech — Multi-Tenant Pivot

## Mục tiêu

Biến hệ thống live-chat hiện tại (single-tenant, domain: TTHC Đà Nẵng) thành
nền tảng SaaS đa tenant **ChatHub Hasontech**: mỗi khách hàng (công ty / cơ
quan) có không gian riêng với phòng ban, nhân viên, kênh, kết nối và bot
được cô lập hoàn toàn. Hệ thống vẫn phục vụ được use-case TTHC như một
tenant bình thường — chỉ khác ở config.

## Phân định rõ vai trò & entity

| Tầng | Entity | Ai quản lý | Ghi chú |
|---|---|---|---|
| Tenant | `Organization` (công ty) | `super_admin` (vận hành Hasontech) | Đơn vị billing + data isolation |
| Phòng ban | `Department` | `org_admin` | Subunit trong org; xử lý hội thoại theo chuyên môn |
| Người dùng | `Agent` | `org_admin` / `dept_admin` | Gán vào org + 0..N department |
| RBAC | `Role` (enum) | code | `super_admin \| org_admin \| dept_admin \| agent` |
| Kênh | `Channel` (rename từ `WidgetConfig`) | `org_admin` | Thuộc 1 org; có thể gán 1+ department |
| Kết nối | `Connection` (FB App / Zalo OA app) | `org_admin` | Thuộc 1 org |
| Tích hợp | `ChannelIntegration` | code theo OAuth | Connection → Channel → Page/OA |
| Bot | `CozeBot` | `org_admin` | Thuộc 1 org; 1 Channel có thể chọn bot nào |
| Hội thoại | `Conversation` | code | Thuộc org (qua channel); visible cho dept nếu có assigned_department |
| Cấp phát tài khoản tạm | `InviteToken` + `PasswordResetToken` | `super_admin` / `org_admin` | Cho phép tạo nhanh agent test |

## Phase list

| # | Phase | Nội dung chính |
|---|---|---|
| 01 | `phase-01-domain-model.md` | Bảng + model `Organization`, `Department`, migrate `Agent`/`Channel`/`Connection`/`Bot`/`Conversation` với `organization_id` |
| 02 | `phase-02-rbac-matrix.md` | Định nghĩa role + decorator `require_role` + permission matrix |
| 03 | `phase-03-account-provisioning.md` | Tạo `super_admin` bootstrap + invite/bulk-create agent (qua email hoặc token dùng tạm) |
| 04 | `phase-04-data-migration.md` | Backfill: tạo org "Đà Nẵng TTHC", gán mọi data cũ vào đó, tạo dept mặc định |
| 05 | `phase-05-rebrand-ui.md` | Đổi tên app, logo, header, footer; xoá copy TTHC-specific ra config; welcome dynamic theo bot |
| 06 | `phase-06-scope-queries.md` | Thêm `organization_id` filter vào mọi list/detail API, WS broadcast scope theo org |
| 07 | `phase-07-org-admin-ui.md` | Trang quản lý org + department + invite agent (cho org_admin) |
| 08 | `phase-08-super-admin-console.md` | Super-admin console: list org, tạo org mới, suspend org, impersonate debug |
| 09 | `phase-09-testing-rollout.md` | Integration test, demo data seed, rollout checklist |

## Dependencies

- Phase 01 → 02 → 03 → 04 phải chạy tuần tự (domain → RBAC → provisioning → migrate)
- Phase 05 (rebrand) có thể chạy song song với Phase 06+ sau khi Phase 01 xong
- Phase 07–08 cần Phase 02 + 03
- Phase 09 chạy cuối

## Nguyên tắc thiết kế

1. **Tenant-by-column** — thêm `organization_id` vào mọi bảng thay vì tạo schema riêng cho mỗi tenant. Đơn giản, scale đủ cho Hasontech trong 1-2 năm đầu.
2. **Backwards compatible migration** — không drop bảng cũ, chỉ rename + add column. Dữ liệu TTHC hiện có → gán sang org `hasontech-tthc`.
3. **Temporary password flow** — `super_admin` / `org_admin` tạo agent → sinh mật khẩu ngẫu nhiên + yêu cầu đổi khi login lần đầu. Không cần email SMTP cho giai đoạn testing.
4. **RBAC bottom-up** — role-check làm ở decorator, không rải logic check ở từng endpoint.
5. **Scope at service layer** — `list_conversations()` nhận `organization_id` param; mọi caller phải pass. Quên pass → test fail.

## Tiêu chí thành công

- Tạo được org mới qua super-admin UI, invite 3 agent, 2 dept, 1 channel FB, 1 bot Coze riêng, và các conversation đều isolate đúng.
- Data cũ TTHC vẫn hoạt động bình thường (không mất conversation / visitor / agent nào).
- Super-admin impersonate vào org X thì thấy data org X, không leak sang org khác.
- Rebrand hoàn tất: không còn chuỗi "Tư vấn TTHC" ở UI trừ trong org TTHC config.

## Rủi ro

- Migration backfill phức tạp — cần staging test + backup DB.
- RBAC bugs gây leak cross-tenant → phải viết integration test cho từng role × resource.
- Rebrand chạm nhiều file — dùng codemod + grep thay vì sửa tay.

## Câu hỏi còn mở

- Tenant billing: flat fee per org hay theo agent seats? → cần biết trước Phase 08 để lưu đúng metadata.
- Coze token: mỗi org tự mang token riêng hay Hasontech cung cấp shared pool? → ảnh hưởng Phase 01 `CozeBot.organization_id`.
- i18n: rebrand xong có hỗ trợ tiếng Anh cho org nước ngoài không? → scope Phase 05 hay tách sau.
