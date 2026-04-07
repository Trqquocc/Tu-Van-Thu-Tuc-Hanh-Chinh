// Mock data for Reports page

export type TimeRange = '7' | '30' | '60' | '90';

function genDays(n: number) {
  const days: string[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    days.push(`${d.getDate()}/${d.getMonth() + 1}`);
  }
  return days;
}

function randArr(n: number, min: number, max: number) {
  return Array.from({ length: n }, () => Math.floor(Math.random() * (max - min) + min));
}

export function getCustomerTrafficData(range: number) {
  const labels = genDays(range);
  return labels.map((date, i) => ({
    date,
    total: 80 + i * 3 + Math.floor(Math.random() * 20),
    leads: 20 + i * 1 + Math.floor(Math.random() * 10),
    customers: 30 + i * 2 + Math.floor(Math.random() * 15),
    guests: 25 + Math.floor(Math.random() * 12),
  }));
}

export function getConversationsData(range: number) {
  const labels = genDays(range);
  return labels.map((date, i) => ({
    date,
    conversations: 50 + i * 2 + Math.floor(Math.random() * 20),
    open: 15 + Math.floor(Math.random() * 10),
    participated: 30 + i + Math.floor(Math.random() * 15),
    closed: 10 + i + Math.floor(Math.random() * 8),
  }));
}

export const customerByCountry = [
  { name: 'Việt Nam', value: 72 },
  { name: 'Mỹ', value: 10 },
  { name: 'Nhật Bản', value: 8 },
  { name: 'Hàn Quốc', value: 6 },
  { name: 'Khác', value: 4 },
];

export const customerByLanguage = [
  { name: 'Tiếng Việt', value: 75 },
  { name: 'Tiếng Anh', value: 15 },
  { name: 'Tiếng Nhật', value: 6 },
  { name: 'Khác', value: 4 },
];

export const customerByChannel = [
  { name: 'Website', value: 45 },
  { name: 'Facebook', value: 30 },
  { name: 'Zalo', value: 20 },
  { name: 'Khác', value: 5 },
];

// Heatmap: 7 days x 24 hours
const DAYS = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'CN'];
export function getHeatmapData() {
  return DAYS.map((day) => ({
    day,
    hours: randArr(24, 0, 40),
  }));
}

export const teamPerformance = {
  medianFirstResponse: '2 phút 15 giây',
  medianResponse: '1 phút 48 giây',
  medianClose: '12 phút 30 giây',
  agents: [
    {
      name: 'Nguyễn Văn An',
      replies: 142,
      participated: 87,
      closed: 65,
      firstResponse: '1 phút 52 giây',
      response: '1 phút 20 giây',
      timeToClose: '10 phút',
    },
    {
      name: 'Trần Thị Bình',
      replies: 98,
      participated: 61,
      closed: 48,
      firstResponse: '2 phút 30 giây',
      response: '2 phút',
      timeToClose: '14 phút',
    },
    {
      name: 'Lê Hoàng Cường',
      replies: 76,
      participated: 44,
      closed: 33,
      firstResponse: '3 phút',
      response: '2 phút 10 giây',
      timeToClose: '15 phút',
    },
  ],
};

export const individualPerformance = {
  replies: 142,
  participated: 87,
  closed: 65,
  medianFirstResponse: '1 phút 52 giây',
  medianResponse: '1 phút 20 giây',
  medianClose: '10 phút',
};
