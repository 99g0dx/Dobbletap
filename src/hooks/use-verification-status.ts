'use client';

import { useEffect, useRef } from 'react';
import { supabase } from '../utils/supabase/client';
import { toast } from 'sonner';
import type { VerificationUpdate } from '../app-types';
import { debugRenderEvent, useRenderDebug } from '../utils/render-debug';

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
  useRenderDebug("useVerificationStatus", {
    creatorId: creatorId || null,
  });

  const onStatusChangeRef = useRef(onStatusChange);
  const onNavigateRef = useRef(onNavigate);

  useEffect(() => {
    onStatusChangeRef.current = onStatusChange;
  }, [onStatusChange]);

  useEffect(() => {
    onNavigateRef.current = onNavigate;
  }, [onNavigate]);

  useEffect(() => {
    if (!creatorId) return;
    debugRenderEvent("useVerificationStatus subscribe", { creatorId });

    // Channel 1: SM Panel & Regular Campaign verification
    const campaignChannel = supabase
      .channel(`campaign-verification-updates-${creatorId}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'creator_campaigns',
          filter: `creator_id=eq.${creatorId}`,
        },
        (payload) => {
          const update = payload.new as CampaignUpdate;
          const old = payload.old as CampaignUpdate;

          // Check for SM verification status change
          const oldSMStatus = old?.sm_verification_status;
          const newSMStatus = update?.sm_verification_status;

          if (oldSMStatus !== newSMStatus && newSMStatus) {
            debugRenderEvent("useVerificationStatus campaign payload", {
              creatorId,
              campaignId: update.id,
              oldSMStatus,
              newSMStatus,
              status: update.status,
            });
            handleSMPanelUpdate(update, newSMStatus, onNavigateRef.current);

            // Call callback if provided
            if (onStatusChangeRef.current) {
              onStatusChangeRef.current({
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
      .subscribe();

    // Channel 2: Contest verification
    const contestChannel = supabase
      .channel(`contest-verification-updates-${creatorId}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'contest_entries',
          filter: `creator_id=eq.${creatorId}`,
        },
        (payload) => {
          const update = payload.new as ContestUpdate;
          const old = payload.old as ContestUpdate;

          // Check for verification status change
          const oldStatus = old?.verification_status;
          const newStatus = update?.verification_status;

          // Also check for entry status change (pending_review -> selected/rejected)
          const oldEntryStatus = old?.status;
          const newEntryStatus = update?.status;

          if (oldStatus !== newStatus && newStatus) {
            debugRenderEvent("useVerificationStatus contest verification payload", {
              creatorId,
              campaignId: update.campaign_id,
              oldStatus,
              newStatus,
            });
            handleContestUpdate(
              update,
              newStatus,
              'verification',
              onNavigateRef.current,
            );

            if (onStatusChangeRef.current) {
              onStatusChangeRef.current({
                type: 'contest',
                campaignId: update.campaign_id,
                newStatus: newStatus,
                notes: update.admin_review_notes,
              });
            }
          } else if (oldEntryStatus !== newEntryStatus && newEntryStatus &&
                     (newEntryStatus === 'selected' || newEntryStatus === 'rejected')) {
            debugRenderEvent("useVerificationStatus contest status payload", {
              creatorId,
              campaignId: update.campaign_id,
              oldEntryStatus,
              newEntryStatus,
            });
            handleContestUpdate(
              update,
              newEntryStatus,
              'status',
              onNavigateRef.current,
            );

            if (onStatusChangeRef.current) {
              onStatusChangeRef.current({
                type: 'contest',
                campaignId: update.campaign_id,
                newStatus: newEntryStatus,
                notes: update.admin_review_notes,
              });
            }
          }
        }
      )
      .subscribe();

    return () => {
      debugRenderEvent("useVerificationStatus cleanup", { creatorId });
      supabase.removeChannel(campaignChannel);
      supabase.removeChannel(contestChannel);
    };
  }, [creatorId]);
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
