# Paystack Configuration Guide

## Step 1: Get Paystack API Keys

1. Go to [Paystack Dashboard](https://dashboard.paystack.com)
2. Navigate to **Settings** → **API Keys & Webhooks**
3. Copy your **Secret Key**:
   - Use **Test Secret Key** for development
   - Use **Live Secret Key** for production

## Step 2: Set Secret Key in Edge Function

1. Go to Supabase Dashboard → **Edge Functions** → `make-server-8061e72e` → **Secrets**
2. Add secret:
   - **Name**: `PAYSTACK_SECRET_KEY`
   - **Value**: Your Paystack secret key (starts with `sk_test_` or `sk_live_`)

## Step 3: Configure Webhook

1. In Paystack Dashboard, go to **Settings** → **Webhooks**
2. Click **Add Webhook URL**
3. Enter webhook URL:

   ```
   https://<your-project-ref>.supabase.co/functions/v1/make-server-8061e72e/payments/paystack/webhook
   ```

   Replace `<your-project-ref>` with your Supabase project reference (found in Project Settings → General)

4. Select events to listen for:

   - ✅ `transfer.success` - Transfer completed successfully
   - ✅ `transfer.failed` - Transfer failed
   - ✅ `transfer.reversed` - Transfer reversed
   - ✅ `transfer.updated` - Transfer status updated (optional)

5. Click **Save**

## Step 4: Test Webhook

### Option A: Use Paystack Test Mode

1. In Paystack Dashboard, switch to **Test Mode**
2. Go to **Transfers** → **Send Money**
3. Send a test transfer to a bank account
4. Check Supabase Dashboard → Edge Functions → Logs
5. Verify webhook was received and processed

### Option B: Use Paystack Webhook Testing Tool

1. In Paystack Dashboard → Webhooks
2. Click on your webhook
3. Click **Send Test Event**
4. Select event type (e.g., `transfer.success`)
5. Check edge function logs for the test event

## Step 5: Verify Webhook Processing

1. Check edge function logs in Supabase Dashboard
2. Look for webhook processing logs
3. Verify wallet ledger entries are created
4. Check withdrawal request status updates

## Troubleshooting

### Webhook Not Received

- Verify webhook URL is correct (check project ref)
- Check edge function is deployed
- Verify `PAYSTACK_SECRET_KEY` is set correctly
- Check Paystack webhook logs in dashboard

### Webhook Signature Verification Failed

- Ensure `PAYSTACK_SECRET_KEY` matches the secret key from Paystack
- Verify secret key is for the correct environment (test vs live)
- Check edge function logs for signature verification errors

### Transfer Not Processing

- Verify webhook events are selected correctly
- Check edge function logs for processing errors
- Verify database tables exist (run migrations)
- Check wallet and withdrawal request tables

## Production Checklist

- [ ] Switch to Live Secret Key in edge function secrets
- [ ] Update webhook URL if needed (should be same)
- [ ] Test with small real transfer
- [ ] Monitor webhook delivery in Paystack Dashboard
- [ ] Set up alerts for failed webhooks
