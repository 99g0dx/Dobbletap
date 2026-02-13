# Frontend Components Guide

Complete guide to the newly implemented frontend components for the Quote Decision UI system.

---

## 📦 Components Overview

### Base UI Components

All base components are located in [`src/components/ui/`](src/components/ui/)

#### 1. Button Component
**File**: [`src/components/ui/button.tsx`](src/components/ui/button.tsx)

```tsx
import { Button } from '@/components/ui/button';

// Variants
<Button variant="primary">Primary</Button>
<Button variant="secondary">Secondary</Button>
<Button variant="outline">Outline</Button>
<Button variant="ghost">Ghost</Button>
<Button variant="danger">Danger</Button>

// Sizes
<Button size="sm">Small</Button>
<Button size="md">Medium</Button>
<Button size="lg">Large</Button>

// Loading state
<Button isLoading>Processing...</Button>

// With icon
<Button icon={<Icon />}>Click Me</Button>
```

#### 2. Card Component
**File**: [`src/components/ui/card.tsx`](src/components/ui/card.tsx)

```tsx
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/card';

<Card variant="default" hover={true}>
  <CardHeader>
    <CardTitle>Title</CardTitle>
    <CardDescription>Description</CardDescription>
  </CardHeader>
  <CardContent>
    Content goes here
  </CardContent>
  <CardFooter>
    <Button>Action</Button>
  </CardFooter>
</Card>

// Variants: default, success, warning, danger
```

#### 3. Modal Component
**File**: [`src/components/ui/modal.tsx`](src/components/ui/modal.tsx)

```tsx
import { Modal, ModalFooter } from '@/components/ui/modal';

<Modal
  isOpen={isOpen}
  onClose={() => setIsOpen(false)}
  title="Modal Title"
  description="Optional description"
  size="md" // sm, md, lg, xl
  showCloseButton={true}
>
  <div>Modal content</div>
  
  <ModalFooter>
    <Button variant="ghost" onClick={onClose}>Cancel</Button>
    <Button variant="primary" onClick={onSave}>Save</Button>
  </ModalFooter>
</Modal>
```

**Features**:
- Portal-based rendering
- ESC key to close
- Click outside to close
- Body scroll lock
- Responsive sizes

#### 4. Spinner & Loading Components
**File**: [`src/components/ui/spinner.tsx`](src/components/ui/spinner.tsx)

```tsx
import { Spinner, LoadingScreen } from '@/components/ui/spinner';

// Simple spinner
<Spinner size="sm" />
<Spinner size="md" />
<Spinner size="lg" />

// Full loading screen
<LoadingScreen message="Loading your data..." />
```

#### 5. Empty State Component
**File**: [`src/components/ui/empty-state.tsx`](src/components/ui/empty-state.tsx)

```tsx
import { EmptyState } from '@/components/ui/empty-state';

<EmptyState
  icon="📭"
  title="No campaigns found"
  description="You haven't submitted any quotes yet."
  action={{
    label: 'Browse Campaigns',
    onClick: () => navigate('/campaigns')
  }}
/>
```

#### 6. Notification Banner
**File**: [`src/components/ui/notification-banner.tsx`](src/components/ui/notification-banner.tsx)

```tsx
import { NotificationBanner } from '@/components/ui/notification-banner';

<NotificationBanner
  variant="success" // info, success, warning, danger
  title="Success!"
  message="Your quote was submitted successfully."
  action={{
    label: 'View',
    onClick: () => navigate('/quote')
  }}
  onDismiss={() => setShowBanner(false)}
/>
```

---

### Quote-Specific Components

All quote components are located in [`src/app/components/`](src/app/components/)

#### 7. StatusBadge Component
**File**: [`src/app/components/status-badge.tsx`](src/app/components/status-badge.tsx)

```tsx
import { StatusBadge } from '@/app/components/status-badge';

<StatusBadge status="pending" />
<StatusBadge status="accepted" />
<StatusBadge status="declined" />
```

**Visual**:
- 🟡 PENDING (Yellow)
- ✅ ACCEPTED (Green)
- ❌ DECLINED (Red)

#### 8. StatsCard Component
**File**: [`src/app/components/stats-card.tsx`](src/app/components/stats-card.tsx)

```tsx
import { StatsCard } from '@/app/components/stats-card';

<StatsCard
  label="Total Quotes"
  value={25}
  variant="default" // default, success, warning, danger
  icon="📊"
/>
```

#### 9. QuoteCard Component
**File**: [`src/app/components/quote-card.tsx`](src/app/components/quote-card.tsx)

```tsx
import { QuoteCard } from '@/app/components/quote-card';

<QuoteCard
  quote={quoteData}
  onViewDetails={() => navigate(`/campaigns/${quote.id}`)}
  onStartWorking={() => navigate(`/campaigns/${quote.id}/work`)}
  onReviseQuote={() => navigate(`/campaigns/${quote.id}/revise`)}
/>
```

**Features**:
- Status-specific styling
- Status badges
- Status-specific messages
- Context-aware action buttons
- Responsive design

