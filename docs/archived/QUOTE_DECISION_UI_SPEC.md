# Quote Decision UI/UX Specification

**Date**: February 9, 2026
**Feature**: Creator Quote Acceptance/Rejection UI
**Status**: 🔄 Design Ready for Implementation

---

## 🎯 User Flow Overview

```
Creator submits quote
       ↓
Quote status: PENDING (waiting for brand response)
       ↓
Brand reviews on DTTracker
       ↓
    ┌─────────────────┐
    │  Brand Decision │
    └─────────────────┘
           ↓
    ┌─────┴─────┐
    │           │
ACCEPTED    DECLINED
    │           │
    ↓           ↓
Start Work   Revise Quote
```

---

## 📊 Quote Status States

### 1. PENDING (Waiting for Response)

**UI Components**:
```
┌─────────────────────────────────────────────────────┐
│  📋 Campaign Name                            🟡 PENDING │
├─────────────────────────────────────────────────────┤
│  Your Quote: ₦68,000                                │
│  Submitted: Feb 9, 2026 • 2 hours ago              │
│                                                     │
│  ⏳ Waiting for brand response...                   │
│                                                     │
│  ┌─────────────────┐  ┌──────────────────┐        │
│  │ View Details    │  │ Cancel Quote     │        │
│  └─────────────────┘  └──────────────────┘        │
└─────────────────────────────────────────────────────┘
```

**Behavior**:
- Show loading/waiting state
- Display submission time
- Allow viewing campaign details
- Option to cancel quote (if not reviewed yet)
- Send notification: "Your quote is under review"

**Color**: 🟡 Yellow/Amber (neutral, waiting)

---

### 2. ACCEPTED (Quote Approved)

**UI Components**:
```
┌─────────────────────────────────────────────────────┐
│  🎉 Campaign Name                         ✅ ACCEPTED │
├─────────────────────────────────────────────────────┤
│  🎊 Congratulations! Your quote was accepted!       │
│                                                     │
│  💰 Accepted Amount: ₦68,000                        │
│  📅 Deadline: Feb 20, 2026 (11 days left)          │
│  📝 Deliverables: 2 TikTok videos, 1 Instagram Reel │
│                                                     │
│  ┌──────────────────────────────────────────┐     │
│  │  🚀 Start Working                         │     │
│  └──────────────────────────────────────────┘     │
│                                                     │
│  ┌─────────────────┐  ┌──────────────────┐        │
│  │ View Brief      │  │ Contact Brand    │        │
│  └─────────────────┘  └──────────────────┘        │
└─────────────────────────────────────────────────────┘
```

**Behavior**:
- Show celebration animation (confetti/checkmark)
- Prominently display "Start Working" CTA button
- Show campaign deliverables clearly
- Display deadline with countdown
- Enable direct communication with brand
- Send notification:
  - In-app: "🎉 Great news! Your quote of ₦68,000 was accepted!"
  - Push: "Quote Accepted - Start working on [Campaign Name]"
  - Email: Full details with next steps

**Color**: 🟢 Green (success, positive)

**Next Steps Section**:
```
What happens next?
✓ Review the campaign brief
✓ Create your content
✓ Submit for approval by Feb 20
✓ Get paid after approval
```

---

### 3. DECLINED (Quote Rejected)

**UI Components**:
```
┌─────────────────────────────────────────────────────┐
│  📋 Campaign Name                         ❌ DECLINED │
├─────────────────────────────────────────────────────┤
│  Your quote of ₦68,000 was not accepted             │
│  Reviewed: Feb 9, 2026                              │
│                                                     │
│  💬 Brand feedback (if provided):                   │
│  "Budget is lower. Can you do it for ₦50,000?"     │
│                                                     │
│  Don't worry! You can:                              │
│                                                     │
│  ┌──────────────────────────────────────────┐     │
│  │  ✏️  Submit Revised Quote                 │     │
│  └──────────────────────────────────────────┘     │
│                                                     │
│  ┌─────────────────┐  ┌──────────────────┐        │
│  │ View Other Jobs │  │ Pass on This     │        │
│  └─────────────────┘  └──────────────────┘        │
└─────────────────────────────────────────────────────┘
```

