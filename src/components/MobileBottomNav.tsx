import {
  Home as HomeIcon,
  Briefcase,
  Wallet as WalletIcon,
  TrendingUp,
  User,
  Users,
  Mail,
} from "lucide-react";
import type { AccountType, Screen } from "../app-types";

interface MobileBottomNavProps {
  currentScreen: Screen;
  accountType: AccountType;
  onNavigate: (screen: Screen) => void;
  pendingRequestsCount?: number;
}

export function MobileBottomNav({
  currentScreen,
  accountType,
  onNavigate,
  pendingRequestsCount = 0,
}: MobileBottomNavProps) {
  const navLabel = (screen: Screen, defaultLabel: string) => {
    if (screen === "home") return "Work Hub";
    if (screen === "campaigns") return "My Work";
    if (screen === "insights") return "My Performance";
    return defaultLabel;
  };
  const navItems: Array<{
    screen: Screen;
    label: string;
    icon: any;
    show: boolean;
  }> = [
    {
      screen: "home",
      label: navLabel("home", "Home"),
      icon: HomeIcon,
      show: true,
    },
    {
      screen: "campaigns",
      label: navLabel("campaigns", "Campaigns"),
      icon: Briefcase,
      show: true,
    },
    {
      screen: "creator-requests",
      label: "Requests",
      icon: Mail,
      show: true,
    },
    { screen: "wallet", label: "Wallet", icon: WalletIcon, show: true },
    {
      screen: "insights",
      label: navLabel("insights", "Insights"),
      icon: TrendingUp,
      show: true,
    },
    { screen: "profile", label: "Profile", icon: User, show: true },
  ];

  const visible = navItems.filter((i) => i.show);

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 bg-[#0A0A0A]/95 backdrop-blur border-t border-white/[0.06]">
      <div className="max-w-7xl mx-auto px-2">
        <div
          className="grid"
          style={{
            gridTemplateColumns: `repeat(${visible.length}, minmax(0, 1fr))`,
          }}
        >
          {visible.map((item) => {
            const Icon = item.icon;
            const isActive = currentScreen === item.screen;
            return (
              <button
                key={item.screen}
                onClick={() => onNavigate(item.screen)}
                className={`py-3 flex flex-col items-center justify-center gap-1 text-xs font-medium transition-colors ${
                  isActive ? "text-white" : "text-slate-400 hover:text-white"
                }`}
              >
                <span className="relative">
                  <Icon
                    className={`w-5 h-5 ${
                      isActive ? "text-white" : "text-slate-500"
                    }`}
                  />
                  {item.screen === "creator-requests" &&
                    pendingRequestsCount > 0 && (
                      <span className="absolute -top-1 -right-2 bg-purple-600 text-white rounded-full px-1.5 py-0.5 text-[10px] leading-none">
                        {pendingRequestsCount}
                      </span>
                    )}
                </span>
                <span>{item.label}</span>
                {isActive && (
                  <span className="mt-1 h-0.5 w-6 bg-white rounded-full" />
                )}
              </button>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
