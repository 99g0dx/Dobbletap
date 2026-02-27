'use client';

import { useEffect } from 'react';
import { supabase } from '../utils/supabase/client';
import { toast } from 'sonner';

interface QuoteStatusUpdate {
  id: string;
  request_id: string;
  creator_id: string;
  status: 'pending' | 'accepted' | 'declined';
  quoted_amount: number | null;
  updated_at: string;
}

interface UseQuoteStatusOptions {
  creatorId: string;
  onStatusChange?: (update: QuoteStatusUpdate) => void;
  onNavigate?: (path: string) => void;
}

export function useQuoteStatus({ creatorId, onStatusChange, onNavigate }: UseQuoteStatusOptions) {
  useEffect(() => {
    if (!creatorId) return;

    console.log('[quote-status] Setting up real-time listener for creator:', creatorId);

    // Subscribe to quote status changes
    const channel = supabase
      .channel('quote-status-updates')
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'creator_request_items',
          filter: `creator_id=eq.${creatorId}`
        },
        (payload) => {
          console.log('[quote-status] Status update received:', payload);

          const update = payload.new as QuoteStatusUpdate;
          const oldStatus = (payload.old as QuoteStatusUpdate)?.status;

          // Only show notification if status actually changed
          if (update.status !== oldStatus && (update.status === 'accepted' || update.status === 'declined')) {
            showStatusNotification(update, onNavigate);
          }

          // Call callback if provided
          if (onStatusChange) {
            onStatusChange(update);
          }
        }
      )
      .subscribe((status) => {
        console.log('[quote-status] Subscription status:', status);
      });

    return () => {
      console.log('[quote-status] Cleaning up subscription');
      supabase.removeChannel(channel);
    };
  }, [creatorId, onStatusChange, onNavigate]);
}

function showStatusNotification(update: QuoteStatusUpdate, onNavigate?: (path: string) => void) {
  if (update.status === 'accepted') {
    toast.success('🎉 Quote Accepted!', {
      description: `Your quote of ₦${update.quoted_amount?.toLocaleString()} was accepted!`,
      duration: 10000,
      action: {
        label: 'View',
        onClick: () => {
          if (onNavigate) onNavigate('/app/work');
          else window.location.href = '/app/work';
        }
      }
    });
  } else if (update.status === 'declined') {
    toast.error('Quote Declined', {
      description: 'Your quote was not accepted. You can submit a revised quote.',
      duration: 8000,
      action: {
        label: 'Revise',
        onClick: () => {
          if (onNavigate) onNavigate('/app/work');
          else window.location.href = '/app/work';
        }
      }
    });
  }
}
