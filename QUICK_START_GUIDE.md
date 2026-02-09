# Quick Start Guide - Quote Decision UI

Get the complete quote decision UI up and running in 5 minutes.

---

## ✅ Prerequisites

- [x] Supabase project configured
- [x] `creator_request_items` table exists
- [x] Webhook endpoint deployed
- [x] SYNC_API_KEY configured
- [x] Sonner toast library installed

---

## 🚀 5-Minute Setup

### Step 1: Enable Supabase Realtime (30 seconds)

```sql
-- Run in Supabase SQL Editor
ALTER PUBLICATION supabase_realtime ADD TABLE creator_request_items;
```

**Verify**: Check that the table is published
```sql
SELECT * FROM pg_publication_tables WHERE pubname = 'supabase_realtime';
```

### Step 2: Add Toast Provider (1 minute)

Add the Toaster component to your root layout:

```tsx
// src/app/layout.tsx
import { Toaster } from 'sonner';

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        <Toaster position="top-right" richColors />
      </body>
    </html>
  );
}
```

### Step 3: Add Dashboard Route (2 minutes)

The dashboard page is already created at:
```
src/app/creator/dashboard/page.tsx
```

**Access it at**: `http://localhost:3000/creator/dashboard`

That's it! The dashboard is ready to use.

---

## 🧪 Test It

### 1. View the Dashboard

Navigate to: `http://localhost:3000/creator/dashboard`

You should see:
- Stats cards (Total, Accepted, Pending, Declined)
- Filter buttons
- List of your quotes (or empty state)

### 2. Test Real-Time Updates

**Terminal 1**: Keep dashboard open in browser

**Terminal 2**: Run webhook test
```bash
bash /tmp/test-webhook-endpoint.sh
```

**Watch for**:
- 🎉 Toast notification appears
- Status badge updates (🟡 → ✅)
- Card styling changes
- Stats numbers update

### 3. Test Each Status

**Pending** (Yellow):
- Submit a new quote
- Should show "Waiting for brand response..."
- "View Details" button

**Accepted** (Green):
- Run webhook with "accepted"
- Should show "🎉 Congratulations!"
- "Start Working →" button
- Success toast notification

**Declined** (Red):
- Run webhook with "declined"
- Should show revision message
- "Revise Quote" button
- Error toast notification

---

## 📱 Mobile Responsive

All components are mobile-responsive by default. Test on:
- Desktop: Full grid layout
- Tablet: 2-column grid
- Mobile: Single column stack

---

## 🎨 Customize Components

All components accept `className` prop for custom styling:

```tsx
<Button className="custom-class">Click Me</Button>
<Card className="custom-class">Content</Card>
```

### Color Variants

Button variants:
- `primary` - Purple gradient (default)
- `secondary` - Dark with border
- `outline` - Border only
- `ghost` - Transparent
- `danger` - Red accent

Card variants:
- `default` - Dark card (default)
- `success` - Green accent
- `warning` - Yellow accent
- `danger` - Red accent

---

## 🔗 Add Navigation

Link to the dashboard from your app:

```tsx
// In your navigation component
<Link href="/creator/dashboard">
  My Campaigns
</Link>
```

Or with Next.js navigation:

```tsx
import { useRouter } from 'next/navigation';

function NavigationButton() {
  const router = useRouter();
  
  return (
    <button onClick={() => router.push('/creator/dashboard')}>
      View My Campaigns
    </button>
  );
}
```

---

## 🎯 Common Use Cases

### 1. Show Quote Count in Navigation

```tsx
import { useEffect, useState } from 'react';
import { supabase } from '@/utils/supabase/client';

function NavBadge() {
  const [pendingCount, setPendingCount] = useState(0);
  
  useEffect(() => {
    async function loadCount() {
      const { data: session } = await supabase.auth.getSession();
      if (session?.session) {
        const { count } = await supabase
          .from('creator_request_items')
          .select('*', { count: 'exact', head: true })
          .eq('creator_id', session.session.user.id)
          .eq('status', 'pending');
        
        setPendingCount(count || 0);
      }
    }
    loadCount();
  }, []);
  
  return (
    <div>
      My Campaigns
      {pendingCount > 0 && (
        <span className="ml-2 bg-yellow-500 text-black px-2 py-1 rounded-full text-xs">
          {pendingCount}
        </span>
      )}
    </div>
  );
}
```

### 2. Show Latest Status in Notification