#### 10. QuoteDetailsModal Component
**File**: [`src/app/components/quote-details-modal.tsx`](src/app/components/quote-details-modal.tsx)

```tsx
import { QuoteDetailsModal } from '@/app/components/quote-details-modal';

<QuoteDetailsModal
  isOpen={isOpen}
  onClose={() => setIsOpen(false)}
  quote={quoteData}
  onStartWorking={() => handleStartWorking()}
  onReviseQuote={() => handleRevise()}
/>
```

**Displays**:
- Quote status with badge
- Status-specific messages
- Quote amount
- Campaign brief
- Deliverables list
- Deadline
- Brand response (if any)

#### 11. CreatorDashboard Component
**File**: [`src/app/components/creator-dashboard.tsx`](src/app/components/creator-dashboard.tsx)

```tsx
import { CreatorDashboard } from '@/app/components/creator-dashboard';

<CreatorDashboard />
```

**Features**:
- Stats cards (Total, Accepted, Pending, Declined)
- Status filters (All, Pending, Accepted, Declined)
- Quote cards with real-time updates
- Empty states
- Loading states
- Responsive grid layout

---

## 🎣 Hooks

### useQuoteStatus Hook
**File**: [`src/hooks/use-quote-status.ts`](src/hooks/use-quote-status.ts)

```tsx
import { useQuoteStatus } from '@/hooks/use-quote-status';

function MyComponent() {
  const { data: session } = useSession();
  
  useQuoteStatus({
    creatorId: session?.user?.id || '',
    onStatusChange: (update) => {
      console.log('Quote status changed:', update);
      // Refresh data, update UI, etc.
    }
  });
  
  return <div>...</div>;
}
```

**Features**:
- Real-time status updates via Supabase Realtime
- Automatic toast notifications
- Callback for custom handling
- Auto-cleanup on unmount

---

## 📄 Complete Pages

### Creator Dashboard Page
**File**: [`src/app/creator/dashboard/page.tsx`](src/app/creator/dashboard/page.tsx)

Drop-in page component for the creator dashboard.

```tsx
// app/creator/dashboard/page.tsx
import CreatorDashboardPage from './page';

export default CreatorDashboardPage;
```

**Route**: `/creator/dashboard`

---

## 🎨 Color Scheme

All components follow the existing design system:

```css
/* Backgrounds */
--bg-primary: #0D0D0D
--bg-card: rgba(255, 255, 255, 0.02)
--bg-hover: rgba(255, 255, 255, 0.05)

/* Borders */
--border-default: rgba(255, 255, 255, 0.05)
--border-hover: rgba(255, 255, 255, 0.1)

/* Text */
--text-primary: white
--text-secondary: #94a3b8 (slate-400)
--text-muted: #64748b (slate-500)

/* Accent */
--accent-primary: #9333ea (purple-600)
--accent-hover: #7e22ce (purple-700)

/* Status Colors */
--success: rgb(34, 197, 94) (green-600)
--warning: rgb(234, 179, 8) (yellow-600)
--danger: rgb(220, 38, 38) (red-600)
```

---

## 🚀 Quick Start Integration

### Step 1: Add Dashboard to Your App

```tsx
// app/creator/dashboard/page.tsx
import { CreatorDashboard } from '@/app/components/creator-dashboard';

export default function DashboardPage() {
  return (
    <div className="min-h-screen bg-[#0D0D0D]">
      <div className="container mx-auto px-4 py-8">
        <h1 className="text-4xl font-bold text-white mb-8">My Campaigns</h1>
        <CreatorDashboard />
      </div>
    </div>
  );
}
```

### Step 2: Enable Real-Time Updates

Real-time updates are automatically enabled in the `CreatorDashboard` component via the `useQuoteStatus` hook.

**Requirements**:
1. Supabase Realtime enabled for `creator_request_items` table
2. Toast notifications configured (Sonner)

```sql
-- Enable Realtime
ALTER PUBLICATION supabase_realtime ADD TABLE creator_request_items;
```

### Step 3: Add Toast Provider

```tsx
// app/layout.tsx
import { Toaster } from 'sonner';

export default function RootLayout({ children }) {
  return (
    <html>
      <body>
        {children}
        <Toaster position="top-right" />
      </body>
    </html>
  );
}
```

---

## 📊 Component Architecture

```
src/
├── components/
│   └── ui/                          # Base UI components
│       ├── button.tsx
│       ├── card.tsx
│       ├── modal.tsx
│       ├── spinner.tsx
│       ├── empty-state.tsx
│       ├── notification-banner.tsx
│       └── index.ts                 # Barrel export
│
├── app/
│   ├── components/                  # App-specific components
│   │   ├── status-badge.tsx
│   │   ├── stats-card.tsx
│   │   ├── quote-card.tsx
│   │   ├── quote-details-modal.tsx
│   │   └── creator-dashboard.tsx
│   │
│   └── creator/
│       └── dashboard/
│           └── page.tsx             # Dashboard page
│
└── hooks/
    └── use-quote-status.ts          # Real-time status hook
```

