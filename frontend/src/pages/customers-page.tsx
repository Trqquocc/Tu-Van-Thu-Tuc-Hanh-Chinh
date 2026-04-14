import { useState, useEffect, useCallback } from 'react';
import { Customer, CustomerType } from '../data/mock-customers';
import CustomersFilterSidebar, { CustomerFilter } from '../components/customers/customers-filter-sidebar';
import CustomersTable from '../components/customers/customers-table';
import CustomerProfilePanel from '../components/customers/customer-profile-panel';
import VisitorsTable, { LiveVisitor } from '../components/customers/visitors-table';
import apiClient from '../api/api-client';
import { useWebSocket } from '../hooks/use-websocket';

interface VisitorsApiResponse {
  total: number;
  page: number;
  page_size: number;
  items: ApiVisitor[];
}

interface ApiVisitor {
  id: string;
  session_id: string;
  name: string | null;
  type: string | null;
  phone: string | null;
  email: string | null;
  country: string | null;
  city: string | null;
  timezone: string | null;
  gender: string | null;
  birthday: string | null;
  labels: string[];
  notes: string | null;
  avatar_url: string | null;
  created_at: string | null;
}

function mapApiToCustomer(v: ApiVisitor): Customer {
  return {
    id: v.id,
    session_id: v.session_id,
    name: v.name || 'Khách ẩn danh',
    email: v.email || '',
    phone: v.phone || '',
    timezone: v.timezone || '',
    type: (v.type as CustomerType) || 'guest',
    country: v.country || '',
    city: v.city || '',
    gender: (v.gender as 'male' | 'female' | 'unknown') || 'unknown',
    birthday: v.birthday || undefined,
    labels: v.labels || [],
    notes: v.notes || undefined,
    avatar_url: v.avatar_url || undefined,
    created_at: v.created_at || undefined,
  };
}

export default function CustomersPage() {
  const [filter, setFilter] = useState<CustomerFilter>('all');
  const [selected, setSelected] = useState<Customer | null>(null);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [liveVisitors, setLiveVisitors] = useState<LiveVisitor[]>([]);
  const [liveLoading, setLiveLoading] = useState(false);
  const { lastMessage } = useWebSocket();

  useEffect(() => {
    fetchCustomers();
  }, []);

  // Fetch live visitors when switching to visitors tab
  const fetchLiveVisitors = useCallback(async () => {
    setLiveLoading(true);
    try {
      const res = await apiClient.get<LiveVisitor[]>('/visitors/live');
      setLiveVisitors(res.data);
    } catch {
      setLiveVisitors([]);
    } finally {
      setLiveLoading(false);
    }
  }, []);

  useEffect(() => {
    if (filter === 'visitors') fetchLiveVisitors();
  }, [filter, fetchLiveVisitors]);

  // Update live visitors list from WebSocket events
  useEffect(() => {
    if (!lastMessage || filter !== 'visitors') return;
    if (lastMessage.type === 'visitor_connected' || lastMessage.type === 'visitor_disconnected') {
      fetchLiveVisitors();
    }
  }, [lastMessage, filter, fetchLiveVisitors]);

  async function fetchCustomers() {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.get<VisitorsApiResponse>('/visitors', {
        params: { page: 1, page_size: 100 },
      });
      setCustomers(res.data.items.map(mapApiToCustomer));
    } catch (err) {
      console.error('Failed to load customers:', err);
      setError('Không thể tải danh sách khách hàng.');
    } finally {
      setLoading(false);
    }
  }

  const counts = {
    all: customers.length,
    customer: customers.filter((c) => c.type === 'customer').length,
    lead: customers.filter((c) => c.type === 'lead').length,
    guest: customers.filter((c) => c.type === 'guest').length,
  };

  const filtered =
    filter === 'all' || filter === 'visitors'
      ? customers
      : customers.filter((c) => c.type === filter);

  function handleFilterChange(f: CustomerFilter) {
    setFilter(f);
    setSelected(null);
  }

  return (
    <div className="flex h-full overflow-hidden bg-gray-50">
      <CustomersFilterSidebar active={filter} onChange={handleFilterChange} counts={counts} />

      <div className="flex-1 flex overflow-hidden">
        <div className="flex-1 bg-white overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-gray-100 shrink-0">
            <h1 className="text-base font-bold text-gray-900">
              {filter === 'visitors' ? 'Khách đang truy cập' : 'Khách hàng'}
            </h1>
          </div>

          {filter === 'visitors' ? (
            <VisitorsTable visitors={liveVisitors} loading={liveLoading} />
          ) : loading ? (
            <div className="flex-1 flex items-center justify-center">
              <p className="text-sm text-gray-400">Đang tải...</p>
            </div>
          ) : error ? (
            <div className="flex-1 flex flex-col items-center justify-center gap-3">
              <p className="text-sm text-red-500">{error}</p>
              <button
                onClick={fetchCustomers}
                className="text-sm text-blue-600 hover:text-blue-700 font-medium"
              >
                Thử lại
              </button>
            </div>
          ) : (
            <CustomersTable
              customers={filtered}
              onSelect={setSelected}
              selectedId={selected?.id}
              onRefresh={fetchCustomers}
            />
          )}
        </div>

        {selected && filter !== 'visitors' && (
          <CustomerProfilePanel
            customer={selected}
            onClose={() => setSelected(null)}
          />
        )}
      </div>
    </div>
  );
}
