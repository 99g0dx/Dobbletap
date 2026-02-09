'use client';

import { StatusBadge } from './status-badge';
import { Card, CardContent, CardFooter, CardHeader } from '../../components/ui/card';
import { Button } from '../../components/ui/button';

interface QuoteCardProps {
  quote: {
    id: string;
    request_id: string;
    status: 'pending' | 'accepted' | 'declined';
    quoted_amount: number | null;
    responded_at: string;
    creator_requests?: {
      campaign_type: string;
      campaign_brief: string;
      deadline: string;
      deliverables: string[];
    };
  };
  onViewDetails?: () => void;
  onStartWorking?: () => void;
  onReviseQuote?: () => void;
}

export function QuoteCard({ quote, onViewDetails, onStartWorking, onReviseQuote }: QuoteCardProps) {
  const getStatusMessage = () => {
    switch (quote.status) {
      case 'pending':
        return {
          icon: '⏳',
          text: 'Waiting for brand response...',
          variant: 'default' as const
        };
      case 'accepted':
        return {
          icon: '🎉',
          text: 'Congratulations! Your quote was accepted!',
          variant: 'success' as const
        };
      case 'declined':
        return {
          icon: '💡',
          text: 'Quote not accepted. You can submit a revised quote.',
          variant: 'danger' as const
        };
    }
  };

  const statusMessage = getStatusMessage();

  return (
    <Card variant={quote.status === 'accepted' ? 'success' : quote.status === 'declined' ? 'danger' : 'default'}>
      <CardHeader>
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-lg font-semibold text-white">
            {quote.creator_requests?.campaign_type || 'Campaign'}
          </h3>
          <StatusBadge status={quote.status} />
        </div>
        <p className="text-sm text-slate-400 line-clamp-2">
          {quote.creator_requests?.campaign_brief}
        </p>
      </CardHeader>

      <CardContent>
        {/* Status Message */}
        <div className={`flex items-start gap-3 p-3 rounded-lg mb-4 ${
          quote.status === 'accepted' ? 'bg-green-600/10 border border-green-600/20' :
          quote.status === 'declined' ? 'bg-red-600/10 border border-red-600/20' :
          'bg-white/[0.02] border border-white/[0.05]'
        }`}>
          <span className="text-2xl">{statusMessage.icon}</span>
          <div className="flex-1">
            <p className={`text-sm font-medium ${
              quote.status === 'accepted' ? 'text-green-400' :
              quote.status === 'declined' ? 'text-red-400' :
              'text-slate-300'
            }`}>
              {statusMessage.text}
            </p>
            {quote.status === 'accepted' && (
              <p className="text-xs text-slate-400 mt-1">
                You can now start working on this campaign
              </p>
            )}
          </div>
        </div>

        {/* Quote Details */}
        <div className="flex items-center gap-4 text-sm">
          <div>
            <span className="text-slate-400">Your Quote:</span>
            <span className="ml-2 text-white font-semibold">
              ₦{quote.quoted_amount?.toLocaleString() || '0'}
            </span>
          </div>
          <div className="text-slate-400">
            {quote.responded_at && new Date(quote.responded_at).toLocaleDateString('en-US', {
              year: 'numeric',
              month: 'short',
              day: 'numeric'
            })}
          </div>
        </div>
      </CardContent>

      <CardFooter>
        {quote.status === 'pending' && (
          <Button variant="outline" size="sm" onClick={onViewDetails}>
            View Details
          </Button>
        )}

        {quote.status === 'accepted' && (
          <>
            <Button variant="outline" size="sm" onClick={onViewDetails}>
              View Details
            </Button>
            <Button variant="primary" size="sm" onClick={onStartWorking}>
              Start Working →
            </Button>
          </>
        )}

        {quote.status === 'declined' && (
          <>
            <Button variant="outline" size="sm" onClick={onViewDetails}>
              View Details
            </Button>
            <Button variant="secondary" size="sm" onClick={onReviseQuote}>
              Revise Quote
            </Button>
          </>
        )}
      </CardFooter>
    </Card>
  );
}
