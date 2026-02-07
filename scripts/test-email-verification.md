# Email Verification Testing Guide

## Prerequisites

- Supabase email templates configured (or using default)
- SMTP settings configured in Supabase (if custom SMTP)
- Edge function deployed (for resend functionality if implemented)

## Test 1: Sign Up and Receive Verification Email

1. Navigate to signup page
2. Enter email address
3. Complete signup process
4. **Expected**:
   - Account created successfully
   - Verification email sent to inbox
   - Email arrives within 1-2 minutes
5. **Check**:
   - Check spam folder if not in inbox
   - Verify sender is Supabase (or your configured sender)
   - Email contains verification link

## Test 2: Verify Email via Link

1. Open verification email
2. Click verification link
3. **Expected**:
   - Redirected to app or verification page
   - Success message displayed
   - Email status updated to "verified"
4. **Verify**:
   - Check `auth.users.email_confirmed_at` is set
   - Profile shows "Email verified" status
   - Can access app features requiring verification

## Test 3: Resend Verification Email

1. Log in with unverified account
2. Navigate to Profile → Account Settings
3. Locate email verification status
4. Click "Resend verification email" button
5. **Expected**:
   - Button shows "Sending..." state
   - Success message appears
   - New verification email sent
6. **Verify**:
   - New email arrives in inbox
   - Can verify with new link

## Test 4: Verification Link Expiry

1. Wait for verification link to expire (typically 24-48 hours)
2. Click expired link
3. **Expected**:
   - Error message: "Link expired" or "Invalid link"
   - Option to resend verification email
4. **Verify**: Can resend and use new link

## Test 5: Already Verified Email

1. Log in with verified account
2. Navigate to Profile
3. **Expected**:
   - Shows "Email verified" status
   - "Resend verification email" button hidden or disabled
4. **Verify**: Status is correct

## Test 6: Change Email Address

1. Log in to account
2. Navigate to Profile → Account Settings
3. Change email address
4. **Expected**:
   - New email verification sent
   - Old email verification status cleared
   - Must verify new email
5. **Verify**:
   - New email receives verification
   - Old email no longer works for login

## Test 7: Email Verification Status Display

1. Log in to account
2. Navigate to Profile
3. **Expected**:
   - Email verification status clearly displayed
   - Visual indicator (checkmark, badge, etc.)
   - Helpful message if unverified
4. **Check**: Status matches actual verification state

## Test 8: Access Control

1. Log in with unverified account
2. Try to access features requiring verification
3. **Expected**:
   - Redirected to verification page OR
   - Warning message displayed OR
   - Feature disabled with message
4. **Verify**: Cannot access restricted features until verified

## Test 9: Multiple Resend Attempts

1. Log in with unverified account
2. Click "Resend verification email" multiple times
3. **Expected**:
   - Each click sends new email
   - Rate limiting prevents spam (if implemented)
   - Success message for each attempt
4. **Verify**: All emails arrive (check spam if needed)

## Test 10: Email Template

1. Receive verification email
2. **Check**:
   - Email is well-formatted
   - Contains clear call-to-action button/link
   - Includes app branding (if configured)
   - Link is clickable and works
3. **Verify**: Email looks professional

## Troubleshooting

### Email Not Received

- Check spam/junk folder
- Verify email address is correct
- Check Supabase email logs (Dashboard → Authentication → Email Templates)
- Verify SMTP settings if using custom SMTP
- Check email provider isn't blocking Supabase emails

### Verification Link Not Working

- Verify link is complete (not truncated)
- Check link hasn't expired
- Verify link format matches Supabase pattern
- Check if link requires HTTPS

### Resend Button Not Working

- Check browser console for errors
- Verify edge function is deployed (if resend uses edge function)
- Check Supabase Auth API is accessible
- Verify user is authenticated

### Status Not Updating

- Check `auth.users.email_confirmed_at` field
- Verify profile component reads correct field
- Check for caching issues (hard refresh)
- Verify database triggers/RLS policies

## Success Criteria

- ✅ Verification email sent on signup
- ✅ Email arrives within 1-2 minutes
- ✅ Verification link works correctly
- ✅ Email status updates after verification
- ✅ Resend verification email works
- ✅ Status displays correctly in UI
- ✅ Expired links handled gracefully
- ✅ Already verified accounts show correct status

## Supabase Email Configuration

If emails aren't working, check Supabase Dashboard:

1. **Authentication** → **Email Templates**

   - Verify "Confirm signup" template exists
   - Check template content
   - Test template rendering

2. **Project Settings** → **Auth** → **SMTP Settings**

   - Configure custom SMTP if needed
   - Or use Supabase default (may have rate limits)

3. **Project Settings** → **Auth** → **Email**
   - Enable email confirmations
   - Set confirmation URL (redirect after verification)

## Code References

- Email verification status: `src/components/ProfileAccountSections.tsx`
- Resend functionality: Check if implemented in `src/App.tsx` or edge function
- Supabase Auth: Uses `supabase.auth.resend()` for resending