```tsx
import { useQuoteStatus } from '@/hooks/use-quote-status';
import { useSession } from '@supabase/auth-helpers-react';

function QuoteNotifications() {
  const { data: session } = useSession();
  
  useQuoteStatus({
    creatorId: session?.user?.id || '',
    onStatusChange: (update) => {
      // Custom handling - send to analytics, etc.
      console.log('Status changed:', update);
    }
  });
  
  return null; // Hook only, no UI
}
```

### 3. Embed Stats in Another Page

```tsx
import { StatsCard } from '@/app/components/stats-card';

function MyPage() {
  const [stats, setStats] = useState({ total: 0, accepted: 0, pending: 0, declined: 0 });
  
  // Load stats...
  
  return (
    <div className="grid grid-cols-4 gap-4">
      <StatsCard label="Total" value={stats.total} />
      <StatsCard label="Accepted" value={stats.accepted} variant="success" />
      <StatsCard label="Pending" value={stats.pending} variant="warning" />
      <StatsCard label="Declined" value={stats.declined} variant="danger" />
    </div>
  );
}
```

### 4. Use QuoteCard Anywhere

```tsx
import { QuoteCard } from '@/app/components/quote-card';

function RecentQuotes() {
  const [quotes, setQuotes] = useState([]);
  
  // Load quotes...
  
  return (
    <div className="space-y-4">
      {quotes.slice(0, 3).map(quote => (
        <QuoteCard
          key={quote.id}
          quote={quote}
          onViewDetails={() => router.push(`/campaigns/${quote.id}`)}
        />
      ))}
    </div>
  );
}
```

---

## 🐛 Troubleshooting

### Issue: Components not styled

**Solution**: Ensure Tailwind is configured:

```js
// tailwind.config.js
module.exports = {
  content: [
    './src/**/*.{js,ts,jsx,tsx}',
  ],
  // ...
}
```

Run: `npm run dev` to restart dev server

### Issue: Toast not showing

**Solution**: Check `<Toaster />` is in layout:

```tsx
// src/app/layout.tsx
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

### Issue: Real-time not working

**Solution**: 
1. Check Realtime is enabled (see Step 1)
2. Check browser console for errors
3. Verify creator ID is correct
4. Test with curl: `bash /tmp/test-webhook-endpoint.sh`

### Issue: TypeScript errors

**Solution**: Install types:

```bash
npm install --save-dev @types/react @types/react-dom
```

### Issue: 404 on dashboard route

**Solution**: Ensure file exists at:
```
src/app/creator/dashboard/page.tsx
```

Check Next.js app directory structure.

---

## 📚 Documentation

**Complete Guides**:
- [`FRONTEND_COMPONENTS_GUIDE.md`](FRONTEND_COMPONENTS_GUIDE.md) - Full component reference
- [`QUOTE_UI_IMPLEMENTATION.md`](QUOTE_UI_IMPLEMENTATION.md) - Implementation overview
- [`INTEGRATION_COMPLETE_SUMMARY.md`](INTEGRATION_COMPLETE_SUMMARY.md) - Backend integration

**API Reference**:
- All components have TypeScript types
- Hover over components in VS Code for inline docs
- Check `src/components/ui/` for component source

---

## ✅ Success Checklist

Before going live:

- [ ] Dashboard loads at `/creator/dashboard`
- [ ] Stats cards show correct numbers
- [ ] Filters work (All, Pending, Accepted, Declined)
- [ ] Quote cards display properly
- [ ] Status badges show correct colors
- [ ] Real-time updates work
- [ ] Toast notifications appear
- [ ] Mobile responsive on all devices
- [ ] Empty states show when no data
- [ ] Loading states show during fetch
- [ ] Actions buttons work (View, Start, Revise)
- [ ] Modal opens with details
- [ ] Tested on production data
- [ ] Error boundaries in place

---

## 🚀 Deploy to Production

### Build

```bash
npm run build
```

### Test Build Locally

```bash
npm run start
```

### Deploy

Deploy to your hosting platform (Vercel, Netlify, etc.)

**Environment Variables** (ensure these are set):
```
VITE_SUPABASE_URL=your_supabase_url
VITE_SUPABASE_ANON_KEY=your_anon_key
```

---

## 🎉 You're Done!

Your quote decision UI is now live with:
- ✅ Real-time updates
- ✅ Toast notifications
- ✅ Beautiful, responsive UI
- ✅ Complete component library
- ✅ Production-ready code

Navigate to `/creator/dashboard` and enjoy! 🎊