---

## 🧪 Testing

### Test Real-Time Updates

1. Open dashboard: `http://localhost:3000/creator/dashboard`
2. Submit a quote (if needed)
3. Run webhook test:
   ```bash
   bash /tmp/test-webhook-endpoint.sh
   ```
4. Watch for:
   - Toast notification appears
   - Status badge updates
   - Card styling changes
   - Stats update

### Test Each Status State

**Pending**:
- Submit a new quote
- Verify yellow badge
- Check "View Details" button

**Accepted**:
- Run webhook with `"decision": "accepted"`
- Verify green badge
- Check celebration message
- Verify "Start Working" button
- Check toast notification

**Declined**:
- Run webhook with `"decision": "declined"`
- Verify red badge
- Check revision message
- Verify "Revise Quote" button
- Check toast notification

---

## 🎯 Component Props Reference

### Button Props
```typescript
interface ButtonProps {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  isLoading?: boolean;
  icon?: React.ReactNode;
  disabled?: boolean;
  className?: string;
  onClick?: () => void;
}
```

### Card Props
```typescript
interface CardProps {
  variant?: 'default' | 'success' | 'warning' | 'danger';
  hover?: boolean;
  className?: string;
  children: ReactNode;
}
```

### Modal Props
```typescript
interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  description?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showCloseButton?: boolean;
  children: ReactNode;
}
```

### QuoteCard Props
```typescript
interface QuoteCardProps {
  quote: {
    id: string;
    request_id: string;
    status: 'pending' | 'accepted' | 'declined';
    quoted_amount: number | null;
    responded_at: string;
    creator_requests?: {
      campaign_type: string;
      campaign_brief: string;
      deadline: string;
      deliverables: string[];
    };
  };
  onViewDetails?: () => void;
  onStartWorking?: () => void;
  onReviseQuote?: () => void;
}
```

---

## 💡 Best Practices

### 1. Import from Barrel Files
```tsx
// Good
import { Button, Card, Modal } from '@/components/ui';

// Avoid
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
```

### 2. Use Semantic HTML
All components render semantic HTML elements and include proper ARIA attributes for accessibility.

### 3. Responsive Design
All components are mobile-responsive out of the box. Use Tailwind's responsive prefixes for custom layouts:

```tsx
<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
  <StatsCard ... />
</div>
```

### 4. Loading States
Always show loading states for better UX:

```tsx
{loading ? <LoadingScreen /> : <YourContent />}
```

### 5. Empty States
Show helpful empty states:

```tsx
{items.length === 0 ? <EmptyState ... /> : <ItemsList />}
```

---

## 🐛 Troubleshooting

### Components Not Styling Correctly

**Issue**: Components appear unstyled

**Fix**: Ensure Tailwind CSS is configured properly:

```js
// tailwind.config.js
module.exports = {
  content: [
    './src/**/*.{js,ts,jsx,tsx}',
  ],
  // ...
}
```

### Real-Time Updates Not Working

**Issue**: Status changes don't trigger updates

**Fix**: Check:
1. Supabase Realtime enabled?
   ```sql
   SELECT * FROM pg_publication_tables WHERE pubname = 'supabase_realtime';
   ```
2. Browser console for connection errors
3. Correct creator ID being used?

### Toast Notifications Not Appearing

**Issue**: No toast when status changes

**Fix**: Ensure `<Toaster />` is mounted in your app:
```tsx
// app/layout.tsx
import { Toaster } from 'sonner';

export default function RootLayout({ children }) {
  return (
    <html>
      <body>
        {children}
        <Toaster position="top-right" />
      </body>
    </html>
  );
}
```

---

## ✅ Checklist for Production

- [ ] All components tested in isolation
- [ ] Real-time updates verified end-to-end
- [ ] Toast notifications working
- [ ] Mobile responsive design tested
- [ ] Empty states display correctly
- [ ] Loading states show properly
- [ ] Error boundaries in place
- [ ] Accessibility tested (keyboard navigation, screen readers)
- [ ] Performance optimized (memo, useCallback where needed)
- [ ] TypeScript types are correct

---

## 📝 Summary

**Components Created**:
✅ Button, Card, Modal, Spinner, EmptyState, NotificationBanner
✅ StatusBadge, StatsCard, QuoteCard, QuoteDetailsModal
✅ CreatorDashboard (with real-time updates)
✅ Dashboard page

**Features**:
✅ Real-time status updates
✅ Toast notifications
✅ Responsive design
✅ Accessible components
✅ Loading & empty states
✅ Status-specific UI
✅ Complete type safety

**Ready for**: 🟢 Production Testing

---

**Next Steps**:
1. Test the dashboard at `/creator/dashboard`
2. Submit a quote and test webhook
3. Verify all three status states
4. Test on mobile devices
5. Deploy to production

For issues or questions, refer to [`QUOTE_UI_IMPLEMENTATION.md`](QUOTE_UI_IMPLEMENTATION.md)
