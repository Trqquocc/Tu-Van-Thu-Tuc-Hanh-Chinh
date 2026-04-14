// Knowledge Base types and mock data

export interface KbCategory {
  id: string;
  name: string;
  articleCount: number;
}

export interface KbArticle {
  id: string;
  title: string;
  categoryId: string;
  status: 'published' | 'draft';
  updatedAt: string;
  content: string;
  tags?: string[];
  widgetIds?: string[];
  files?: KbFile[];
}

export interface KbFile {
  id: string;
  name: string;
  url: string;
  size?: number;
  uploadedAt?: string;
}

export const mockCategories: KbCategory[] = [
  { id: 'c1', name: 'Đăng ký kinh doanh', articleCount: 8 },
  { id: 'c2', name: 'Hộ khẩu & Cư trú', articleCount: 6 },
  { id: 'c3', name: 'Giấy phép xây dựng', articleCount: 5 },
  { id: 'c4', name: 'Đất đai & Nhà ở', articleCount: 9 },
  { id: 'c5', name: 'Giấy tờ xe cộ', articleCount: 4 },
  { id: 'c6', name: 'Thuế & Phí', articleCount: 7 },
];

export const mockArticles: KbArticle[] = [
  {
    id: 'a1',
    title: 'Hướng dẫn đăng ký hộ kinh doanh cá thể',
    categoryId: 'c1',
    status: 'published',
    updatedAt: '01/04/2026',
    tags: ['kinh doanh', 'đăng ký'],
    content:
      'Để đăng ký hộ kinh doanh cá thể, công dân cần chuẩn bị hồ sơ gồm: đơn đăng ký, bản sao CMND/CCCD, giấy tờ chứng minh địa điểm kinh doanh...',
  },
  {
    id: 'a2',
    title: 'Thủ tục nhập hộ khẩu mới',
    categoryId: 'c2',
    status: 'published',
    updatedAt: '30/03/2026',
    tags: ['hộ khẩu', 'cư trú'],
    content:
      'Thủ tục nhập hộ khẩu mới cần các giấy tờ: sổ hộ khẩu gốc, CMND/CCCD bản gốc, giấy tờ nhà đất hoặc hợp đồng thuê nhà công chứng...',
  },
  {
    id: 'a3',
    title: 'Hồ sơ xin cấp phép xây dựng nhà ở',
    categoryId: 'c3',
    status: 'published',
    updatedAt: '28/03/2026',
    content:
      'Hồ sơ xin cấp phép xây dựng gồm: đơn xin cấp phép, giấy tờ quyền sử dụng đất, bản vẽ thiết kế được duyệt...',
  },
  {
    id: 'a4',
    title: 'Quy trình chuyển nhượng quyền sử dụng đất',
    categoryId: 'c4',
    status: 'published',
    updatedAt: '25/03/2026',
    content: 'Quy trình chuyển nhượng quyền sử dụng đất gồm các bước: lập hợp đồng công chứng, nộp hồ sơ tại Văn phòng đăng ký đất đai...',
  },
  {
    id: 'a5',
    title: 'Đăng ký xe mô tô - xe gắn máy',
    categoryId: 'c5',
    status: 'draft',
    updatedAt: '20/03/2026',
    content: 'Hồ sơ đăng ký xe mô tô gồm: giấy tờ xe (chứng từ nguồn gốc), CMND/CCCD chủ xe, tờ khai đăng ký xe...',
  },
  {
    id: 'a6',
    title: 'Kê khai thuế thu nhập cá nhân',
    categoryId: 'c6',
    status: 'published',
    updatedAt: '18/03/2026',
    content: 'Cá nhân có thu nhập chịu thuế cần kê khai và nộp thuế TNCN định kỳ. Hướng dẫn chi tiết các bước thực hiện...',
  },
  {
    id: 'a7',
    title: 'Thủ tục tách thửa đất',
    categoryId: 'c4',
    status: 'draft',
    updatedAt: '15/03/2026',
    content: 'Để tách thửa đất, chủ sử dụng đất cần nộp hồ sơ tại UBND xã/phường nơi có đất...',
  },
  {
    id: 'a8',
    title: 'Đăng ký thay đổi nội dung kinh doanh',
    categoryId: 'c1',
    status: 'published',
    updatedAt: '10/03/2026',
    content: 'Khi thay đổi ngành nghề, địa chỉ, vốn điều lệ, doanh nghiệp cần thực hiện thủ tục đăng ký thay đổi...',
  },
];
