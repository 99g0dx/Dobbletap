'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { supabase } from '../../utils/supabase/client';
import { StatusBadge } from './status-badge';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string;
/** When set, call respond via backend proxy (server/proxy.js) to avoid browser→gateway 401. */
const respondProxyUrl = (import.meta.env.VITE_RESPOND_PROXY_URL as string) || '';

/** Call respond endpoint: via proxy when configured (avoids 401), else directly to Supabase with retries. */
async function respondWithToken(
  itemId: string,
  payload: { status: string; quoted_amount?: number; response_message?: string },
  maxRetries = 2,
  delayMs = 800
): Promise<{ ok: boolean; data?: any; error?: string }> {
  const { data: sessionData } = await supabase.auth.getSession();
  const accessToken = sessionData?.session?.access_token;
  if (!accessToken) return { ok: false, error: 'Not authenticated' };

  if (respondProxyUrl) {
    const res = await fetch(`${respondProxyUrl.replace(/\/$/, '')}/api/creator-respond`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ itemId, payload, accessToken }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, error: (data as { error?: string })?.error || res.statusText };
    return { ok: true, data };
  }

  let lastRes: Response | null = null;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    if (attempt > 0) {
      await supabase.auth.refreshSession();
      await new Promise((r) => setTimeout(r, delayMs));
    }
    const { data: s } = await supabase.auth.getSession();
    const token = s?.session?.access_token;
    if (!token) return { ok: false, error: 'Not authenticated' };
    const url = `${supabaseUrl}/functions/v1/make-server-8061e72e/creator-requests/${itemId}/respond`;
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${anonKey}`,
        apikey: anonKey,
      },
      body: JSON.stringify(payload),
    });
    lastRes = res;
    if (res.status === 401 && attempt < maxRetries) continue;
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, error: (data as { error?: string })?.error || res.statusText };
    return { ok: true, data };
  }
  const data = lastRes ? await lastRes.clone().json().catch(() => ({})) : {};
  return { ok: false, error: (data as { error?: string })?.error || 'Unauthorized' };
}

interface CreatorRequestModalProps {
  request: any;
  onClose: () => void;
  onSuccess: () => void;
}

export function CreatorRequestModal({ request, onClose, onSuccess }: CreatorRequestModalProps) {
  const [mode, setMode] = useState<'view' | 'accept' | 'decline'>('view');
  const [quotedAmount, setQuotedAmount] = useState('');
  const [responseMessage, setResponseMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [agreedToTerms, setAgreedToTerms] = useState(false);

  const item = request.creator_request_items[0];
  const isPending = item.status === 'pending';

  const handleSubmitQuote = async () => {
    if (!quotedAmount || parseFloat(quotedAmount) <= 0) {
      toast.error('Please enter a valid quote amount');
      return;
    }

    if (!agreedToTerms) {
      toast.error('Please agree to the usage rights and deliverables');
      return;
    }

    setLoading(true);

    try {
      const { data: sessionData } = await supabase.auth.getSession();
      if (!sessionData?.session) {
        toast.error('Please log in again to submit a quote');
        setLoading(false);
        return;
      }
      await supabase.auth.refreshSession();
      const result = await respondWithToken(item.id, {
        status: 'accepted',
        quoted_amount: parseFloat(quotedAmount),
        response_message: responseMessage || undefined,
      });

      if (!result.ok) {
        console.error('Error submitting quote:', result.error);
        throw new Error(result.error || 'Failed to submit quote');
      }
      if ((result.data as { warning?: string })?.warning) {
        toast.warning((result.data as { warning: string }).warning);
      }
      toast.success('Quote submitted successfully!');
      onSuccess();
    } catch (error: any) {
      console.error('Error submitting quote:', error);
      toast.error(error.message || 'Failed to submit quote');
    } finally {
      setLoading(false);
    }
  };

  const handleDecline = async () => {
    setLoading(true);

    try {
      const { data: sessionData } = await supabase.auth.getSession();
      if (!sessionData?.session) {
        toast.error('Please log in again to decline');
        setLoading(false);
        return;
      }
      await supabase.auth.refreshSession();
      const result = await respondWithToken(item.id, {
        status: 'declined',
        response_message: responseMessage || undefined,
      });

      if (!result.ok) {
        console.error('Error declining request:', result.error);
        throw new Error(result.error || 'Failed to decline request');
      }
      if ((result.data as { warning?: string })?.warning) {
        toast.warning((result.data as { warning: string }).warning);
      }
      toast.success('Request declined');
      onSuccess();
    } catch (error: any) {
      console.error('Error declining request:', error);
      toast.error(error.message || 'Failed to decline request');
    } finally {
      setLoading(false);
    }
  };

  const getDaysRemaining = (deadline: string) => {
    const deadlineDate = new Date(deadline);
    const today = new Date();
    const diffTime = deadlineDate.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays;
  };

  const daysRemaining = getDaysRemaining(request.deadline);
  const isUrgent = daysRemaining <= 3;

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-[#0D0D0D] border border-white/[0.1] rounded-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="sticky top-0 bg-[#0D0D0D] border-b border-white/[0.08] px-6 py-4 flex items-center justify-between">
          <h2 className="text-xl font-bold text-white">Campaign Request Details</h2>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white transition-colors"
          >
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* Campaign Type & Status */}
          <div>
            <div className="flex items-center gap-2 mb-2 flex-wrap">
              <h3 className="text-2xl font-bold text-white">{request.campaign_type}</h3>
              <StatusBadge status={item.status as 'pending' | 'accepted' | 'declined'} />
              <span
                className={`px-3 py-1 rounded-full text-sm font-medium ${
                  request.urgency === 'high'
                    ? 'bg-red-600/20 text-red-400'
                    : request.urgency === 'medium'
                    ? 'bg-yellow-600/20 text-yellow-400'
                    : 'bg-green-600/20 text-green-400'
                }`}
              >
                {request.urgency} priority
              </span>
            </div>

            {/* Status-specific messaging */}
            {item.status === 'accepted' && (
              <div className="mt-4 p-4 bg-green-600/10 border border-green-600/20 rounded-lg">
                <p className="text-lg font-semibold text-green-400 mb-2">
                  🎉 Congratulations! Your quote was accepted!
                </p>
                <p className="text-sm text-slate-300">
                  The brand has accepted your quote of ₦{item.quoted_amount?.toLocaleString()}.
                  You can now start working on this campaign!
                </p>
              </div>
            )}

            {item.status === 'declined' && (
              <div className="mt-4 p-4 bg-red-600/10 border border-red-600/20 rounded-lg">
                <p className="text-lg font-semibold text-red-400 mb-2">
                  Your quote was not accepted
                </p>
                <p className="text-sm text-slate-300 mb-3">
                  The brand has declined your quote of ₦{item.quoted_amount?.toLocaleString()}.
                  You can submit a revised quote if you'd like to work on this campaign.
                </p>
                <button
                  onClick={() => {
                    setMode('accept');
                    setQuotedAmount('');
                    setResponseMessage('');
                  }}
                  className="text-sm text-blue-400 hover:text-blue-300 font-medium"
                >
                  → Submit Revised Quote
                </button>
              </div>
            )}

            {item.status === 'pending' && (
              <div className="mt-4 p-4 bg-yellow-600/10 border border-yellow-600/20 rounded-lg">
                <p className="text-sm text-yellow-400 mb-1">
                  ⏳ Waiting for brand response...
                </p>
                <p className="text-xs text-slate-400">
                  Your quote of ₦{item.quoted_amount?.toLocaleString()} is under review.
                  {item.responded_at && ` Submitted ${new Date(item.responded_at).toLocaleString()}`}
                </p>
              </div>
            )}
          </div>

          {/* Campaign Brief */}
          <div>
            <h4 className="text-sm font-medium text-slate-400 mb-2">Campaign Brief</h4>
            <p className="text-white whitespace-pre-wrap">{request.campaign_brief}</p>
          </div>

          {/* Deliverables */}
          <div>
            <h4 className="text-sm font-medium text-slate-400 mb-2">Deliverables</h4>
            <ul className="space-y-2">
              {request.deliverables.map((deliverable: string, index: number) => (
                <li key={index} className="flex items-start gap-2">
                  <svg
                    className="w-5 h-5 text-purple-400 mt-0.5 flex-shrink-0"
                    fill="currentColor"
                    viewBox="0 0 20 20"
                  >
                    <path
                      fillRule="evenodd"
                      d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                      clipRule="evenodd"
                    />
                  </svg>
                  <span className="text-white">{deliverable}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Details Grid */}
          <div className="grid grid-cols-2 gap-4 p-4 bg-white/[0.02] border border-white/[0.05] rounded-lg">
            <div>
              <p className="text-xs text-slate-500 mb-1">Posts per Creator</p>
              <p className="text-lg font-semibold text-white">{request.posts_per_creator}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500 mb-1">Deadline</p>
              <p className={`text-lg font-semibold ${isUrgent ? 'text-red-400' : 'text-white'}`}>
                {new Date(request.deadline).toLocaleDateString()}
              </p>
              <p className="text-xs text-slate-400">{daysRemaining} days remaining</p>
            </div>
            <div className="col-span-2">
              <p className="text-xs text-slate-500 mb-1">Usage Rights</p>
              <p className="text-sm text-white">{request.usage_rights}</p>
            </div>
          </div>

          {/* Contact Person */}
          <div className="border-t border-white/[0.08] pt-4">
            <h4 className="text-sm font-medium text-slate-400 mb-2">Brand Contact</h4>
            <div className="space-y-1 text-sm">
              <p className="text-white">
                <span className="font-medium text-slate-400">Name:</span> {request.contact_person_name}
              </p>
              <p className="text-white">
                <span className="font-medium text-slate-400">Email:</span> {request.contact_person_email}
              </p>
              {request.contact_person_phone && (
                <p className="text-white">
                  <span className="font-medium text-slate-400">Phone:</span> {request.contact_person_phone}
                </p>
              )}
            </div>
          </div>

          {/* Already Responded */}
          {!isPending && (
            <div
              className={`p-4 rounded-lg ${
                item.status === 'accepted'
                  ? 'bg-green-600/10 border border-green-600/20'
                  : 'bg-white/[0.02] border border-white/[0.05]'
              }`}
            >
              <p className="text-sm font-medium mb-2 text-slate-300">
                {item.status === 'accepted' ? 'Your Quote' : 'Status'}
              </p>
              {item.status === 'accepted' && item.quoted_amount && (
                <p className="text-2xl font-bold text-green-300 mb-2">
                  ₦{item.quoted_amount.toLocaleString()}
                </p>
              )}
              <p className="text-sm text-slate-400 capitalize">{item.status}</p>
              {item.response_message && (
                <p className="text-sm text-slate-300 mt-2 italic">"{item.response_message}"</p>
              )}
              {item.responded_at && (
                <p className="text-xs text-slate-500 mt-2">
                  Responded on {new Date(item.responded_at).toLocaleString()}
                </p>
              )}
            </div>
          )}

          {/* Quote Form (Accept) */}
          {isPending && mode === 'accept' && (
            <div className="space-y-4 bg-purple-600/10 border border-purple-600/20 rounded-lg p-4">
              <h4 className="font-semibold text-white">Submit Your Quote</h4>

              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">
                  Your Price Quote (Naira) *
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">₦</span>
                  <input
                    type="number"
                    value={quotedAmount}
                    onChange={(e) => setQuotedAmount(e.target.value)}
                    placeholder="50000"
                    min="0"
                    step="1000"
                    className="w-full pl-8 pr-4 py-2 bg-black/30 border border-white/[0.1] rounded-lg text-white placeholder:text-slate-500 focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                  />
                </div>
                <p className="text-xs text-slate-400 mt-1">
                  Enter the total amount you'd charge for this campaign
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">
                  Message to Brand (Optional)
                </label>
                <textarea
                  value={responseMessage}
                  onChange={(e) => setResponseMessage(e.target.value)}
                  placeholder="I can deliver this by the deadline and have experience with similar campaigns..."
                  rows={3}
                  className="w-full px-4 py-2 bg-black/30 border border-white/[0.1] rounded-lg text-white placeholder:text-slate-500 focus:ring-2 focus:ring-purple-500 focus:border-transparent resize-none"
                />
              </div>

              <div className="flex items-start gap-2">
                <input
                  type="checkbox"
                  id="terms"
                  checked={agreedToTerms}
                  onChange={(e) => setAgreedToTerms(e.target.checked)}
                  className="mt-1 h-4 w-4 text-purple-600 focus:ring-purple-500 border-white/[0.2] rounded bg-black/30"
                />
                <label htmlFor="terms" className="text-sm text-slate-300">
                  I agree to the usage rights and deliverables outlined above
                </label>
              </div>

              <div className="flex gap-2">
                <button
                  onClick={handleSubmitQuote}
                  disabled={loading}
                  className="flex-1 bg-purple-600 text-white px-4 py-2 rounded-lg font-medium hover:bg-purple-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {loading ? 'Submitting...' : 'Submit Quote'}
                </button>
                <button
                  onClick={() => setMode('view')}
                  disabled={loading}
                  className="px-4 py-2 border border-white/[0.1] text-slate-300 rounded-lg font-medium hover:bg-white/[0.05] transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {/* Decline Form */}
          {isPending && mode === 'decline' && (
            <div className="space-y-4 bg-white/[0.02] border border-white/[0.05] rounded-lg p-4">
              <h4 className="font-semibold text-white">Decline Request</h4>

              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">
                  Reason (Optional)
                </label>
                <textarea
                  value={responseMessage}
                  onChange={(e) => setResponseMessage(e.target.value)}
                  placeholder="Schedule conflict, outside my niche, etc..."
                  rows={3}
                  className="w-full px-4 py-2 bg-black/30 border border-white/[0.1] rounded-lg text-white placeholder:text-slate-500 focus:ring-2 focus:ring-slate-500 focus:border-transparent resize-none"
                />
              </div>

              <div className="flex gap-2">
                <button
                  onClick={handleDecline}
                  disabled={loading}
                  className="flex-1 bg-slate-600 text-white px-4 py-2 rounded-lg font-medium hover:bg-slate-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {loading ? 'Declining...' : 'Confirm Decline'}
                </button>
                <button
                  onClick={() => setMode('view')}
                  disabled={loading}
                  className="px-4 py-2 border border-white/[0.1] text-slate-300 rounded-lg font-medium hover:bg-white/[0.05] transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {/* Action Buttons */}
          {isPending && mode === 'view' && (
            <div className="flex gap-2">
              <button
                onClick={() => setMode('accept')}
                className="flex-1 bg-purple-600 text-white px-4 py-3 rounded-lg font-medium hover:bg-purple-700 transition-colors"
              >
                Submit Quote
              </button>
              <button
                onClick={() => setMode('decline')}
                className="px-4 py-3 border border-white/[0.1] text-slate-300 rounded-lg font-medium hover:bg-white/[0.05] transition-colors"
              >
                Decline
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
