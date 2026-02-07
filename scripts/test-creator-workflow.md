# Creator Workflow Testing Guide

Test the complete creator journey from signup to payment.

## Prerequisites

- Database migrations are run
- Edge function is deployed
- Storage bucket `proofs` exists
- Paystack webhook configured (for withdrawals)
- Apify token set (for post scraping)

## Test 1: Sign Up

1. Navigate to signup page
2. Fill in:
   - Display name
   - Email
   - Password
3. Complete signup flow (account → social → payout)
4. **Expected**:
   - Account created successfully
   - Redirected to app
   - Profile created in database
   - Creator record created
   - Wallet created
5. **Verify**: Can log in with new credentials

## Test 2: Email Verification

1. After signup, check email inbox
2. Click verification link in email
3. **Expected**: Email verified successfully
4. **Check**: Profile shows "Email verified" status
5. **Test**: Click "Resend verification email" button
6. **Expected**: New verification email sent

## Test 3: Receive Offer

### Option A: Via Admin Dashboard

1. Admin sends offer to creator email
2. Creator logs in
3. **Expected**: Offer appears in "My Work" / "Campaigns" section
4. **Check**: Offer shows:
   - Campaign title
   - Brand name
   - Platform
   - Rate/compensation
   - Deadline (if set)
   - Status: "Offered"

### Option B: Via DTTracker Webhook

1. DTTracker sends `offer_sent` webhook
2. Creator logs in
3. **Expected**: Offer appears in campaigns list

## Test 4: Accept Offer

1. Open campaign detail from offers list
2. Review campaign details
3. Click "Accept" button
4. **Expected**:
   - Status changes to "Accepted"
   - Campaign moves to "Active" section
   - Next step (Upload) is available
5. **Verify**: Status updated in database

## Test 5: Decline Offer

1. Open campaign detail
2. Click "Decline" button
3. **Expected**:
   - Status changes to "Declined" or "Cancelled"
   - Campaign removed from active list
4. **Verify**: Status updated in database

## Test 6: Upload Content

1. Open accepted campaign
2. Navigate to "Upload" step
3. Upload video/content file
4. Add optional note
5. Click "Submit"
6. **Expected**:
   - File uploads successfully
   - Status changes to "Submitted" or "In Review"
   - Asset record created
7. **Verify**: File appears in storage bucket `proofs`

## Test 7: Review Process

### 7.1 Request Revision

1. Admin/brand reviews submission
2. Requests revision with feedback
3. **Expected**:
   - Status changes to "Needs Revision"
   - Feedback message appears
   - Creator can see feedback
4. **Verify**: Creator can upload new version

### 7.2 Approve Content

1. Admin/brand approves submission
2. **Expected**:
   - Status changes to "Approved" or "Ready to Post"
   - Next step (Post) is available
3. **Verify**: Status updated correctly

## Test 8: Post URL Submission

1. Open approved campaign
2. Navigate to "Post" step
3. Enter post URL (TikTok/Instagram/YouTube)
4. Click "Submit Post URL"
5. **Expected**:
   - URL submitted successfully
   - Status changes to "Posted Submitted"
   - Scraping process starts
6. **Verify**: Post URL stored in database

## Test 9: Post Scraping

1. Wait for scraping to complete (check status)
2. **Expected**:
   - Scraping status updates: `queued` → `processing` → `completed`
   - Metrics retrieved (views, likes, comments, shares)
   - Status changes to "Posted Verified"
3. **Check**: Metrics display in campaign detail
4. **Verify**: Metrics stored in database

### 9.1 Manual Proof (If Scraping Fails)

1. If scraping fails, status shows "Needs Manual Proof"
2. Click "Upload Manual Proof"
3. Upload screenshot or proof file
4. **Expected**:
   - Proof uploaded successfully
   - Status updated
   - Can proceed to payment

## Test 10: Payment Completion

1. After post is verified, payment should unlock
2. **Expected**:
   - Status changes to "Paid"
   - Wallet balance increases
   - Campaign earning ledger entry created
