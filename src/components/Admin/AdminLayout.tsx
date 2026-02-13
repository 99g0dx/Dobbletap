import React, { useState, useEffect } from "react";
import {
  Users,
  LayoutDashboard,
  Menu,
  X,
  LogOut,
  ChevronLeft,
  Shield,
  Megaphone,
  UserPlus,
  BarChart3,
  Settings,
  ExternalLink,
  Wallet,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import logo from "figma:asset/fcad7446971be733d3427a6b22f8f64253529daf.png";

interface NavItemData {
  id: string;
  label: string;
  icon: React.ElementType;
  path: string;
}

interface NavGroup {
  label: string;
  items: NavItemData[];
}

interface AdminLayoutProps {
  children: React.ReactNode;
  currentPath: string;
  onNavigate: (path: string) => void;
  adminEmail?: string;
  onLogout?: () => void;
}

const navGroups: NavGroup[] = [
  {
    label: "Main",
    items: [
      {
        id: "dashboard",
        label: "Dashboard",
        icon: LayoutDashboard,
        path: "/admin",
      },
      { id: "users", label: "Users", icon: Users, path: "/admin/users" },
      {
        id: "campaigns",
        label: "Campaigns",
        icon: Megaphone,
        path: "/admin/campaigns",
      },
      {
        id: "referrals",
        label: "Referrals",
        icon: UserPlus,
        path: "/admin/referrals",
      },
      {
        id: "withdrawals",
        label: "Withdrawals",
        icon: Wallet,
        path: "/admin/withdrawals",
      },
    ],
  },
  {
    label: "Insights",
    items: [
      {
        id: "analytics",
        label: "Analytics",
        icon: BarChart3,
        path: "/admin/analytics",
      },
    ],
  },
];

const bottomItems: NavItemData[] = [
  {
    id: "settings",
    label: "Settings",
    icon: Settings,
    path: "/admin/settings",
  },
  { id: "creator", label: "Creator App", icon: ExternalLink, path: "/app" },
];

export const AdminLayout: React.FC<AdminLayoutProps> = ({
  children,
  currentPath,
  onNavigate,
  adminEmail,
  onLogout,
}) => {
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const checkMobile = () => {
      const mobile = window.innerWidth < 1024;
      setIsMobile(mobile);
      if (mobile) {
        setIsSidebarOpen(false);
      } else {
        setIsSidebarOpen(true);
        setIsMobileOpen(false);
      }
    };
    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  const isExpanded = isSidebarOpen || isMobile;
  const collapsed = !isSidebarOpen && !isMobile;

  const isItemActive = (path: string) => {
    if (path === "/admin") return currentPath === "/admin";
    return currentPath.startsWith(path);
  };

  const NavItem = ({
    item,
    isCollapsed = false,
  }: {
    item: NavItemData;
    isCollapsed?: boolean;
  }) => {
    const isActive = isItemActive(item.path);
    const Icon = item.icon;

    return (
      <motion.button
        onClick={() => {
          onNavigate(item.path);
          if (isMobile) setIsMobileOpen(false);
        }}
        whileTap={{ scale: 0.98 }}
        title={isCollapsed ? item.label : undefined}
        className={`w-full flex items-center gap-3 px-3.5 py-2 rounded-lg transition-colors duration-200 relative ${
          isActive ? "text-white" : "text-zinc-500 hover:text-zinc-300"
        } ${isCollapsed ? "justify-center px-0" : ""}`}
      >
        {isActive && (
          <motion.div
            layoutId="activeNavIndicator"
            className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 rounded-r-full bg-blue-500"
            transition={{ type: "spring", stiffness: 500, damping: 30 }}
          />
        )}
        <Icon size={18} className="flex-shrink-0" />
        {!isCollapsed && (
          <span
            className={`text-sm whitespace-nowrap ${
              isActive ? "font-medium" : "font-normal"
            }`}
          >
            {item.label}
          </span>
        )}
      </motion.button>
    );
  };

  const displayName = adminEmail?.split("@")[0] || "Admin";
  const initial = displayName[0]?.toUpperCase() || "A";

  const getPageTitle = (path: string): string => {
    if (path === "/admin" || path === "/admin/") return "Dashboard";
    if (path.startsWith("/admin/users")) return "Users";
    if (path.startsWith("/admin/withdrawals")) return "Withdrawals";
    if (path.startsWith("/admin/analytics")) return "Analytics";
    if (path.startsWith("/admin/referrals")) return "Referrals";
    if (path.startsWith("/admin/campaigns")) return "Campaigns";
    if (path.startsWith("/admin/settings")) return "Settings";
    return "Admin";
  };

  return (
    <div className="flex h-screen bg-black text-white overflow-hidden font-sans">
      {/* Mobile Backdrop */}
      <AnimatePresence>
        {isMobileOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.12 }}
            onClick={() => setIsMobileOpen(false)}
            className="fixed inset-0 bg-black/70 z-[100] lg:hidden"
          />
        )}
      </AnimatePresence>

      {/* Sidebar - always fixed so it fills full viewport height */}
      <motion.aside
        initial={false}
        animate={{
          width: isMobile ? 300 : isSidebarOpen ? 260 : 80,
          x: isMobile ? (isMobileOpen ? 0 : -300) : 0,
        }}
        transition={{ duration: 0.15, ease: "easeOut" }}
        style={{ backgroundColor: "#000000" }}
        className="fixed inset-y-0 left-0 h-full min-h-screen border-r border-white/[0.08] flex flex-col z-[110]"
      >
        {/* Header */}
        <div className="h-16 flex items-center px-5 border-b border-white/[0.06] flex-shrink-0 justify-between">
          <div className="flex items-center gap-3">
            <img
              src={logo}
              alt="Dttracker"
              className="w-8 h-8 rounded-lg flex-shrink-0"
            />
            {isExpanded && (
              <span className="font-semibold text-sm tracking-tight whitespace-nowrap text-white">
                Admin Console
              </span>
            )}
          </div>
          {isMobile && (
            <button
              onClick={() => setIsMobileOpen(false)}
              className="p-2 text-zinc-500 hover:text-white transition-colors rounded-lg hover:bg-white/5"
            >
              <X size={18} />
            </button>
          )}
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-3 pt-4 pb-4 overflow-y-auto no-scrollbar">
          {navGroups.map((group, groupIndex) => (
            <div key={group.label} className={groupIndex > 0 ? "mt-8" : ""}>
              {isExpanded ? (
                <p className="px-3.5 mb-2.5 text-[11px] font-medium uppercase tracking-wider text-zinc-600">
                  {group.label}
                </p>
              ) : (
                groupIndex > 0 && (
                  <div className="mt-4 mb-3 mx-3 border-t border-white/[0.06]" />
                )
              )}
              <div className="space-y-1.5">
                {group.items.map((item) => (
                  <NavItem key={item.id} item={item} isCollapsed={collapsed} />
                ))}
              </div>
            </div>
          ))}
        </nav>

        {/* Bottom Nav Items */}
        <div className="flex-shrink-0 px-3 pb-2 border-t border-white/[0.06] pt-3">
          <div className="space-y-1.5">
            {bottomItems.map((item) => (
              <NavItem key={item.id} item={item} isCollapsed={collapsed} />
            ))}
          </div>
        </div>

        {/* Admin Profile Section */}
        <div className="flex-shrink-0 border-t border-white/[0.06] p-3">
          {isExpanded ? (
            <div className="px-1 py-1">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-gradient-to-br from-blue-500/20 to-purple-500/20 border border-white/[0.08] flex items-center justify-center flex-shrink-0">
                  <span className="text-xs font-bold text-blue-400">
                    {initial}
                  </span>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[13px] font-semibold text-white truncate">
                    {displayName}
                  </p>
                  <div className="flex items-center gap-1.5">
                    <Shield size={10} className="text-blue-400 flex-shrink-0" />
                    <span className="text-[10px] text-zinc-500 font-medium">
                      Administrator
                    </span>
                  </div>
                </div>
                {onLogout && (
                  <button
                    onClick={onLogout}
                    className="p-2 rounded-lg text-zinc-500 hover:text-red-400 hover:bg-red-500/10 transition-all duration-200"
                    title="Sign out"
                    aria-label="Sign out"
                  >
                    <LogOut size={16} />
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2">
              <div className="w-9 h-9 rounded-full bg-gradient-to-br from-blue-500/20 to-purple-500/20 border border-white/[0.08] flex items-center justify-center">
                <span className="text-xs font-bold text-blue-400">
                  {initial}
                </span>
              </div>
              {onLogout && (
                <button
                  onClick={onLogout}
                  className="p-1.5 rounded-lg text-zinc-600 hover:text-red-400 hover:bg-red-500/10 transition-all duration-200"
                  title="Sign out"
                  aria-label="Sign out"
                >
                  <LogOut size={14} />
                </button>
              )}
            </div>
          )}
        </div>
      </motion.aside>

      {/* Spacer so main content is not hidden behind fixed sidebar */}
      <motion.div
        initial={false}
        animate={{
          width: isMobile ? (isMobileOpen ? 300 : 0) : isSidebarOpen ? 260 : 80,
        }}
        transition={{ duration: 0.15, ease: "easeOut" }}
        className="flex-shrink-0"
        aria-hidden
      />

      {/* Content Area */}
      <main className="flex-1 flex flex-col min-w-0 bg-black min-h-screen">
        <header className="h-16 flex items-center gap-2 px-4 sm:px-6 border-b border-white/[0.06] bg-black flex-shrink-0">
          <button
            type="button"
            onClick={() => {
              if (isMobile) setIsMobileOpen((prev) => !prev);
              else setIsSidebarOpen((prev) => !prev);
            }}
            aria-label={isSidebarOpen ? "Collapse menu" : "Open menu"}
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.06] transition-all flex-shrink-0"
          >
            {isMobile ? (
              <Menu size={20} />
            ) : isSidebarOpen ? (
              <ChevronLeft size={20} />
            ) : (
              <Menu size={20} />
            )}
          </button>
          {isMobile && (
            <span className="text-sm font-medium text-white truncate min-w-0 flex-1">
              {getPageTitle(currentPath)}
            </span>
          )}
        </header>

        <div className="flex-1 overflow-y-auto no-scrollbar">
          <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full">
            {children}
          </div>
        </div>
      </main>

      <style
        dangerouslySetInnerHTML={{
          __html: `
                .no-scrollbar::-webkit-scrollbar { display: none; }
                .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
            `,
        }}
      />
    </div>
  );
};
