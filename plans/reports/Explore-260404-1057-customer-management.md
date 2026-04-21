# Customer List/Management Exploration Report

**Date**: 2026-04-04  
**Scope**: Customer management API endpoints, frontend components, and label/badge styling

---

## Executive Summary

This project has a complete customer (khách hàng) management system with:
- **3 customer types**: customer, lead, guest (+ live visitors view)
- **Label system**: Dynamic color-coded labels with preset palettes
- **Backend API**: RESTful endpoints for visitor/customer operations
- **Frontend UI**: Multi-table views with search, sort, and profile panel

---

## 1. API Endpoints (Customer List)

### Backend Location
`/home/dmin/Tu-van-TTHC/backend/app/api/visitors.py`

#### Endpoints

| Method | Endpoint | Purpose |
|--------|----------|---------|
| GET | `/visitors` | List all visitors with pagination (page, page_size params) |
| GET | `/visitors/{visitor_id}` | Get individual visitor details |
| PATCH | `/visitors/{visitor_id}` | Update visitor profile (name, type, phone, email, country, city, timezone, gender, birthday, labels, notes, avatar_url) |
| POST | `/visitors/{visitor_id}/labels` | Add label to visitor |
| DELETE | `/visitors/{visitor_id}/labels/{label}` | Remove label from visitor |

#### Request/Response Model (VisitorUpdateRequest)
```python
name: str | None
type: str | None  # 'guest' | 'lead' | 'customer'
phone: str | None
email: str | None
country: str | None
city: str | None
timezone: str | None
gender: str | None
birthday: str | None
labels: list[str] | None
notes: str | None
avatar_url: str | None
```

#### Database Model (Visitor)
- **Table**: `visitors`
- **Key Fields**:
  - `id` (UUID)
  - `session_id` (String, unique, indexed)
  - `type` (String: 'guest'|'lead'|'customer', default='guest')
  - `labels` (JSONB array, default=[])
  - `notes` (Text)
  - Extended profile: phone, email, country, city, timezone, gender, birthday, avatar_url

---

## 2. Frontend Components (Customer Display)

### Main Page
**Location**: `/home/dmin/Tu-van-TTHC/frontend/src/pages/customers-page.tsx`

Features:
- Filter sidebar with 5 options: All, Customers, Leads, Guests, Live Visitors
- Displays count badges for each filter category
- Shows customers table or live visitors table based on active filter
- Slide-in profile panel when customer is selected

### Components Breakdown

#### A. CustomersFilterSidebar
**Location**: `/home/dmin/Tu-van-TTHC/frontend/src/components/customers/customers-filter-sidebar.tsx`

- **Filters**: 
  - All, Customer (Khách hàng), Lead (Tiềm năng), Guest (Khách vãng lai), Visitors (Đang truy cập)
- **Badges**: Count badges with color-coded backgrounds (blue for active)
- **Special Badge**: "LIVE" badge with pulsing red dot for live visitors

#### B. CustomersTable
**Location**: `/home/dmin/Tu-van-TTHC/frontend/src/components/customers/customers-table.tsx`

**Type Badge Colors** (TYPE_COLORS):
```javascript
customer: 'bg-green-100 text-green-700'   // Green badge
lead: 'bg-blue-100 text-blue-700'         // Blue badge
guest: 'bg-gray-100 text-gray-600'        // Gray badge
```

**Features**:
- Search by name, email, phone
- Sortable columns: name, first seen, last seen
- Displays: name, language, timezone, channel, type badge, country, dates
- Hover state: light blue background
- Selected row highlight: blue background

#### C. VisitorsTable
**Location**: `/home/dmin/Tu-van-TTHC/frontend/src/components/customers/visitors-table.tsx`

**Status Badge Colors**:
```javascript
active: 'bg-green-100 text-green-700'     // Active status
idle: 'bg-gray-100 text-gray-500'         // Idle status
```

**Features**:
- Live visitor counter badge (red background)
- Displays: name, chat status, time on site, status, location, channel, current page, device
- Status dots: green (active), gray (idle)
- Device icons: desktop (monitor), mobile (smartphone), tablet

#### D. CustomerProfilePanel
**Location**: `/home/dmin/Tu-van-TTHC/frontend/src/components/customers/customer-profile-panel.tsx`

**Label System** (LABEL_COLOR_MAP - Preset Mappings):
```javascript
'VIP':            { bg: '#FEF3C7', text: '#92400E', border: '#FCD34D' }  // Yellow
'Doanh nghiệp':   { bg: '#DBEAFE', text: '#1E40AF', border: '#93C5FD' }  // Blue
'Hộ gia đình':    { bg: '#D1FAE5', text: '#065F46', border: '#6EE7B7' }  // Green
'Sinh viên':      { bg: '#EDE9FE', text: '#5B21B6', border: '#C4B5FD' }  // Purple
'Người cao tuổi': { bg: '#FCE7F3', text: '#9D174D', border: '#F9A8D4' }  // Pink
'Khẩn cấp':       { bg: '#FEE2E2', text: '#991B1B', border: '#FCA5A5' }  // Red
```

**Fallback Palette** (for custom labels - hash-based):
- 6 predefined color schemes cycling based on label text hash
- Ensures consistent colors for same labels across sessions

