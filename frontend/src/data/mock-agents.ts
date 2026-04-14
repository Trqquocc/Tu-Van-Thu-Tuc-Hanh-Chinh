// Mock data for Agents page - Da Nang government staff

export interface MockAgent {
  id: string;
  name: string;
  email: string;
  role: 'admin' | 'agent';
  status: 'online' | 'offline' | 'away';
  avatar?: string;
  replies: number;
  participated: number;
  closed: number;
}

export interface ActivityLog {
  id: string;
  agentId: string;
  agentName: string;
  customer: string;
  snippet: string;
  timestamp: string;
}

export const mockAgents: MockAgent[] = [
  {
    id: '1',
    name: 'Nguyễn Hoàng Anh',
    email: 'hoang.anh@danang.gov.vn',
    role: 'admin',
    status: 'online',
    replies: 156,
    participated: 94,
    closed: 72,
  },
  {
    id: '2',
    name: 'Trần Thị Bình',
    email: 'thi.binh@danang.gov.vn',
    role: 'agent',
    status: 'online',
    replies: 108,
    participated: 67,
    closed: 51,
  },
  {
    id: '3',
    name: 'Lê Hoàng Cường',
    email: 'hoang.cuong@danang.gov.vn',
    role: 'agent',
    status: 'away',
    replies: 83,
    participated: 50,
    closed: 38,
  },
  {
    id: '4',
    name: 'Phạm Thị Diễm',
    email: 'thi.diem@danang.gov.vn',
    role: 'agent',
    status: 'offline',
    replies: 61,
    participated: 35,
    closed: 27,
  },
  {
    id: '5',
    name: 'Võ Minh Đức',
    email: 'minh.duc@danang.gov.vn',
    role: 'agent',
    status: 'online',
    replies: 124,
    participated: 78,
    closed: 60,
  },
];

export const mockActivities: ActivityLog[] = [
  {
    id: 'a1',
    agentId: '1',
    agentName: 'Nguyễn Hoàng Anh',
    customer: 'Nguyễn Thanh Hải',
    snippet: 'Hồ sơ cấp phép xây dựng của anh cần bổ sung bản vẽ thiết kế có xác nhận của đơn vị tư vấn...',
    timestamp: '4 phút trước',
  },
  {
    id: 'a2',
    agentId: '2',
    agentName: 'Trần Thị Bình',
    customer: 'Trần Thị Mỹ Linh',
    snippet: 'Thời gian xử lý đăng ký khai sinh tại bộ phận một cửa quận Hải Châu là 1 ngày làm việc.',
    timestamp: '15 phút trước',
  },
  {
    id: 'a3',
    agentId: '3',
    agentName: 'Lê Hoàng Cường',
    customer: 'Lê Văn Phước',
    snippet: 'Để chuyển nhượng quyền sử dụng đất, anh cần chuẩn bị CCCD bản gốc, sổ đỏ bản gốc và hợp đồng chuyển nhượng có công chứng.',
    timestamp: '32 phút trước',
  },
  {
    id: 'a4',
    agentId: '1',
    agentName: 'Nguyễn Hoàng Anh',
    customer: 'Võ Thị Hồng Nhung',
    snippet: 'Để xác nhận tạm trú phục vụ hồ sơ học bổng, em mang sổ tạm trú hoặc giấy xác nhận của chủ nhà đến UBND phường.',
    timestamp: '48 phút trước',
  },
  {
    id: 'a5',
    agentId: '5',
    agentName: 'Võ Minh Đức',
    customer: 'Đinh Quốc Bảo',
    snippet: 'Hồ sơ thành lập chi nhánh tại Đà Nẵng gồm: quyết định thành lập, giấy phép kinh doanh công ty mẹ và thông tin người đứng đầu chi nhánh.',
    timestamp: '1 giờ trước',
  },
  {
    id: 'a6',
    agentId: '2',
    agentName: 'Trần Thị Bình',
    customer: 'Phạm Thị Thanh Vân',
    snippet: 'Thủ tục cấp lại sổ hộ khẩu bị mất cần đơn đề nghị, CCCD và xác nhận của UBND phường nơi đăng ký thường trú.',
    timestamp: '1 giờ 35 phút trước',
  },
];
