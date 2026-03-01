import React, { useState, useEffect, useCallback, useRef, useLayoutEffect } from "react";
import {
  Users,
  LayoutDashboard,
  Menu,
  LogOut,
  Shield,
  Megaphone,
  UserPlus,
  BarChart3,
  Settings,
  ExternalLink,
  Wallet,
} from "lucide-react";
import { Link } from "react-router-dom";
import { motion } from "motion/react";
import { useQueryClient } from "@tanstack/react-query";
import { adminKeys } from "../../hooks/useAdminData";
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
  const queryClient = useQueryClient();
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(
    () => typeof window !== "undefined" && window.innerWidth < 1024,
  );

  // Prefetch data when hovering over nav items for instant page loads.
  // We only refetch queries that are already in cache (have been visited before).
  // This avoids seeding cache with null values for unvisited pages.
  const prefetchForPath = useCallback(
    (path: string) => {
      const refetchIfCached = (queryKey: readonly unknown[]) => {
        const state = queryClient.getQueryState(queryKey);
        if (state?.data !== undefined) {
          queryClient.invalidateQueries({ queryKey, refetchType: "none" });
          queryClient.refetchQueries({ queryKey, type: "inactive" });
        }
      };

      if (path === "/admin") {
        refetchIfCached(adminKeys.stats());
        refetchIfCached(adminKeys.metrics());
      } else if (path === "/admin/users") {
        refetchIfCached(adminKeys.users(0));
      } else if (path === "/admin/referrals") {
        refetchIfCached(adminKeys.referrals());
      } else if (path === "/admin/withdrawals") {
        refetchIfCached(adminKeys.withdrawals());
      } else if (path === "/admin/analytics") {
        refetchIfCached(adminKeys.analytics());
      } else if (path === "/admin/settings") {
        refetchIfCached(adminKeys.settings());
      }
    },
    [queryClient],
  );

  useEffect(() => {
    const checkMobile = () => {
      if (document.visibilityState !== "visible") return;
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
    document.addEventListener("visibilitychange", checkMobile);
    return () => {
      window.removeEventListener("resize", checkMobile);
      document.removeEventListener("visibilitychange", checkMobile);
    };
  }, []);

  const isExpanded = isSidebarOpen || isMobile;
  const collapsed = !isSidebarOpen && !isMobile;

  const navRef = useRef<HTMLElement | null>(null);
  const bottomNavRef = useRef<HTMLDivElement | null>(null);
  const activeItemRef = useRef<HTMLButtonElement | null>(null);
  const [indicatorTop, setIndicatorTop] = useState(0);
  const [indicatorSection, setIndicatorSection] = useState<"main" | "bottom">("main");

  useLayoutEffect(() => {
    const el = activeItemRef.current;
    if (!el) return;
    const container = indicatorSection === "main" ? navRef.current : bottomNavRef.current;
    if (!container) return;
    const cr = container.getBoundingClientRect();
    const er = el.getBoundingClientRect();
    const scrollTop = "scrollTop" in container ? (container as HTMLElement).scrollTop : 0;
    const top = er.top - cr.top + scrollTop + er.height / 2 - 10;
    setIndicatorTop(Math.max(0, top));
  }, [currentPath, indicatorSection, collapsed]);

  const setActiveItemRef = useCallback((section: "main" | "bottom", el: HTMLButtonElement | null) => {
    activeItemRef.current = el;
    if (el) setIndicatorSection(section);
  }, []);

  const isItemActive = (path: string) => {
    if (path === "/admin") return currentPath === "/admin";
    return currentPath.startsWith(path);
  };

  const getPageTitle = (path: string): string => {
    if (path === "/admin" || path === "/admin/") return "Platform Overview";
    if (path.startsWith("/admin/users")) return "Manage Users";
    if (path.startsWith("/admin/withdrawals")) return "Withdrawals";
    if (path.startsWith("/admin/analytics")) return "Platform Analytics";
    if (path.startsWith("/admin/referrals")) return "Referrals";
    if (path.startsWith("/admin/campaigns")) return "Campaigns";
    if (path.startsWith("/admin/settings")) return "Platform Settings";
    return "Admin";
  };

  const getPageSubtitle = (path: string): string => {
    if (path === "/admin" || path === "/admin/") return "Welcome back, Admin. Here's what's happening today.";
    if (path.startsWith("/admin/users")) return "Ban, delete, or force logout for registered accounts. Search and paginate below.";
    if (path.startsWith("/admin/campaigns")) return "Manage contests, SM panel activations, and request campaigns.";
    if (path.startsWith("/admin/referrals")) return "Platform-wide referral stats and list.";
    if (path.startsWith("/admin/withdrawals")) return "Manage payout mode and pending withdrawal requests.";
    if (path.startsWith("/admin/analytics")) return "Platform-wide metrics: accounts, campaigns, engagement, and money.";
    if (path.startsWith("/admin/settings")) return "Configure platform fees, API credentials, and security settings.";
    return "";
  };

  const NavItem = ({
    item,
    isCollapsed = false,
    section,
    onActiveRef,
  }: {
    item: NavItemData;
    isCollapsed?: boolean;
    section: "main" | "bottom";
    onActiveRef?: (section: "main" | "bottom", el: HTMLButtonElement | null) => void;
  }) => {
    const isActive = isItemActive(item.path);
    const Icon = item.icon;
    const isExternalPath = item.path.startsWith("/app");

    const sharedClassName = `w-full flex items-center gap-3 px-3.5 py-2 rounded-lg transition-colors duration-200 relative ${
      isActive ? "text-white" : "text-zinc-500 hover:text-zinc-300"
    } ${isCollapsed ? "justify-center px-0" : ""}`;

    if (isExternalPath) {
      return (
        <Link
          to={item.path}
          onClick={() => isMobile && setIsMobileOpen(false)}
          onMouseEnter={() => prefetchForPath(item.path)}
          title={isCollapsed ? item.label : undefined}
          className={sharedClassName}
        >
          <Icon size={18} className="flex-shrink-0" />
          {!isCollapsed && (
            <span className="text-sm whitespace-nowrap font-normal">
              {item.label}
            </span>
          )}
        </Link>
      );
    }

    return (
      <motion.button
        ref={(el) => {
          if (isActive && onActiveRef) onActiveRef(section, el);
        }}
        onClick={() => {
          onNavigate(item.path);
          if (isMobile) setIsMobileOpen(false);
        }}
        onMouseEnter={() => prefetchForPath(item.path)}
        whileTap={{ scale: 0.98 }}
        title={isCollapsed ? item.label : undefined}
        className={sharedClassName}
      >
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

  return (
    <div className="flex h-screen bg-black text-white overflow-hidden font-sans">
      {/* Sidebar - always fixed so it fills full viewport height */}
      <motion.aside
        initial={false}
        animate={{
          width: isMobile ? 280 : isSidebarOpen ? 260 : 80,
          x: isMobile ? (isMobileOpen ? 0 : -280) : 0,
        }}
        transition={{ duration: 0.15, ease: "easeOut" }}
        style={{ backgroundColor: "#000000" }}
        className="fixed inset-y-0 left-0 h-full min-h-screen border-r border-white/[0.08] flex flex-col z-[110]"
      >
        {/* Sidebar header: logo + title; click toggles sidebar (expand/collapse or open/close overlay). */}
        <div
          className={`h-16 flex border-b border-white/[0.06] flex-shrink-0 ${
            collapsed
              ? "flex-col items-center justify-center px-0 py-2"
              : "flex-row items-center px-3"
          }`}
        >
          <button
            type="button"
            onClick={() =>
              isMobile
                ? setIsMobileOpen((p) => !p)
                : setIsSidebarOpen((p) => !p)
            }
            aria-label={
              isMobile
                ? isMobileOpen
                  ? "Close menu"
                  : "Open menu"
                : isSidebarOpen
                  ? "Collapse sidebar"
                  : "Expand sidebar"
            }
            className={`flex items-center rounded-lg transition-colors text-left outline-none focus-visible:ring-2 focus-visible:ring-white/20 ${
              collapsed
                ? "min-h-[44px] min-w-[44px] justify-center p-2 hover:bg-white/5"
                : "min-h-[44px] gap-3 rounded-lg px-2 py-2 hover:bg-white/5 min-w-0"
            }`}
          >
            <img
              src={logo}
              alt="Dobbletap"
              className="w-8 h-8 rounded-lg flex-shrink-0"
            />
            {isExpanded && (
              <span className="font-semibold text-sm tracking-tight whitespace-nowrap text-white truncate">
                Admin Console
              </span>
            )}
          </button>
        </div>

        {/* Navigation */}
        <nav
          ref={navRef}
          className="flex-1 px-3 pt-4 pb-4 overflow-y-auto no-scrollbar relative"
        >
          {indicatorSection === "main" && (
            <motion.div
              layout={false}
              initial={false}
              animate={{ top: indicatorTop }}
              transition={{ type: "tween", duration: 0.2, ease: "easeOut" }}
              className="absolute left-0 w-[3px] h-5 rounded-r-full bg-[rgb(245,245,245)] pointer-events-none"
              style={{ boxShadow: "0 4px 12px rgba(0,0,0,0.15)" }}
            />
          )}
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
                  <NavItem
                    key={item.id}
                    item={item}
                    isCollapsed={collapsed}
                    section="main"
                    onActiveRef={setActiveItemRef}
                  />
                ))}
              </div>
            </div>
          ))}
        </nav>

        {/* Bottom Nav Items */}
        <div
          ref={bottomNavRef}
          className="flex-shrink-0 px-3 pb-2 border-t border-white/[0.06] pt-3 relative"
        >
          {indicatorSection === "bottom" && (
            <motion.div
              layout={false}
              initial={false}
              animate={{ top: indicatorTop }}
              transition={{ type: "tween", duration: 0.2, ease: "easeOut" }}
              className="absolute left-0 w-[3px] h-5 rounded-r-full bg-[rgb(245,245,245)] pointer-events-none"
              style={{ boxShadow: "0 4px 12px rgba(0,0,0,0.15)" }}
            />
          )}
          <div className="space-y-1.5">
            {bottomItems.map((item) => (
              <NavItem
                key={item.id}
                item={item}
                isCollapsed={collapsed}
                section="bottom"
                onActiveRef={setActiveItemRef}
              />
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

      {/* Mobile: backdrop when drawer is open (blur overlay, tap to close) */}
      {isMobile && isMobileOpen && (
        <button
          type="button"
          aria-label="Close menu"
          onClick={() => setIsMobileOpen(false)}
          className="fixed inset-0 z-[105] bg-black/60 backdrop-blur-sm lg:hidden"
        />
      )}

      {/* Spacer: 0 on mobile (sidebar overlays); on desktop matches sidebar width */}
      <motion.div
        initial={false}
        animate={{
          width: isMobile ? 0 : isSidebarOpen ? 260 : 80,
        }}
        transition={{ duration: 0.15, ease: "easeOut" }}
        className="flex-shrink-0 min-w-0"
        aria-hidden
      />

      {/* Content Area - full width on mobile (no aside space), with spacer on desktop */}
      <main className="flex-1 flex flex-col min-w-0 bg-black min-h-screen">
        {/* App header: hamburger + page title; mobile only, content flex-start */}
        <header
          className="min-h-14 py-3 flex-shrink-0 flex items-center justify-start px-4 border-b bg-black lg:hidden"
          style={{
            color: "rgba(245, 245, 245, 1)",
            borderColor: "rgba(255, 255, 255, 1)",
            borderImage: "none",
            boxShadow: "0px 4px 12px 0px rgba(0, 0, 0, 0.15)",
          }}
        >
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => (isMobile ? setIsMobileOpen((p) => !p) : setIsSidebarOpen((p) => !p))}
              aria-label={isMobile ? (isMobileOpen ? "Close menu" : "Open menu") : isSidebarOpen ? "Collapse sidebar" : "Expand sidebar"}
              className="flex items-center justify-center w-10 h-10 rounded-lg text-inherit hover:text-white hover:bg-white/[0.06] transition-colors flex-shrink-0"
            >
              <Menu size={22} />
            </button>
            <div className="min-w-0 flex-1 flex flex-col gap-0.5">
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight truncate text-inherit">
                {getPageTitle(currentPath)}
              </h1>
              {getPageSubtitle(currentPath) && (
                <p className="text-sm text-white/40 break-words line-clamp-2">
                  {getPageSubtitle(currentPath)}
                </p>
              )}
            </div>
          </div>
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
