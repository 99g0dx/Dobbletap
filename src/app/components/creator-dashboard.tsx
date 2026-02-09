'use client';

import { useEffect, useState } from 'react';
import { supabase } from '../../utils/supabase/client';
import { useQuoteStatus } from '../../hooks/use-quote-status';
import { StatsCard } from './stats-card';
import { QuoteCard } from './quote-card';
import { Button } from '../../components/ui/button';
import { LoadingScreen } from '../../components/ui/spinner';
import { EmptyState } from '../../components/ui/empty-state';

interface CampaignQuote {
  id: string;
  request_id: string;
  creator_id: string;
  status: 'pending' | 'accepted' | 'declined';
  quoted_amount: number | null;
  responded_at: string;
  updated_at: string;
  creator_requests: {
    campaign_type: string;
    campaign_brief: string;
    deadline: string;
    deliverables: string[];
  };
}

export function CreatorDashboard() {
  const [quotes, setQuotes] = useState<CampaignQuote[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'pending' | 'accepted' | 'declined'>('all');
  const [creatorId, setCreatorId] = useState<string | null>(null);

  // Get current user
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) {
        setCreatorId(data.session.user.id);
      }
    });
  }, []);

  // Listen for real-time quote status updates
  useQuoteStatus({
    creatorId: creatorId || '',
    onStatusChange: () => {
      // Refresh quotes when status changes
      loadQuotes();
    }
  });

  const loadQuotes = async () => {
    if (!creatorId) return;

    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('creator_request_items')
        .select(`
          *,
          creator_requests (
            campaign_type,
            campaign_brief,
            deadline,
            deliverables
          )
        `)
        .eq('creator_id', creatorId)
        .order('responded_at', { ascending: false });

      if (error) throw error;
      setQuotes(data || []);
    } catch (error) {
      console.error('Error loading quotes:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (creatorId) {
      loadQuotes();
    }
  }, [creatorId]);

  const filteredQuotes = quotes.filter(quote =>
    filter === 'all' ? true : quote.status === filter
  );

  const stats = {
    total: quotes.length,
    accepted: quotes.filter(q => q.status === 'accepted').length,
    pending: quotes.filter(q => q.status === 'pending').length,
    declined: quotes.filter(q => q.status === 'declined').length
  };

  if (loading) {
    return <LoadingScreen message="Loading your campaigns..." />;
  }

  return (
    <div className="space-y-6">
      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatsCard label="Total Quotes" value={stats.total} icon="📊" />
        <StatsCard label="Accepted" value={stats.accepted} variant="success" icon="✅" />
        <StatsCard label="Pending" value={stats.pending} variant="warning" icon="⏳" />
        <StatsCard label="Declined" value={stats.declined} variant="danger" icon="❌" />
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2">
        {(['all', 'pending', 'accepted', 'declined'] as const).map(filterValue => (
          <Button
            key={filterValue}
            onClick={() => setFilter(filterValue)}
            variant={filter === filterValue ? 'primary' : 'secondary'}
            size="sm"
          >
            {filterValue.charAt(0).toUpperCase() + filterValue.slice(1)}
          </Button>
        ))}
      </div>

      {/* Campaigns List */}
      <div className="space-y-4">
        {filteredQuotes.length === 0 ? (
          <EmptyState
            icon={filter === 'all' ? '📭' : filter === 'accepted' ? '✅' : filter === 'declined' ? '❌' : '⏳'}
            title={`No ${filter !== 'all' ? filter : ''} campaigns found`}
            description={
              filter === 'all'
                ? "You haven't submitted any quotes yet. Start by browsing available campaigns."
                : `You don't have any ${filter} quotes at the moment.`
            }
            action={
              filter === 'all'
                ? {
                    label: 'Browse Campaigns',
                    onClick: () => {
                      window.location.href = '/campaigns';
                    }
                  }
                : undefined
            }
          />
        ) : (
          filteredQuotes.map(quote => (
            <QuoteCard
              key={quote.id}
              quote={quote}
              onViewDetails={() => {
                // Navigate to campaign details
                window.location.href = `/campaigns/${quote.request_id}`;
              }}
              onStartWorking={() => {
                // Navigate to work on campaign
                window.location.href = `/campaigns/${quote.request_id}/work`;
              }}
              onReviseQuote={() => {
                // Navigate to revise quote
                window.location.href = `/campaigns/${quote.request_id}/revise`;
              }}
            />
          ))
        )}
      </div>
    </div>
  );
}
