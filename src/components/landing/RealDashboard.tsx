import React from "react";
import {
  ArrowUpRight,
  ArrowDownRight,
  MoreHorizontal,
  Calendar,
  Eye,
  Heart,
  MessageCircle,
  CheckCircle,
  Clock,
  DollarSign,
} from "lucide-react";

export function RealDashboard() {
  return (
    <div className="relative">
      <div className="bg-[#0a0a0a] rounded-t-2xl border border-white/[0.06] border-b-0 px-4 py-3 flex items-center gap-3">
        <div className="flex gap-2">
          <div className="w-3 h-3 rounded-full bg-white/20" />
          <div className="w-3 h-3 rounded-full bg-white/20" />
          <div className="w-3 h-3 rounded-full bg-white/20" />
        </div>
        <div className="flex-1 bg-[#000000] rounded-md px-3 py-1.5 text-xs text-white/55 font-mono">
          app.dobbletap.co/dashboard
        </div>
      </div>

      <div className="bg-[#000000] rounded-b-2xl border border-white/[0.06] border-t-0 overflow-hidden">
        <div className="border-b border-white/[0.06] px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-6">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-white/10" />
              <span className="font-semibold text-white text-sm">
                Dashboard
              </span>
            </div>
            <nav className="flex gap-4 text-xs">
              <span className="text-white relative">
                Overview
                <div className="absolute -bottom-4 left-0 right-0 h-0.5 bg-white" />
              </span>
              <span className="text-white/55">Campaigns</span>
              <span className="text-white/55">Analytics</span>
            </nav>
          </div>
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-white/10" />
          </div>
        </div>

        <div className="p-6 space-y-6">
          <div className="flex items-start justify-between">
            <div>
              <h2 className="text-2xl font-bold text-white mb-1">
                Welcome back, Chioma 👋
              </h2>
              <p className="text-sm text-white/75">
                Here&apos;s what&apos;s happening with your campaigns today.
              </p>
            </div>
            <div className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[#111111] border border-white/[0.06]">
              <Calendar className="w-4 h-4 text-white/75" />
              <span className="text-xs text-white/75">Last 30 days</span>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 lg:gap-4">
            <div className="bg-[#111111] rounded-xl border border-white/[0.06] p-5 hover:border-white/10 transition-colors">
              <div className="flex items-start justify-between mb-3">
                <div className="p-2 rounded-lg bg-white/5">
                  <DollarSign className="w-4 h-4 text-white" />
                </div>
                <div className="flex items-center gap-1 text-white/55 text-xs">
                  <ArrowUpRight className="w-3 h-3" />
                  <span>+12%</span>
                </div>
              </div>
              <div className="text-2xl font-bold text-[#FF0000] mb-1">
                ₦2,450,000
              </div>
              <div className="text-xs text-white/55">Total Earnings</div>
            </div>

            <div className="bg-[#111111] rounded-xl border border-white/[0.06] p-5 hover:border-white/10 transition-colors">
              <div className="flex items-start justify-between mb-3">
                <div className="p-2 rounded-lg bg-white/5">
                  <CheckCircle className="w-4 h-4 text-white" />
                </div>
                <div className="flex items-center gap-1 text-white/55 text-xs">
                  <ArrowUpRight className="w-3 h-3" />
                  <span>+3</span>
                </div>
              </div>
              <div className="text-2xl font-bold text-white mb-1">24</div>
              <div className="text-xs text-white/55">Completed</div>
            </div>

            <div className="bg-[#111111] rounded-xl border border-white/[0.06] p-5 hover:border-white/10 transition-colors">
              <div className="flex items-start justify-between mb-3">
                <div className="p-2 rounded-lg bg-white/5">
                  <Clock className="w-4 h-4 text-white" />
                </div>
                <span className="text-xs text-white/55">—</span>
              </div>
              <div className="text-2xl font-bold text-white mb-1">6</div>
              <div className="text-xs text-white/55">In Progress</div>
            </div>

            <div className="bg-[#111111] rounded-xl border border-white/[0.06] p-5 hover:border-white/10 transition-colors">
              <div className="flex items-start justify-between mb-3">
                <div className="p-2 rounded-lg bg-white/5">
                  <Eye className="w-4 h-4 text-white" />
                </div>
                <div className="flex items-center gap-1 text-white/55 text-xs">
                  <ArrowDownRight className="w-3 h-3" />
                  <span>-2%</span>
                </div>
              </div>
              <div className="text-2xl font-bold text-white mb-1">847K</div>
              <div className="text-xs text-white/55">Total Reach</div>
            </div>
          </div>

          <div className="bg-[#111111] rounded-xl border border-white/[0.06] overflow-hidden">
            <div className="px-5 py-4 border-b border-white/[0.06] flex items-center justify-between">
              <h3 className="font-semibold text-white text-sm">
                Active Campaigns
              </h3>
              <button
                type="button"
                className="text-xs text-white/75 hover:text-white"
              >
                View all
              </button>
            </div>

            <div className="divide-y divide-white/[0.06]">
              {[
                {
                  brand: "TechFlow Africa",
                  campaign: "Product Launch Campaign",
                  status: "in-progress",
                  deadline: "3 days left",
                  amount: "₦450,000",
                  color: "bg-white/10",
                  engagement: {
                    views: "23.4K",
                    likes: "2.1K",
                    comments: "342",
                  },
                },
                {
                  brand: "StyleHub NG",
                  campaign: "Fashion Week Series",
                  status: "review",
                  deadline: "In review",
                  amount: "₦680,000",
                  color: "bg-white/10",
                  engagement: {
                    views: "45.2K",
                    likes: "4.3K",
                    comments: "891",
                  },
                },
                {
                  brand: "Foodie Lagos",
                  campaign: "Restaurant Partnership",
                  status: "upcoming",
                  deadline: "Starts in 5 days",
                  amount: "₦320,000",
                  color: "bg-white/10",
                  engagement: null,
                },
              ].map((item, i) => (
                <div
                  key={i}
                  className="px-5 py-4 hover:bg-white/[0.02] transition-colors"
                >
                  <div className="flex items-center gap-4">
                    <div
                      className={`w-12 h-12 rounded-xl ${item.color} flex items-center justify-center flex-shrink-0`}
                    >
                      <span className="text-white font-bold text-sm">
                        {item.brand.charAt(0)}
                      </span>
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <h4 className="font-medium text-white text-sm">
                          {item.campaign}
                        </h4>
                        {item.status === "in-progress" && (
                          <span className="flex items-center gap-1 px-2 py-0.5 rounded text-[10px] bg-white/5 text-white/75">
                            <div className="w-1.5 h-1.5 rounded-full bg-[#FF0000]" />
                            In Progress
                          </span>
                        )}
                        {item.status === "review" && (
                          <span className="px-2 py-0.5 rounded text-[10px] bg-white/5 text-white/75">
                            In Review
                          </span>
                        )}
                        {item.status === "upcoming" && (
                          <span className="px-2 py-0.5 rounded text-[10px] bg-white/5 text-white/55">
                            Upcoming
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-4 text-xs text-white/55">
                        <span>{item.brand}</span>
                        <span>•</span>
                        <span>{item.deadline}</span>
                      </div>

                      {item.engagement && (
                        <div className="flex items-center gap-4 mt-2">
                          <div className="flex items-center gap-1.5 text-xs text-white/75">
                            <Eye className="w-3 h-3" />
                            <span>{item.engagement.views}</span>
                          </div>
                          <div className="flex items-center gap-1.5 text-xs text-white/75">
                            <Heart className="w-3 h-3" />
                            <span>{item.engagement.likes}</span>
                          </div>
                          <div className="flex items-center gap-1.5 text-xs text-white/75">
                            <MessageCircle className="w-3 h-3" />
                            <span>{item.engagement.comments}</span>
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="text-right flex-shrink-0">
                      <div className="font-semibold text-[#FF0000] text-sm mb-1">
                        {item.amount}
                      </div>
                      <button
                        type="button"
                        className="p-1 hover:bg-white/5 rounded"
                      >
                        <MoreHorizontal className="w-4 h-4 text-white/55" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-[#111111] rounded-xl border border-white/[0.06] p-5">
            <div className="flex items-center justify-between mb-6">
              <h3 className="font-semibold text-white text-sm">
                Engagement Overview
              </h3>
              <div className="flex gap-4 text-xs">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-white/75" />
                  <span className="text-white/75">Engagement</span>
                </div>
              </div>
            </div>
            <div className="h-32 flex items-end gap-2">
              {[40, 65, 45, 80, 60, 85, 70, 95].map((height, i) => (
                <div key={i} className="flex-1 flex flex-col gap-1">
                  <div
                    className="bg-gradient-to-t from-white/30 to-white/10 rounded-t"
                    style={{ height: `${height}%` }}
                  />
                </div>
              ))}
            </div>
            <div className="flex justify-between mt-3 text-[10px] text-white/55">
              <span>Mon</span>
              <span>Tue</span>
              <span>Wed</span>
              <span>Thu</span>
              <span>Fri</span>
              <span>Sat</span>
              <span>Sun</span>
              <span>Today</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
