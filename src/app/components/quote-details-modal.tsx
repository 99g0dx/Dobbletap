'use client';

import { Modal, ModalFooter } from '../../components/ui/modal';
import { Button } from '../../components/ui/button';
import { StatusBadge } from './status-badge';

interface QuoteDetailsModalProps {
  isOpen: boolean;
  onClose: () => void;
  quote: {
    id: string;
    request_id: string;
    status: 'pending' | 'accepted' | 'declined';
    quoted_amount: number | null;
    response_message?: string | null;
    responded_at: string;
    updated_at?: string;
    creator_requests?: {
      campaign_type: string;
      campaign_brief: string;
      deadline: string;
      deliverables: string[];
      budget_range?: string;
      requirements?: string[];
    };
  };
  onStartWorking?: () => void;
  onReviseQuote?: () => void;
}

export function QuoteDetailsModal({
  isOpen,
  onClose,
  quote,
  onStartWorking,
  onReviseQuote
}: QuoteDetailsModalProps) {
  const getStatusMessage = () => {
    switch (quote.status) {
      case 'pending':
        return {
          title: 'Quote Under Review',
          message: 'Your quote is being reviewed by the brand. You will be notified when a decision is made.',
          bgClass: 'bg-yellow-600/10 border-yellow-600/20',
          textClass: 'text-yellow-400'
        };
      case 'accepted':
        return {
          title: '🎉 Quote Accepted!',
          message: 'Congratulations! The brand has accepted your quote. You can now start working on this campaign.',
          bgClass: 'bg-green-600/10 border-green-600/20',
          textClass: 'text-green-400'
        };
      case 'declined':
        return {
          title: 'Quote Not Accepted',
          message: 'Unfortunately, your quote was not accepted. You can revise and submit a new quote.',
          bgClass: 'bg-red-600/10 border-red-600/20',
          textClass: 'text-red-400'
        };
    }
  };

  const statusInfo = getStatusMessage();

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="lg">
      {/* Header with Status */}
      <div className="flex items-start justify-between mb-6">
        <div>
          <h2 className="text-2xl font-bold text-white mb-2">
            {quote.creator_requests?.campaign_type || 'Campaign Details'}
          </h2>
          <StatusBadge status={quote.status} />
        </div>
      </div>

      {/* Status Message */}
      <div className={`p-4 rounded-lg border mb-6 ${statusInfo.bgClass}`}>
        <p className={`font-semibold mb-1 ${statusInfo.textClass}`}>{statusInfo.title}</p>
        <p className="text-sm text-slate-300">{statusInfo.message}</p>
      </div>

      {/* Quote Amount */}
      <div className="mb-6 p-4 bg-white/[0.02] border border-white/[0.05] rounded-lg">
        <p className="text-sm text-slate-400 mb-1">Your Quote</p>
        <p className="text-3xl font-bold text-white">₦{quote.quoted_amount?.toLocaleString()}</p>
        <p className="text-xs text-slate-400 mt-2">
          Submitted on {new Date(quote.responded_at).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'long',
            day: 'numeric'
          })}
        </p>
      </div>

      {/* Campaign Brief */}
      <div className="mb-6">
        <h3 className="text-lg font-semibold text-white mb-2">Campaign Brief</h3>
        <p className="text-slate-300 text-sm leading-relaxed">
          {quote.creator_requests?.campaign_brief}
        </p>
      </div>

      {/* Deliverables */}
      {quote.creator_requests?.deliverables && quote.creator_requests.deliverables.length > 0 && (
        <div className="mb-6">
          <h3 className="text-lg font-semibold text-white mb-2">Deliverables</h3>
          <ul className="space-y-2">
            {quote.creator_requests.deliverables.map((deliverable, index) => (
              <li key={index} className="flex items-start gap-2 text-sm text-slate-300">
                <span className="text-purple-400">•</span>
                <span>{deliverable}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Deadline */}
      {quote.creator_requests?.deadline && (
        <div className="mb-6">
          <h3 className="text-lg font-semibold text-white mb-2">Deadline</h3>
          <p className="text-slate-300 text-sm">
            {new Date(quote.creator_requests.deadline).toLocaleDateString('en-US', {
              year: 'numeric',
              month: 'long',
              day: 'numeric'
            })}
          </p>
        </div>
      )}

      {/* Response Message (if any) */}
      {quote.response_message && (
        <div className="mb-6 p-4 bg-white/[0.02] border border-white/[0.05] rounded-lg">
          <h3 className="text-sm font-semibold text-white mb-2">Brand Response</h3>
          <p className="text-sm text-slate-300">{quote.response_message}</p>
        </div>
      )}

      {/* Footer Actions */}
      <ModalFooter>
        <Button variant="ghost" onClick={onClose}>
          Close
        </Button>

        {quote.status === 'accepted' && onStartWorking && (
          <Button variant="primary" onClick={onStartWorking}>
            Start Working →
          </Button>
        )}

        {quote.status === 'declined' && onReviseQuote && (
          <Button variant="secondary" onClick={onReviseQuote}>
            Revise Quote
          </Button>
        )}
      </ModalFooter>
    </Modal>
  );
}
