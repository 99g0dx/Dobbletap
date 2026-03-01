import React, { useState } from "react";
import { Trophy, CheckSquare, Inbox } from "lucide-react";
import { CampaignListView } from "./CampaignListView";
import { ContestReviewPanel } from "./ContestReviewPanel";
import { SMPanelReviewPanel } from "./SMPanelReviewPanel";
import { PageHeader } from "./PageHeader";

type Section = "contest" | "sm_panel" | "request";

interface SelectedCampaign {
  id: string;
  title: string;
  brand: string;
}

const SECTIONS = [
  { id: "contest" as const, label: "Contests", icon: Trophy },
  { id: "sm_panel" as const, label: "SM Panel", icon: CheckSquare },
  { id: "request" as const, label: "Requests", icon: Inbox },
];

export function AdminCampaignsPage() {
  const [section, setSection] = useState<Section>("contest");
  const [selectedCampaign, setSelectedCampaign] = useState<SelectedCampaign | null>(null);

  return (
    <div className="space-y-8">
      <PageHeader
        title="Campaigns"
        subtitle="Manage contests, SM panel activations, and request campaigns."
      />

      {/* Tabs */}
      <div
        role="tablist"
        aria-label="Campaign sections"
        className="flex items-end gap-4 sm:gap-6 border-b border-white/[0.06] overflow-x-auto no-scrollbar pb-px min-h-[44px]"
      >
        {SECTIONS.map((s) => {
          const isActive = section === s.id;
          const Icon = s.icon;
          return (
            <button
              key={s.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => {
                setSection(s.id);
                setSelectedCampaign(null);
              }}
              className={`flex items-center justify-center gap-2 px-1 py-3 pb-2.5 text-sm font-medium transition-colors whitespace-nowrap border-b-2 -mb-px flex-shrink-0 min-h-[44px] touch-manipulation outline-none focus-visible:outline-none focus-visible:border-b-white ${
                isActive
                  ? "text-[rgb(245,245,245)] border-white shadow-[0_4px_12px_rgba(0,0,0,0.15)]"
                  : "text-white/40 border-transparent hover:text-white/60"
              }`}
            >
              <Icon className="w-4 h-4 flex-shrink-0" aria-hidden />
              <span className="truncate">{s.label}</span>
            </button>
          );
        })}
      </div>

      {section === "contest" && (
        <div role="tabpanel" aria-labelledby="tab-contest">
          {selectedCampaign ? (
            <ContestReviewPanel
              initialCampaign={selectedCampaign}
              onBack={() => setSelectedCampaign(null)}
            />
          ) : (
            <CampaignListView
              campaignType="contest"
              onSelectCampaign={(c) => setSelectedCampaign(c)}
            />
          )}
        </div>
      )}

      {section === "sm_panel" && (
        <div role="tabpanel" aria-labelledby="tab-sm_panel">
          {selectedCampaign ? (
            <SMPanelReviewPanel
              initialCampaign={selectedCampaign}
              onBack={() => setSelectedCampaign(null)}
            />
          ) : (
            <CampaignListView
              campaignType="sm_panel"
              onSelectCampaign={(c) => setSelectedCampaign(c)}
            />
          )}
        </div>
      )}

      {section === "request" && (
        <div role="tabpanel" aria-labelledby="tab-request">
          <CampaignListView
            campaignType="request"
            onSelectCampaign={() => {}}
          />
        </div>
      )}
    </div>
  );
}
