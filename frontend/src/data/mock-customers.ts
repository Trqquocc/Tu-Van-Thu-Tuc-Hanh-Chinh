// Mock data for Customers page - used for development/demo purposes

export type CustomerType = 'customer' | 'lead' | 'guest';

export interface Customer {
  id: string;
  session_id?: string;
  name: string;
  email: string;
  phone: string;
  language?: string;
  timezone: string;
  channel?: string;
  type: CustomerType;
  country: string;
  city: string;
  firstSeen?: string;
  lastSeen?: string;
  created_at?: string;
  gender: 'male' | 'female' | 'unknown';
  birthday?: string;
  webSessions?: number;
  labels: string[];
  note?: string;
  notes?: string;
  avatar_url?: string;
  activities?: { time: string; text: string }[];
}

export interface Visitor {
  id: string;
  name: string;
  startChat: boolean;
  timeOnSite: string;
  status: 'active' | 'idle';
  location: string;
  channel: string;
  currentPage: string;
  device: 'desktop' | 'mobile' | 'tablet';
}

export const mockCustomers: Customer[] = [
  {
    id: 'c1',
    name: 'Nguyễn Thanh Hải',
    email: 'nguyenthanhhai.dn@gmail.com',
    phone: '0905123456',
    language: 'vi',
    timezone: 'Asia/Ho_Chi_Minh',
    channel: 'Website Widget',
    type: 'customer',
    country: 'Việt Nam',
    city: 'Đà Nẵng',
    firstSeen: '2024-01-10T08:00:00Z',
    lastSeen: '2024-03-20T09:15:00Z',
    gender: 'male',
    birthday: '1988-04-15',
    webSessions: 14,
    labels: ['VIP', 'Doanh nghiệp'],
    note: 'Chủ doanh nghiệp, thường hỏi về cấp phép kinh doanh và thuế.',
    activities: [
      { time: '2024-03-20T09:15:00Z', text: 'Hỏi về gia hạn giấy phép kinh doanh hộ cá thể' },
      { time: '2024-03-10T14:30:00Z', text: 'Tư vấn thủ tục đăng ký thêm ngành nghề kinh doanh' },
      { time: '2024-02-15T10:00:00Z', text: 'Truy cập trang hướng dẫn nộp hồ sơ trực tuyến' },
    ],
  },
  {
    id: 'c2',
    name: 'Trần Thị Mỹ Linh',
    email: 'tranthimylinh@yahoo.com',
    phone: '0914567890',
    language: 'vi',
    timezone: 'Asia/Ho_Chi_Minh',
    channel: 'Zalo',
    type: 'customer',
    country: 'Việt Nam',
    city: 'Đà Nẵng',
    firstSeen: '2024-02-05T09:00:00Z',
    lastSeen: '2024-03-18T16:00:00Z',
    gender: 'female',
    birthday: '1992-07-20',
    webSessions: 8,
    labels: ['Hộ gia đình'],
    note: 'Hỏi nhiều về thủ tục hộ tịch và đăng ký khai sinh cho con.',
    activities: [
      { time: '2024-03-18T16:00:00Z', text: 'Hỏi về hồ sơ đăng ký khai sinh cho trẻ sinh ở nước ngoài' },
      { time: '2024-03-01T11:00:00Z', text: 'Tư vấn thủ tục cấp bản sao giấy khai sinh' },
    ],
  },
  {
    id: 'c3',
    name: 'Lê Văn Phước',
    email: 'levanphuoc.danang@gmail.com',
    phone: '0935678901',
    language: 'vi',
    timezone: 'Asia/Ho_Chi_Minh',
    channel: 'Website Widget',
    type: 'lead',
    country: 'Việt Nam',
    city: 'Đà Nẵng',
    firstSeen: '2024-03-12T10:00:00Z',
    lastSeen: '2024-03-22T08:45:00Z',
    gender: 'male',
    webSessions: 4,
    labels: ['Khẩn cấp'],
    note: 'Cần hỗ trợ khẩn về thủ tục chuyển nhượng đất đai trước hạn chót.',
    activities: [
      { time: '2024-03-22T08:45:00Z', text: 'Yêu cầu tư vấn khẩn thủ tục sang tên quyền sử dụng đất' },
      { time: '2024-03-15T09:30:00Z', text: 'Truy cập trang thủ tục đất đai' },
    ],
  },
  {
    id: 'c4',
    name: 'Phạm Thị Thanh Vân',
    email: 'phamthithanhvan@gmail.com',
    phone: '0946789012',
    language: 'vi',
    timezone: 'Asia/Ho_Chi_Minh',
    channel: 'Website Widget',
    type: 'customer',
    country: 'Việt Nam',
    city: 'Quảng Nam',
    firstSeen: '2024-01-20T14:00:00Z',
    lastSeen: '2024-03-21T10:30:00Z',
    gender: 'female',
    birthday: '1975-11-08',
    webSessions: 11,
    labels: ['Người cao tuổi', 'Hộ gia đình'],
    note: 'Cần hỗ trợ thêm vì không quen sử dụng dịch vụ trực tuyến.',
    activities: [
      { time: '2024-03-21T10:30:00Z', text: 'Hỏi về thủ tục cấp lại sổ hộ khẩu bị mất' },
      { time: '2024-02-28T09:00:00Z', text: 'Tư vấn thủ tục tách hộ khẩu' },
      { time: '2024-01-25T14:00:00Z', text: 'Hỏi về giấy tờ cần thiết khi đăng ký thường trú' },
    ],
  },
  {
    id: 'c5',
    name: 'Huỳnh Minh Khoa',
    email: '',
    phone: '',
    language: 'vi',
    timezone: 'Asia/Ho_Chi_Minh',
    channel: 'Website Widget',
    type: 'guest',
    country: 'Việt Nam',
    city: 'Đà Nẵng',
    firstSeen: '2024-03-22T07:50:00Z',
    lastSeen: '2024-03-22T08:10:00Z',
    gender: 'male',
    webSessions: 1,
    labels: [],
    note: '',
    activities: [
      { time: '2024-03-22T07:50:00Z', text: 'Truy cập trang thủ tục cấp CCCD lần đầu' },
    ],
  },
  {
    id: 'c6',
    name: 'Võ Thị Hồng Nhung',
    email: 'vothihongnhung@gmail.com',
    phone: '0957890123',
    language: 'vi',
    timezone: 'Asia/Ho_Chi_Minh',
    channel: 'Zalo',
    type: 'customer',
    country: 'Việt Nam',
    city: 'Đà Nẵng',
    firstSeen: '2023-11-10T09:00:00Z',
    lastSeen: '2024-03-16T15:00:00Z',
    gender: 'female',
    birthday: '1995-03-25',
    webSessions: 20,
    labels: ['VIP', 'Sinh viên'],
    note: 'Sinh viên năm cuối, thường hỏi về thủ tục xác nhận cư trú và giấy tờ học bổng.',
    activities: [
      { time: '2024-03-16T15:00:00Z', text: 'Hỏi về xác nhận tạm trú để làm hồ sơ học bổng' },
      { time: '2024-02-20T10:30:00Z', text: 'Tư vấn thủ tục gia hạn tạm trú' },
      { time: '2024-01-08T09:00:00Z', text: 'Hỏi về hồ sơ đăng ký tạm trú lần đầu' },
    ],
  },
  {
    id: 'c7',
    name: 'Đinh Quốc Bảo',
    email: 'dinhquocbao.dn@gmail.com',
    phone: '0968901234',
    language: 'vi',
    timezone: 'Asia/Ho_Chi_Minh',
    channel: 'Website Widget',
    type: 'lead',
    country: 'Việt Nam',
    city: 'Huế',
    firstSeen: '2024-03-19T15:30:00Z',
    lastSeen: '2024-03-21T11:00:00Z',
    gender: 'male',
    webSessions: 3,
    labels: ['Doanh nghiệp'],
    note: 'Đang tìm hiểu về thủ tục mở chi nhánh doanh nghiệp tại Đà Nẵng.',
    activities: [
      { time: '2024-03-21T11:00:00Z', text: 'Hỏi về hồ sơ thành lập chi nhánh công ty' },
      { time: '2024-03-19T15:30:00Z', text: 'Truy cập trang đăng ký kinh doanh lần đầu' },
    ],
  },
  {
    id: 'c8',
    name: 'Nguyễn Thị Bảo Châu',
    email: 'nguyenthibaochau@yahoo.com',
    phone: '0979012345',
    language: 'vi',
    timezone: 'Asia/Ho_Chi_Minh',
    channel: 'Website Widget',
    type: 'lead',
    country: 'Việt Nam',
    city: 'Đà Nẵng',
    firstSeen: '2024-03-08T11:00:00Z',
    lastSeen: '2024-03-20T14:00:00Z',
    gender: 'female',
    webSessions: 6,
    labels: ['Hộ gia đình'],
    note: 'Quan tâm đến thủ tục xây dựng nhà ở tư nhân.',
    activities: [
      { time: '2024-03-20T14:00:00Z', text: 'Hỏi về hồ sơ xin cấp phép xây dựng nhà ở riêng lẻ' },
      { time: '2024-03-12T10:00:00Z', text: 'Tư vấn điều kiện cấp phép xây dựng' },
    ],
  },
];

