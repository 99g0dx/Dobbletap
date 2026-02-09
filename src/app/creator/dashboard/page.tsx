'use client';

import { CreatorDashboard } from '../../components/creator-dashboard';

export default function CreatorDashboardPage() {
  return (
    <div className="min-h-screen bg-[#0D0D0D]">
      <div className="container mx-auto px-4 py-8">
        {/* Page Header */}
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-white mb-2">My Campaigns</h1>
          <p className="text-slate-400">
            Track and manage your campaign quotes in real-time
          </p>
        </div>

        {/* Dashboard */}
        <CreatorDashboard />
      </div>
    </div>
  );
}
