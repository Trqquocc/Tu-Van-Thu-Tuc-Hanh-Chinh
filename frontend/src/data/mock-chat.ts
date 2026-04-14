// Mock chat conversations and messages for development/demo purposes
// Topics: thủ tục hành chính Đà Nẵng

export interface MockChatMessage {
  id: string;
  conversationId: string;
  senderType: 'visitor' | 'bot' | 'agent';
  content: string;
  createdAt: string;
}

export interface MockConversation {
  id: string;
  visitorName: string;
  status: 'bot' | 'agent' | 'closed';
  lastMessage: string;
  updatedAt: string;
  unreadCount: number;
}

export const mockConversations: MockConversation[] = [
  {
    id: 'conv1',
    visitorName: 'Nguyễn Thanh Hải',
    status: 'agent',
    lastMessage: 'Vâng, tôi sẽ bổ sung bản vẽ thiết kế ngay ạ.',
    updatedAt: '2024-03-22T09:10:00Z',
    unreadCount: 2,
  },
  {
    id: 'conv2',
    visitorName: 'Trần Thị Mỹ Linh',
    status: 'bot',
    lastMessage: 'Bạn cần chuẩn bị giấy chứng sinh, CCCD của bố/mẹ và sổ hộ khẩu.',
    updatedAt: '2024-03-22T08:45:00Z',
    unreadCount: 0,
  },
  {
    id: 'conv3',
    visitorName: 'Lê Văn Phước',
    status: 'agent',
    lastMessage: 'Anh cần đến Văn phòng đăng ký đất đai trước 16h hôm nay.',
    updatedAt: '2024-03-22T08:30:00Z',
    unreadCount: 1,
  },
  {
    id: 'conv4',
    visitorName: 'Võ Thị Hồng Nhung',
    status: 'closed',
    lastMessage: 'Cảm ơn bạn đã hỗ trợ, tôi đã hoàn thành hồ sơ rồi ạ!',
    updatedAt: '2024-03-21T15:20:00Z',
    unreadCount: 0,
  },
  {
    id: 'conv5',
    visitorName: 'Huỳnh Minh Khoa',
    status: 'bot',
    lastMessage: 'Thời gian xử lý cấp CCCD lần đầu là 7 ngày làm việc.',
    updatedAt: '2024-03-22T07:55:00Z',
    unreadCount: 0,
  },
];