3. **Verify**:
   - Check wallet balance updated
   - Check wallet ledger shows new entry
   - Check campaign status is "Paid"

### 10.1 Referral Commission (If Applicable)

1. If creator was referred, check referrer's wallet
2. **Expected**: Referrer receives 2% commission
3. **Verify**: Referral commission ledger entry created

## Test 11: Withdrawal

1. Navigate to Wallet section
2. Click "Withdraw"
3. Select bank account (or add one)
4. Enter withdrawal amount
5. Submit withdrawal request
6. **Expected**:
   - Withdrawal request created
   - Status: "Pending"
   - Paystack transfer initiated
7. **Wait for webhook**: Paystack sends webhook when transfer completes
8. **Expected**:
   - Status changes to "Completed"
   - Wallet balance decreases
   - Withdrawal ledger entry updated

### 11.1 Test Withdrawal (No Paystack)

1. Enable "Test withdrawal" option (if available in dev)
2. Submit withdrawal
3. **Expected**: Immediately marked as completed (no real transfer)

## Test 12: Campaign Types

### 12.1 Request Campaign

- Standard workflow (as above)
- Fixed rate per creator

### 12.2 Contest Campaign

1. Submit contest entry (post URL)
2. Wait for review
3. **Expected**: Entry status (pending_review/selected/rejected)
4. **Check**: Rank assigned if selected
5. **Verify**: Payout after contest ends

### 12.3 SM Panel Campaign

1. Participate in microtasks
2. **Expected**: Get paid per task completed
3. **Verify**: Compensation from package tier

## Test 13: Error Scenarios

### 13.1 Upload Failure

1. Try uploading very large file
2. **Expected**: Error message, upload fails
3. **Verify**: Can retry with smaller file

### 13.2 Invalid Post URL

1. Submit invalid post URL
2. **Expected**: Error message
3. **Verify**: Can submit correct URL

### 13.3 Scraping Failure

1. Submit post URL that can't be scraped
2. **Expected**: Status shows "Needs Manual Proof"
3. **Verify**: Can upload manual proof

### 13.4 Insufficient Balance (Withdrawal)

1. Try to withdraw more than available balance
2. **Expected**: Error message
3. **Verify**: Cannot submit withdrawal

## Test 14: Performance

1. Test with multiple campaigns (10+)
2. **Expected**: Campaigns list loads quickly
3. **Check**: No timeout errors
4. **Verify**: Pagination works if implemented

## Test 15: Mobile Experience

1. Test workflow on mobile device
2. **Expected**: All steps accessible
3. **Check**: Forms work correctly
4. **Verify**: File upload works on mobile

## Success Criteria

- ✅ Can sign up and verify email
- ✅ Can receive and accept offers
- ✅ Can upload content
- ✅ Can submit post URLs
- ✅ Post scraping works (or manual proof)
- ✅ Payment completes correctly
- ✅ Can withdraw funds
- ✅ Referral commission works (if applicable)
- ✅ All campaign types work
- ✅ Error handling works
- ✅ Performance is acceptable
- ✅ Mobile experience is good

## Troubleshooting

### Offers Not Appearing

- Check creator email matches offer email
- Verify `creator_campaigns` table has entries
- Check RLS policies allow creator to read their campaigns

### Upload Fails

- Verify storage bucket `proofs` exists
- Check storage policies allow authenticated uploads
- Verify file size is within limits

### Scraping Not Working

- Check `APIFY_API_TOKEN` is set
- Verify Apify account has credits
- Check edge function logs for errors
- Verify post URL is public and valid

### Payment Not Completing

- Check `complete_campaign_earning_for_posted` RPC exists
- Verify wallet triggers are set up
- Check referral commission trigger (if applicable)

### Withdrawal Fails

- Verify Paystack webhook is configured
- Check `PAYSTACK_SECRET_KEY` is set correctly
- Verify bank account is added
- Check edge function logs
