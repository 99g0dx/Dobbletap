import React, { useState } from "react";
import { Trophy, CheckSquare, Inbox } from "lucide-react";
import { CampaignListView } from "./CampaignListView";
import { ContestReviewPanel } from "./ContestReviewPanel";
import { SMPanelReviewPanel } from "./SMPanelReviewPanel";

type Section = "contest" | "sm_panel" | "request";

interface SelectedCampaign {
  id: string;
  title: string;
  brand: string;
}

export function AdminCampaignsPage() {
  const [section, setSection] = useState<Section>("contest");
  const [selectedCampaign, setSelectedCampaign] =
    useState<SelectedCampaign | null>(null);

  const sections: { id: Section; label: string; icon: typeof Trophy }[] = [
    { id: "contest", label: "Contests", icon: Trophy },
    { id: "sm_panel", label: "SM Panel", icon: CheckSquare },
    { id: "request", label: "Requests", icon: Inbox },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold mb-1">Campaigns</h1>
        <p className="text-sm text-zinc-500">
          Manage contests, SM panel activations, and request campaigns
        </p>
      </div>

      <div
        role="tablist"
        aria-label="Campaign sections"
        className="flex flex-wrap items-center gap-6 border-b border-white/[0.06] overflow-x-auto h-10"
      >
        {sections.map((s) => {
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
              className={`flex items-center gap-2 pb-2.5 text-sm font-medium transition-colors whitespace-nowrap border-b-2 -mb-px ${
                isActive
                  ? "text-white border-white"
                  : "text-zinc-500 border-transparent hover:text-zinc-300"
              }`}
            >
              <Icon className="w-4 h-4 flex-shrink-0" />
              {s.label}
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
