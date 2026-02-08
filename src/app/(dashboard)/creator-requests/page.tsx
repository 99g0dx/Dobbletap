import { CreatorRequestsList } from '@/app/components/creator-requests-list';

export const metadata = {
  title: 'Campaign Requests | Dobbletap',
  description: 'View and respond to campaign requests from brands',
};

export default function CreatorRequestsPage() {
  return (
    <div className="container mx-auto px-4 py-8 max-w-6xl">
      <CreatorRequestsList />
    </div>
  );
}