**Behavior**:
- Show empathetic message (not harsh rejection)
- Display brand feedback if provided
- Prominently show "Submit Revised Quote" option
- Allow viewing other opportunities
- Option to pass on the campaign
- Send notification:
  - In-app: "Your quote was declined. You can submit a revised quote!"
  - Push: "Quote Update - [Campaign Name] - Tap to revise"
  - Email: Full details with revision option

**Color**: 🔴 Red (declined, but not negative - neutral tone)

**Revision Form**:
When "Submit Revised Quote" is clicked, show:
```
┌─────────────────────────────────────────────────────┐
│  Submit Revised Quote                                │
├─────────────────────────────────────────────────────┤
│  Previous quote: ₦68,000 (declined)                  │
│                                                     │
│  💬 Brand feedback:                                  │
│  "Budget is lower. Can you do it for ₦50,000?"     │
│                                                     │
│  New Quote Amount (NGN)                             │
│  ┌─────────────────────────────────────────┐       │
│  │ 50000                                    │       │
│  └─────────────────────────────────────────┘       │
│                                                     │
│  Message to Brand (optional)                        │
│  ┌─────────────────────────────────────────┐       │
│  │ I can work with the new budget!          │       │
│  │                                          │       │
│  └─────────────────────────────────────────┘       │
│                                                     │
│  ┌──────────────────┐  ┌─────────────┐            │
│  │ Submit Revision  │  │ Cancel      │            │
│  └──────────────────┘  └─────────────┘            │
└─────────────────────────────────────────────────────┘
```

---

## 🎨 Component Breakdown

### Status Badge Component

```tsx
interface StatusBadgeProps {
  status: 'pending' | 'accepted' | 'declined';
  className?: string;
}

const StatusBadge = ({ status }: StatusBadgeProps) => {
  const config = {
    pending: {
      icon: '🟡',
      label: 'PENDING',
      color: 'bg-yellow-100 text-yellow-800',
      borderColor: 'border-yellow-300'
    },
    accepted: {
      icon: '✅',
      label: 'ACCEPTED',
      color: 'bg-green-100 text-green-800',
      borderColor: 'border-green-300'
    },
    declined: {
      icon: '❌',
      label: 'DECLINED',
      color: 'bg-red-100 text-red-800',
      borderColor: 'border-red-300'
    }
  };

  const { icon, label, color, borderColor } = config[status];

  return (
    <div className={`inline-flex items-center gap-1 px-3 py-1 rounded-full
                     border-2 font-semibold text-sm ${color} ${borderColor}`}>
      <span>{icon}</span>
      <span>{label}</span>
    </div>
  );
};
```

### Quote Card Component

```tsx
interface QuoteCardProps {
  campaign: {
    id: string;
    name: string;
    brief: string;
    deliverables: string[];
    deadline: string;
  };
  quote: {
    amount: number;
    status: 'pending' | 'accepted' | 'declined';
    submittedAt: string;
    reviewedAt?: string;
    brandFeedback?: string;
  };
  onStartWork?: () => void;
  onReviseQuote?: () => void;
  onViewDetails?: () => void;
}

const QuoteCard = ({ campaign, quote, onStartWork, onReviseQuote, onViewDetails }: QuoteCardProps) => {
  // Render based on quote.status
  // Shows different UI for each state
};
```

### Action Button Component

```tsx
interface ActionButtonProps {
  variant: 'primary' | 'secondary' | 'outline';
  icon?: React.ReactNode;
  children: React.ReactNode;
  onClick: () => void;
}

const ActionButton = ({ variant, icon, children, onClick }: ActionButtonProps) => {
  const styles = {
    primary: 'bg-blue-600 hover:bg-blue-700 text-white',
    secondary: 'bg-gray-200 hover:bg-gray-300 text-gray-800',
    outline: 'border-2 border-gray-300 hover:bg-gray-50 text-gray-700'
  };

  return (
    <button
      onClick={onClick}
      className={`flex items-center justify-center gap-2 px-6 py-3
                  rounded-lg font-medium transition-all ${styles[variant]}`}
    >
      {icon}
      {children}
    </button>
  );
};
```