export const mockChatMessages: MockChatMessage[] = [
  // conv1 - Cấp phép xây dựng
  {
    id: 'm1',
    conversationId: 'conv1',
    senderType: 'visitor',
    content: 'Xin chào, tôi muốn hỏi về thủ tục xin cấp phép xây dựng nhà ở tư nhân.',
    createdAt: '2024-03-22T08:50:00Z',
  },
  {
    id: 'm2',
    conversationId: 'conv1',
    senderType: 'bot',
    content: 'Xin chào anh/chị! Để xin cấp phép xây dựng nhà ở riêng lẻ, bạn cần chuẩn bị: đơn xin phép xây dựng, bản vẽ thiết kế công trình, giấy tờ chứng minh quyền sử dụng đất và CCCD bản sao công chứng. Bạn có muốn biết thêm chi tiết không?',
    createdAt: '2024-03-22T08:51:00Z',
  },
  {
    id: 'm3',
    conversationId: 'conv1',
    senderType: 'visitor',
    content: 'Bản vẽ thiết kế cần có xác nhận của đơn vị nào không ạ?',
    createdAt: '2024-03-22T08:53:00Z',
  },
  {
    id: 'm4',
    conversationId: 'conv1',
    senderType: 'agent',
    content: 'Chào anh Hải! Bản vẽ thiết kế cần có xác nhận của đơn vị tư vấn thiết kế có tư cách pháp nhân và chủ nhiệm đồ án có chứng chỉ hành nghề hợp lệ. Anh đã có đơn vị tư vấn chưa ạ?',
    createdAt: '2024-03-22T09:05:00Z',
  },
  {
    id: 'm5',
    conversationId: 'conv1',
    senderType: 'visitor',
    content: 'Vâng, tôi sẽ bổ sung bản vẽ thiết kế ngay ạ.',
    createdAt: '2024-03-22T09:10:00Z',
  },

  // conv2 - Đăng ký khai sinh
  {
    id: 'm6',
    conversationId: 'conv2',
    senderType: 'visitor',
    content: 'Tôi cần đăng ký khai sinh cho bé mới sinh, cần giấy tờ gì ạ?',
    createdAt: '2024-03-22T08:30:00Z',
  },
  {
    id: 'm7',
    conversationId: 'conv2',
    senderType: 'bot',
    content: 'Chào chị! Để đăng ký khai sinh, chị cần chuẩn bị: Giấy chứng sinh do bệnh viện cấp, CCCD của cả bố và mẹ (bản gốc + photo), Sổ hộ khẩu hoặc giấy xác nhận cư trú. Thời gian đăng ký trong vòng 60 ngày kể từ ngày sinh.',
    createdAt: '2024-03-22T08:31:00Z',
  },
  {
    id: 'm8',
    conversationId: 'conv2',
    senderType: 'visitor',
    content: 'Bé sinh ở bệnh viện tư thì giấy chứng sinh có khác không ạ?',
    createdAt: '2024-03-22T08:33:00Z',
  },
  {
    id: 'm9',
    conversationId: 'conv2',
    senderType: 'bot',
    content: 'Giấy chứng sinh do bệnh viện tư nhân cấp vẫn có giá trị như bệnh viện công, miễn là có đầy đủ chữ ký và đóng dấu của cơ sở y tế. Bạn cần chuẩn bị giấy chứng sinh, CCCD của bố/mẹ và sổ hộ khẩu.',
    createdAt: '2024-03-22T08:45:00Z',
  },

  // conv3 - Thủ tục đất đai (khẩn cấp)
  {
    id: 'm10',
    conversationId: 'conv3',
    senderType: 'visitor',
    content: 'Tôi cần chuyển nhượng đất gấp, hôm nay là hạn chót theo hợp đồng. Cần làm gì ạ?',
    createdAt: '2024-03-22T08:10:00Z',
  },
  {
    id: 'm11',
    conversationId: 'conv3',
    senderType: 'bot',
    content: 'Tôi hiểu đây là tình huống khẩn cấp. Để chuyển nhượng quyền sử dụng đất, cần: hợp đồng chuyển nhượng có công chứng, CCCD bản gốc của hai bên, sổ đỏ/sổ hồng bản gốc và giấy tờ liên quan. Tôi sẽ chuyển bạn đến nhân viên tư vấn ngay.',
    createdAt: '2024-03-22T08:11:00Z',
  },
  {
    id: 'm12',
    conversationId: 'conv3',
    senderType: 'agent',
    content: 'Chào anh Phước! Tôi là Cường, nhân viên tư vấn. Anh cần đến Văn phòng đăng ký đất đai Chi nhánh quận Sơn Trà trước 16h hôm nay. Hãy mang đầy đủ hợp đồng công chứng và sổ đỏ. Anh có thể đến được không?',
    createdAt: '2024-03-22T08:25:00Z',
  },
  {
    id: 'm13',
    conversationId: 'conv3',
    senderType: 'visitor',
    content: 'Được ạ, tôi sẽ đến ngay. Cảm ơn bạn nhiều!',
    createdAt: '2024-03-22T08:28:00Z',
  },
  {
    id: 'm14',
    conversationId: 'conv3',
    senderType: 'agent',
    content: 'Anh cần đến Văn phòng đăng ký đất đai trước 16h hôm nay. Chúc anh hoàn thành thủ tục suôn sẻ!',
    createdAt: '2024-03-22T08:30:00Z',
  },

  // conv4 - Cấp CCCD (đã đóng)
  {
    id: 'm15',
    conversationId: 'conv4',
    senderType: 'visitor',
    content: 'Tôi muốn hỏi về thủ tục cấp đổi CCCD gắn chip.',
    createdAt: '2024-03-21T14:30:00Z',
  },
  {
    id: 'm16',
    conversationId: 'conv4',
    senderType: 'bot',
    content: 'Để cấp đổi CCCD gắn chip, bạn cần mang CCCD cũ đến Công an quận/huyện nơi đăng ký hộ khẩu. Thời gian xử lý 7 ngày làm việc, lệ phí miễn phí trong đợt đổi đại trà.',
    createdAt: '2024-03-21T14:31:00Z',
  },
  {
    id: 'm17',
    conversationId: 'conv4',
    senderType: 'visitor',
    content: 'Có cần đặt lịch hẹn trước không ạ?',
    createdAt: '2024-03-21T14:35:00Z',
  },
  {
    id: 'm18',
    conversationId: 'conv4',
    senderType: 'agent',
    content: 'Chị có thể đặt lịch hẹn qua cổng dịch vụ công trực tuyến danang.gov.vn hoặc đến trực tiếp vào buổi sáng từ 7h30-11h30. Đặt lịch trước sẽ giúp chị không phải chờ lâu.',
    createdAt: '2024-03-21T14:50:00Z',
  },
  {
    id: 'm19',
    conversationId: 'conv4',
    senderType: 'visitor',
    content: 'Cảm ơn bạn đã hỗ trợ, tôi đã hoàn thành hồ sơ rồi ạ!',
    createdAt: '2024-03-21T15:20:00Z',
  },

  // conv5 - Cấp CCCD lần đầu
  {
    id: 'm20',
    conversationId: 'conv5',
    senderType: 'visitor',
    content: 'Tôi cần làm CCCD lần đầu, hiện tại đang dùng CMND cũ.',
    createdAt: '2024-03-22T07:50:00Z',
  },
  {
    id: 'm21',
    conversationId: 'conv5',
    senderType: 'bot',
    content: 'Chào bạn! Để làm CCCD lần đầu (chuyển từ CMND), bạn cần mang CMND cũ và sổ hộ khẩu đến Công an quận/huyện nơi đăng ký thường trú. Không cần nộp thêm ảnh vì sẽ chụp tại chỗ.',
    createdAt: '2024-03-22T07:51:00Z',
  },
  {
    id: 'm22',
    conversationId: 'conv5',
    senderType: 'visitor',
    content: 'Mất bao lâu để nhận thẻ ạ?',
    createdAt: '2024-03-22T07:53:00Z',
  },
  {
    id: 'm23',
    conversationId: 'conv5',
    senderType: 'bot',
    content: 'Thời gian xử lý cấp CCCD lần đầu là 7 ngày làm việc.',
    createdAt: '2024-03-22T07:55:00Z',
  },
];
