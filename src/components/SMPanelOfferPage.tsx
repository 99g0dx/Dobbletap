import type { Campaign } from "../app-types";
import { Button } from "./Button";
import { Sparkles, Check } from "lucide-react";
import { motion } from "motion/react";
import { formatCurrency, Currency } from "../utils/currency";

interface SMPanelOfferPageProps {
  campaign: Campaign;
  onAccept: (amount: number) => void;
  onDecline: () => void;
  currency?: Currency;
}

export function SMPanelOfferPage({
  campaign,
  onAccept,
  onDecline,
  currency = "NGN",
}: SMPanelOfferPageProps) {
  const amount = campaign.rate ?? campaign.compensation ?? 0;
  const activityLabel =
    campaign.smPanelActivityType?.replace(/_/g, " ") ?? "Task";
  const deliverables = campaign.deliverable
    ? campaign.deliverable.split(/\n/).filter(Boolean)
    : [
        `Complete the ${activityLabel} as described`,
        "Submit a screenshot as proof of completion",
        "Payment after verification",
      ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      className="min-h-screen flex flex-col"
    >
      {/* Hero Section */}
      <div className="relative overflow-hidden bg-gradient-to-b from-white/[0.06] to-transparent border-b border-white/[0.08]">
        <div className="max-w-2xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.1 }}
            className="flex items-center justify-center gap-2 mb-6"
          >
            <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-[#0D0D0D] border border-white/[0.08] rounded-full">
              <Sparkles className="w-3 h-3 text-[#0ea5e9]" />
              <span className="text-xs text-slate-300 font-medium">
                Task Invitation
              </span>
            </div>
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="text-4xl sm:text-5xl font-bold text-center text-white mb-4 tracking-tight"
          >
            {campaign.title}
          </motion.h1>

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.1 }}
            className="text-center text-sm text-slate-400 mb-8"
          >
            From{" "}
            <span className="text-white font-medium">{campaign.brand}</span> via{" "}
            <span className="text-[#0ea5e9]">Dobble Tap</span>
          </motion.div>

          {/* Compensation Card */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.4 }}
            className="relative mb-8"
          >
            <div className="absolute inset-0 bg-gradient-to-r from-[#0ea5e9]/10 via-purple-500/10 to-pink-500/10 rounded-2xl blur-xl" />
            <div className="relative bg-[#0D0D0D] border border-white/[0.08] rounded-2xl p-8 sm:p-12">
              <div className="text-center">
                <div className="text-xs text-slate-500 uppercase tracking-widest mb-3">
                  Compensation
                </div>
                <div className="text-7xl sm:text-8xl font-bold text-white mb-2 tracking-tight">
                  {formatCurrency(amount, currency)}
                </div>
                <div className="text-sm text-slate-400">
                  Per task · Payment after verification
                </div>
                <div className="mt-3 inline-flex items-center px-2.5 py-1 rounded-lg bg-white/[0.06] border border-white/[0.08] text-xs font-medium text-slate-300 capitalize">
                  {activityLabel}
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </div>

      {/* Content Section */}
      <div className="flex-1 max-w-2xl mx-auto w-full px-4 sm:px-6 py-8 sm:py-12">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.6 }}
          className="mb-8"
        >
          <div className="flex items-center gap-2 mb-4">
            <div className="w-1 h-4 bg-[#0ea5e9] rounded-full" />
            <h2 className="text-sm font-semibold text-white uppercase tracking-widest">
              Campaign brief
            </h2>
          </div>

          <div className="space-y-3">
            {deliverables.map((item, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.7 + index * 0.1 }}
                className="flex gap-4 bg-[#0D0D0D] border border-white/[0.08] rounded-xl p-4 hover:border-white/[0.12] transition-all"
              >
                <div className="flex-shrink-0 w-6 h-6 rounded-md bg-[#0ea5e9]/10 border border-[#0ea5e9]/20 flex items-center justify-center mt-0.5">
                  <Check className="w-3 h-3 text-[#0ea5e9]" />
                </div>
                <p className="text-sm text-slate-300 leading-relaxed">{item}</p>
              </motion.div>
            ))}
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 1.1 }}
          className="space-y-3"
        >
          <Button
            variant="primary"
            onClick={() => onAccept(amount)}
          >
            <span className="flex items-center justify-center gap-2">
              <Check className="w-4 h-4" />
              <span>Accept {formatCurrency(amount, currency)}</span>
            </span>
          </Button>

          <Button variant="outline" onClick={onDecline}>
            Decline
          </Button>
        </motion.div>

        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1.2 }}
          className="mt-8 text-center text-xs text-slate-500"
        >
          By accepting, you agree to complete the task and submit proof for
          verification
        </motion.div>
      </div>
    </motion.div>
  );
}