---

## 🔔 Notification System

### In-App Notifications

**Toast Notification (Immediate)**:
```tsx
// When webhook received
toast.success('Quote Accepted!', {
  description: 'Your quote of ₦68,000 was accepted by [Brand Name]',
  action: {
    label: 'View',
    onClick: () => router.push(`/campaigns/${campaignId}`)
  },
  duration: 10000 // 10 seconds
});
```

**Notification Center Entry**:
```
┌─────────────────────────────────────────────────────┐
│  🎉 Quote Accepted                                   │
│  Campaign: Brand X Product Launch                   │
│  Amount: ₦68,000                                     │
│  2 minutes ago                          [View] [✕]  │
└─────────────────────────────────────────────────────┘
```

### Push Notifications

**Accepted**:
```json
{
  "title": "🎉 Quote Accepted!",
  "body": "Your quote of ₦68,000 for [Campaign Name] was accepted. Start working now!",
  "data": {
    "type": "quote_accepted",
    "campaignId": "campaign-uuid",
    "action": "open_campaign"
  }
}
```

**Declined**:
```json
{
  "title": "Quote Update",
  "body": "Your quote for [Campaign Name] was declined. Submit a revised quote?",
  "data": {
    "type": "quote_declined",
    "campaignId": "campaign-uuid",
    "action": "revise_quote"
  }
}
```

### Email Notifications

**Accepted Email Template**:
```html
Subject: 🎉 Great News! Your Quote Was Accepted

Hi [Creator Name],

Congratulations! Your quote has been accepted.

Campaign: [Campaign Name]
Accepted Amount: ₦68,000
Deadline: Feb 20, 2026

What's Next?
1. Review the campaign brief
2. Create your content
3. Submit for approval by the deadline
4. Get paid after approval

[Start Working Button]

Questions? Reply to this email or contact the brand directly.

Best,
Dobbletap Team
```

**Declined Email Template**:
```html
Subject: Quote Update - [Campaign Name]

Hi [Creator Name],

Your quote for [Campaign Name] was not accepted this time.

Your Quote: ₦68,000
Brand Feedback: "Budget is lower. Can you do it for ₦50,000?"

Don't worry! You can:
• Submit a revised quote
• View other opportunities

[Submit Revised Quote Button]

We're here to help you succeed!

Best,
Dobbletap Team
```

---

## 📱 Dashboard Integration

### Creator Dashboard - Campaigns Tab

```
┌─────────────────────────────────────────────────────┐
│  My Campaigns                                        │
├─────────────────────────────────────────────────────┤
│  Filters: [All] [Pending] [Accepted] [Declined]     │
│                                                     │
│  ┌───────────────────────────────┐                 │
│  │ 🎉 Brand X Launch     ✅ ACCEPTED │             │
│  │ ₦68,000 • Starts Feb 10         │             │
│  │ [Start Working →]               │             │
│  └───────────────────────────────┘                 │
│                                                     │
│  ┌───────────────────────────────┐                 │
│  │ 📋 Product Review    🟡 PENDING  │             │
│  │ ₦50,000 • Submitted 2h ago      │             │
│  │ [View Details]                  │             │
│  └───────────────────────────────┘                 │
│                                                     │
│  ┌───────────────────────────────┐                 │
│  │ 📋 Fashion Collab    ❌ DECLINED │             │
│  │ ₦100,000 • "Budget too high"    │             │
│  │ [Revise Quote]                  │             │
│  └───────────────────────────────┘                 │
└─────────────────────────────────────────────────────┘
```

### Stats Widget

```
┌─────────────────────────────────────────┐
│  Quote Performance                       │
├─────────────────────────────────────────┤
│  Total Quotes: 15                        │
│  Accepted: 8 (53%) 🟢                   │
│  Pending: 4 (27%) 🟡                    │
│  Declined: 3 (20%) 🔴                   │
│                                         │
│  Avg Response Time: 6 hours             │
│  Success Rate: 53%                      │
└─────────────────────────────────────────┘
```

