import { useNavigate } from "react-router-dom";
import { AlertCircle } from "lucide-react";

/**
 * Entry route: /execute?source=dttracker&campaign_id=XXX
 * Shows message directing users to DTTracker for campaign creation.
 * Campaign creation happens in DTTracker; creators receive offers automatically in Dobble Tap.
 */
export function ExecuteFromDTTracker() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-[#0A0A0A] flex flex-col items-center justify-center px-4">
      <div className="w-14 h-14 rounded-2xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center mb-4">
        <AlertCircle className="w-7 h-7 text-blue-400" />
      </div>
      <h2 className="text-lg font-semibold text-white mb-2">
        Campaign Creation in DTTracker
      </h2>
      <p className="text-sm text-slate-400 text-center max-w-md mb-6">
        Campaign creation and management happens in DTTracker. Creators receive
        offers automatically in Dobble Tap when brands send them.
      </p>
      <button
        type="button"
        onClick={() => navigate("/app", { replace: true })}
        className="px-4 py-2.5 rounded-lg bg-white text-black text-sm font-semibold hover:bg-white/90"
      >
        Go to Dobble Tap
      </button>
    </div>
  );
}