**Features**:
- Editable inline fields (name, phone, email, etc.) with visibility toggles
- Add/remove labels dynamically
- Notes with auto-save (800ms debounce)
- Activity timeline
- Expandable field visibility settings panel
- Auto-saves to API with `patchCustomer` calls

---

## 3. Label/Badge Styling Summary

### Customer Type Badges (CustomersTable)
| Type | Class | Colors |
|------|-------|--------|
| customer | bg-green-100 text-green-700 | Light green background, dark green text |
| lead | bg-blue-100 text-blue-700 | Light blue background, dark blue text |
| guest | bg-gray-100 text-gray-600 | Light gray background, medium gray text |

### Label System (CustomerProfilePanel)
- **Predefined colors**: 6 Vietnamese-specific label categories
- **Dynamic colors**: Hash-based fallback palette for custom labels
- **Style Object**: `{ bg: hex, text: hex, border: hex }`
- **Rendering**: `rounded-full px-2 py-0.5` with remove button (×)

### Filter Badge
- **Count badge**: Blue background when filter active, gray when inactive
- **Live badge**: Red "LIVE" with pulsing dot animation

### Status Badge (VisitorsTable)
- **Active**: Green with pulsing dot indicator
- **Idle**: Gray

---

## 4. Data Types & Interfaces

### Frontend Types
**Location**: `/home/dmin/Tu-van-TTHC/frontend/src/data/mock-customers.ts`

```typescript
type CustomerType = 'customer' | 'lead' | 'guest';

interface Customer {
  id: string;
  name: string;
  email: string;
  phone: string;
  language: string;         // 'vi' | 'en'
  timezone: string;
  channel: string;          // 'Website Widget', 'Zalo', etc.
  type: CustomerType;
  country: string;
  city: string;
  firstSeen: string;        // ISO date
  lastSeen: string;         // ISO date
  gender: 'male' | 'female' | 'unknown';
  birthday?: string;        // ISO date
  webSessions: number;
  labels: string[];         // Custom label names
  note: string;
  activities: { time: string; text: string }[];
}

interface Visitor {
  id: string;
  name: string;
  startChat: boolean;
  timeOnSite: string;       // MM:SS format
  status: 'active' | 'idle';
  location: string;
  channel: string;
  currentPage: string;      // URL path
  device: 'desktop' | 'mobile' | 'tablet';
}
```

---

## 5. API Client Integration

**Location**: `/home/dmin/Tu-van-TTHC/frontend/src/api/api-client.ts`

- **Base URL**: `/api`
- **Auth**: JWT token from localStorage attached via interceptor
- **Error Handling**: 401 Unauthorized redirects to login

**Usage in CustomerProfilePanel**:
```javascript
await apiClient.patch(`/visitors/${customer.id}`, { labels: next });
```

---

## 6. Mock Data Structure

**Location**: `/home/dmin/Tu-van-TTHC/frontend/src/data/mock-customers.ts`

**Sample Customer** (Nguyễn Thanh Hải):
- **Type**: customer
- **Labels**: ['VIP', 'Doanh nghiệp']
- **Fields**: All profile fields populated
- **Activities**: 3 historical activities

**Sample Visitor** (Trần Văn Minh):
- **Status**: active
- **Device**: desktop
- **Current Page**: /thu-tuc/dat-dai

---

## File Structure Summary

```
Tu-van-TTHC/
├── frontend/src/
│   ├── pages/
│   │   └── customers-page.tsx           # Main customers page
│   ├── components/customers/
│   │   ├── customers-table.tsx          # Table with type badges
│   │   ├── customers-filter-sidebar.tsx # Filter/count badges
│   │   ├── customer-profile-panel.tsx   # Label system + editable fields
│   │   └── visitors-table.tsx           # Live visitors table
│   ├── data/
│   │   └── mock-customers.ts            # Types & mock data
│   ├── api/
│   │   └── api-client.ts                # Axios client with auth
│   └── types/
│       └── index.ts                     # Global types
├── backend/app/
│   ├── models/
│   │   └── visitor.py                   # Visitor model (type, labels, notes)
│   ├── api/
│   │   └── visitors.py                  # 5 REST endpoints
│   └── database.py                      # DB session management
```

---

## Key Observations

1. **Backend-Frontend Alignment**:
   - Backend visitor fields match frontend Customer interface
   - PATCH endpoint used for bulk updates in profile panel
   - Labels stored as JSONB array in database

2. **Label Color Strategy**:
   - Preset colors for common Vietnamese categories
   - Hash-based fallback ensures deterministic colors
   - Inline styled spans with remove functionality

3. **UI Patterns**:
   - Count badges on filters (active/inactive state)
   - Status badges with indicator dots
   - Type badges on table rows
   - Label badges with close button in profile panel

4. **Real-time Features**:
   - Live visitors with pulsing "LIVE" badge
   - Auto-save notes with debounce
   - Inline editable fields with validation

5. **Localization**:
   - Vietnamese labels throughout
   - Translatable components (TYPE_LABELS, FILTERS)
   - Date formatting with vi-VN locale

---

## Unresolved Questions

1. **Database Migration**: Is the `add_visitor_type_field.py` migration complete? Does it cover all existing records?
2. **Label Permissions**: Can users create unlimited custom labels or is there a whitelist?
3. **Batch Operations**: Is there an endpoint to update multiple visitors' labels at once?
4. **Label Search**: Can labels be searched/filtered in the table view?
5. **Export**: Is there a CSV/export feature for customer lists?

