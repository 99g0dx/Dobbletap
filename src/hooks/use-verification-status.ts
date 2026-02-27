'use client';

import { useEffect } from 'react';
import { supabase } from '../utils/supabase/client';
import { toast } from 'sonner';
import type { VerificationUpdate } from '../app-types';

interface CampaignUpdate {
  id: string;
  creator_id: string;
  sm_verification_status?: string;
  status?: string;
  rate?: number;
  admin_review_notes?: string;
}

interface ContestUpdate {
  entry_id: string;
  campaign_id: string;
  creator_id: string;
  verification_status?: string;
  status?: string;
  admin_review_notes?: string;
}

interface UseVerificationStatusOptions {
  creatorId: string;
  onStatusChange?: (update: VerificationUpdate) => void;
  onNavigate?: (path: string) => void;
}

export function useVerificationStatus({
  creatorId,
  onStatusChange,
  onNavigate,
}: UseVerificationStatusOptions) {
  useEffect(() => {
    if (!creatorId) return;

    console.log('[verification-status] Setting up real-time listeners for creator:', creatorId);

    // Channel 1: SM Panel & Regular Campaign verification
    const campaignChannel = supabase
      .channel('campaign-verification-updates')
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'creator_campaigns',
          filter: `creator_id=eq.${creatorId}`,
        },
        (payload) => {
          console.log('[verification-status] Campaign update received:', payload);

          const update = payload.new as CampaignUpdate;
          const old = payload.old as CampaignUpdate;

          // Check for SM verification status change
          const oldSMStatus = old?.sm_verification_status;
          const newSMStatus = update?.sm_verification_status;

          if (oldSMStatus !== newSMStatus && newSMStatus) {
            handleSMPanelUpdate(update, newSMStatus, onNavigate);

            // Call callback if provided
            if (onStatusChange) {
              onStatusChange({
                type: 'sm_panel',
                campaignId: update.id,
                newStatus: newSMStatus,
                campaignStatus: update.status,
                amount: update.rate,
                notes: update.admin_review_notes,
              });
            }
          }
        }
      )
      .subscribe((status) => {
        console.log('[verification-status] Campaign channel subscription status:', status);
      });

    // Channel 2: Contest verification
    const contestChannel = supabase
      .channel('contest-verification-updates')
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'contest_entries',
          filter: `creator_id=eq.${creatorId}`,
        },
        (payload) => {
          console.log('[verification-status] Contest update received:', payload);

          const update = payload.new as ContestUpdate;
          const old = payload.old as ContestUpdate;

          // Check for verification status change
          const oldStatus = old?.verification_status;
          const newStatus = update?.verification_status;

          // Also check for entry status change (pending_review -> selected/rejected)
          const oldEntryStatus = old?.status;
          const newEntryStatus = update?.status;

          if (oldStatus !== newStatus && newStatus) {
            handleContestUpdate(update, newStatus, 'verification', onNavigate);

            if (onStatusChange) {
              onStatusChange({
                type: 'contest',
                campaignId: update.campaign_id,
                newStatus: newStatus,
                notes: update.admin_review_notes,
              });
            }
          } else if (oldEntryStatus !== newEntryStatus && newEntryStatus &&
                     (newEntryStatus === 'selected' || newEntryStatus === 'rejected')) {
            handleContestUpdate(update, newEntryStatus, 'status', onNavigate);

            if (onStatusChange) {
              onStatusChange({
                type: 'contest',
                campaignId: update.campaign_id,
                newStatus: newEntryStatus,
                notes: update.admin_review_notes,
              });
            }
          }
        }
      )
      .subscribe((status) => {
        console.log('[verification-status] Contest channel subscription status:', status);
      });

    return () => {
      console.log('[verification-status] Cleaning up subscriptions');
      supabase.removeChannel(campaignChannel);
      supabase.removeChannel(contestChannel);
    };
  }, [creatorId, onStatusChange, onNavigate]);
}

function handleSMPanelUpdate(update: CampaignUpdate, status: string, onNavigate?: (path: string) => void) {
  if (status === 'verified') {
    const amount = update.rate?.toLocaleString() || '0';
    toast.success('Task Verified!', {
      description: `Your SM Panel task has been verified. Payment of ₦${amount} will be processed.`,
      duration: 10000,
      action: {
        label: 'View',
        onClick: () => {
          if (onNavigate) onNavigate('/app/work');
          else window.location.href = '/app/work';
        },
      },
    });
  } else if (status === 'rejected') {
    toast.error('Task Rejected', {
      description:
        update.admin_review_notes ||
        'Your proof was not accepted. Please contact support if you believe this is an error.',
      duration: 8000,
    });
  } else if (status === 'needs_review') {
    toast.info('Task Flagged for Review', {
      description: 'Your submission requires additional review. This may take longer to process.',
      duration: 6000,
    });
  }
}

function handleContestUpdate(
  update: ContestUpdate,
  status: string,
  type: 'verification' | 'status',
  onNavigate?: (path: string) => void,
) {
  if (status === 'approved' || status === 'selected') {
    toast.success('Contest Entry Selected!', {
      description:
        'Your entry has been selected for the contest. Rankings will be announced when the contest ends.',
      duration: 10000,
      action: {
        label: 'View',
        onClick: () => {
          if (onNavigate) onNavigate('/app/work');
          else window.location.href = '/app/work';
        },
      },
    });
  } else if (status === 'rejected') {
    toast.error('Entry Not Selected', {
      description:
        update.admin_review_notes ||
        'Your entry was not selected for this contest. Keep creating great content!',
      duration: 8000,
    });
  } else if (status === 'needs_review') {
    toast.info('Entry Flagged for Review', {
      description: 'Your contest entry requires additional review.',
      duration: 6000,
    });
  }
}
