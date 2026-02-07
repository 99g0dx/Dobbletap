# Admin Dashboard Testing Guide

## Prerequisites

- Admin migrations are run (`20260205000000`, `20260205000001`, `20260207000001`)
- `ADMIN_EMAIL` is set in edge function secrets
- User with admin email exists and can log in
- Edge function is deployed

## Test 1: Access Admin Dashboard

1. Log in as admin user (email matching `ADMIN_EMAIL`)
2. Navigate to `/admin` route
3. **Expected**: Admin dashboard loads without errors
4. **Check**: No 401/403 errors in browser console

## Test 2: Platform Statistics

1. On admin dashboard, locate "Platform Statistics" section
2. **Expected**: Stats display:
   - Total Accounts
   - Total Campaigns
   - Total Creators
   - Total Views
   - Average Engagement
   - Total Spent on Campaigns
   - Total Withdrawals
3. **Check**: All stats show numbers (not errors or "Loading...")
4. **Verify**: Stats match actual database counts

**API Endpoint**: `GET /admin/stats`

## Test 3: User Management

### 3.1 List Users

1. Navigate to "User Management" section
2. **Expected**: List of users displays
3. **Check**: Users show:
   - Email
   - Name
   - Account Type
   - Status (active/banned)
   - Created Date
4. **Verify**: Can scroll/paginate through users

**API Endpoint**: `GET /admin/users`

### 3.2 Ban User

1. Find a test user (not your admin account)
2. Click "Ban" button
3. **Expected**:
   - User status changes to "banned"
   - User is logged out (if logged in)
   - Confirmation message appears
4. **Verify**: User cannot log in after ban

**API Endpoint**: `POST /admin/users/:userId/ban`

### 3.3 Unban User

1. Find a banned user
2. Click "Unban" button
3. **Expected**:
   - User status changes to "active"
   - Confirmation message appears
4. **Verify**: User can log in after unban

**API Endpoint**: `POST /admin/users/:userId/unban`

### 3.4 Force Logout

1. Find a user (can be yourself if testing)
2. Click "Force Logout" button
3. **Expected**:
   - Confirmation message appears
   - User is logged out on next app interaction
4. **Verify**: User must log in again

**API Endpoint**: `POST /admin/users/:userId/force-logout`

## Test 4: Send Single Offer

1. Navigate to "Send Campaign" section
2. Select a campaign from dropdown
3. Enter creator email
4. Set rate (NGN amount)
5. Set deadline (optional)
6. Click "Send Offer"
7. **Expected**:
   - Success message appears
   - Offer appears in creator's campaign list
8. **Verify**: Creator receives offer notification (if implemented)

**API Endpoint**: `POST /admin/send-offer`

**Request Body**:

```json
{
  "campaignId": "uuid",
  "creatorEmail": "creator@example.com",
  "rate": 50000,
  "deadline": "2024-12-31T23:59:59Z"
}
```

## Test 5: Search Creators

1. In "Send Campaign" section, click "Search Creators"
2. Enter search query (email, name, or platform handle)
3. **Expected**: List of matching creators displays
4. **Check**: Results show:
   - Email
   - Display Name
   - Platforms (Instagram, TikTok, YouTube)
5. **Verify**: Can select creators from results

**API Endpoint**: `GET /admin/creators/search?q=query&platform=instagram&limit=30`

## Test 6: Send Bulk Offers

1. Navigate to "Send Campaign" section
2. Select a campaign
3. Search and select multiple creators (or import CSV)
4. Set rate and deadline
5. Click "Send Offers"
6. **Expected**:
   - Success message shows number of offers sent
   - All selected creators receive offers
7. **Verify**: Check creator accounts to confirm offers

**API Endpoint**: `POST /admin/send-offer-bulk`

**Request Body**:

```json
{
  "campaignId": "uuid",
  "creators": [
    { "email": "creator1@example.com" },
    { "email": "creator2@example.com" }
  ],
  "rate": 50000,
  "deadline": "2024-12-31T23:59:59Z"
}
```

## Test 7: CSV Import

1. Prepare CSV file with columns:
   - `email` (required)
   - `name` (optional)
2. Click "Import CSV" or "Upload CSV"
3. Select CSV file
4. **Expected**:
   - CSV is parsed
   - Creators are added to list
   - Validation errors shown for invalid rows
5. **Verify**: All valid creators appear in list

## Test 8: Error Handling

### 8.1 Invalid Email

1. Try to send offer with invalid email
2. **Expected**: Error message appears
3. **Verify**: Offer is not sent

### 8.2 Non-existent Campaign

1. Try to send offer with invalid campaign ID
2. **Expected**: Error message appears
3. **Verify**: Offer is not sent

### 8.3 Unauthorized Access

1. Log out
2. Try to access `/admin` directly
3. **Expected**: Redirected to login or shown 401 error
4. **Verify**: Cannot access admin routes without admin account

## Test 9: Performance

1. Load admin dashboard with many users (100+)
2. **Expected**: Dashboard loads within 2-3 seconds
3. **Check**: No timeout errors
4. **Verify**: Pagination works correctly

## Test 10: Mobile Responsiveness

1. Open admin dashboard on mobile device or resize browser
2. **Expected**: Layout adapts to screen size
3. **Check**: All buttons and forms are accessible
4. **Verify**: Tables scroll horizontally if needed

## Troubleshooting

### Stats Not Loading

- Check edge function logs for errors
- Verify admin migrations are run
- Check `ADMIN_EMAIL` matches logged-in user
- Verify database tables exist

### Users Not Loading

- Check `ADMIN_USER_FETCH_LIMIT` in edge function (default: 200)
- Verify RLS policies allow admin to read profiles
- Check edge function logs

### Offers Not Sending

- Verify campaign exists
- Check creator email is valid
- Verify `send_offer_to_email` RPC exists (migration `20260124000010`)
- Check edge function logs for errors

### Search Not Working

- Verify search query is at least 2 characters
- Check edge function logs
- Verify creator profiles exist in database

## Success Criteria

- ✅ Admin dashboard loads without errors
- ✅ All stats display correctly
- ✅ User management functions work (ban/unban/force logout)
- ✅ Can send single and bulk offers
- ✅ Creator search works
- ✅ CSV import works
- ✅ Error handling works correctly
- ✅ Performance is acceptable
- ✅ Mobile responsive