export const mockVisitors: Visitor[] = [
  {
    id: 'v1',
    name: 'Trần Văn Minh',
    startChat: true,
    timeOnSite: '6:42',
    status: 'active',
    location: 'Đà Nẵng, VN',
    channel: 'Website Widget',
    currentPage: '/thu-tuc/dat-dai',
    device: 'desktop',
  },
  {
    id: 'v2',
    name: 'Khách 118.70.x.x',
    startChat: false,
    timeOnSite: '2:15',
    status: 'idle',
    location: 'Quảng Nam, VN',
    channel: 'Website Widget',
    currentPage: '/giay-phep/xay-dung',
    device: 'mobile',
  },
  {
    id: 'v3',
    name: 'Lê Thị Thu Hà',
    startChat: true,
    timeOnSite: '10:55',
    status: 'active',
    location: 'Đà Nẵng, VN',
    channel: 'Website Widget',
    currentPage: '/thu-tuc/khai-sinh',
    device: 'desktop',
  },
  {
    id: 'v4',
    name: 'Khách 42.112.x.x',
    startChat: false,
    timeOnSite: '0:48',
    status: 'idle',
    location: 'Huế, VN',
    channel: 'Website Widget',
    currentPage: '/huong-dan/cccd',
    device: 'tablet',
  },
];