---

## 🎬 Animation & Transitions

### Accepted Quote Animation

```tsx
// Celebration animation when quote is accepted
const AcceptedAnimation = () => {
  return (
    <>
      {/* Confetti animation */}
      <Confetti
        numberOfPieces={200}
        recycle={false}
        colors={['#00C853', '#FFD600', '#2979FF']}
      />

      {/* Success checkmark animation */}
      <motion.div
        initial={{ scale: 0, rotate: -180 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={{ type: 'spring', stiffness: 200 }}
      >
        <CheckCircleIcon className="w-24 h-24 text-green-500" />
      </motion.div>

      {/* Text fade in */}
      <motion.p
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3 }}
        className="text-2xl font-bold"
      >
        Congratulations! 🎉
      </motion.p>
    </>
  );
};
```

### Status Badge Transition

```tsx
// Smooth color transition when status changes
<motion.div
  animate={{
    backgroundColor: statusColors[status],
    scale: [1, 1.1, 1]  // Pulse effect
  }}
  transition={{ duration: 0.5 }}
>
  <StatusBadge status={status} />
</motion.div>
```

---

## 🔄 Real-Time Updates

### WebSocket/Polling Strategy

```tsx
// Real-time status updates
useEffect(() => {
  const channel = supabase
    .channel('quote-updates')
    .on(
      'postgres_changes',
      {
        event: 'UPDATE',
        schema: 'public',
        table: 'creator_request_items',
        filter: `creator_id=eq.${creatorId}`
      },
      (payload) => {
        const newStatus = payload.new.status;

        // Show notification
        if (newStatus === 'accepted') {
          showAcceptedNotification(payload.new);
          playSuccessSound();
        } else if (newStatus === 'declined') {
          showDeclinedNotification(payload.new);
        }

        // Update UI
        refreshQuotes();
      }
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}, [creatorId]);
```

---

## 📊 Implementation Checklist

### Backend (Already Done ✅)
- [x] Webhook endpoint created
- [x] Database updates working
- [x] Status validation
- [x] Authentication

### Frontend Components (To Do)
- [ ] StatusBadge component
- [ ] QuoteCard component
- [ ] ActionButton component
- [ ] RevisionForm component
- [ ] NotificationToast component

### Notifications (To Do)
- [ ] In-app toast notifications
- [ ] Notification center integration
- [ ] Push notification setup
- [ ] Email templates
- [ ] Real-time updates (WebSocket/Supabase Realtime)

### UI Pages (To Do)
- [ ] Update campaign details page
- [ ] Add quote revision modal
- [ ] Update dashboard with filters
- [ ] Add stats widget
- [ ] Implement animations

### Testing (To Do)
- [ ] Test accepted flow UI
- [ ] Test declined flow UI
- [ ] Test real-time updates
- [ ] Test notifications
- [ ] Test on mobile devices

---

## 🎯 User Experience Goals

1. **Clarity**: Creator immediately understands the quote status
2. **Action**: Clear next steps for each status
3. **Feedback**: Empathetic messaging for declined quotes
4. **Celebration**: Positive reinforcement for accepted quotes
5. **Efficiency**: Quick access to relevant actions

---

## 🚀 Implementation Priority

### Phase 1 (MVP - This Week)
1. StatusBadge component
2. Basic quote cards with status display
3. In-app toast notifications
4. "Start Working" button for accepted quotes
5. "Revise Quote" button for declined quotes

### Phase 2 (Next Week)
1. Full notification center
2. Email notifications
3. Push notifications
4. Animations and celebrations
5. Stats dashboard

### Phase 3 (Future)
1. Advanced filtering
2. Quote history
3. Performance analytics
4. Brand communication integration

---

**Status**: 🎨 Ready for Frontend Implementation
**Estimated Time**: 2-3 days for Phase 1
**Priority**: High - Completes bidirectional sync

