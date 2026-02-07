import React, { useState, useEffect } from "react";
import {
  Users,
  LayoutDashboard,
  Menu,
  X,
  Monitor,
  LogOut,
  ChevronLeft,
  Shield,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

interface AdminLayoutProps {
  children: React.ReactNode;
  currentPath: string;
  onNavigate: (path: string) => void;
  adminEmail?: string;
  onLogout?: () => void;
}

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

  const menuItems = [
    {
      id: "dashboard",
      label: "Dashboard",
      icon: LayoutDashboard,
      path: "/admin",
    },
    { id: "users", label: "Users", icon: Users, path: "/admin/users" },
  ];

  const isExpanded = isSidebarOpen || isMobile;

  const NavItem = ({
    item,
    collapsed = false,
  }: {
    item: (typeof menuItems)[0];
    collapsed?: boolean;
  }) => {
    const isActive = currentPath === item.path;
    const Icon = item.icon;

    return (
      <motion.button
        onClick={() => {
          onNavigate(item.path);
          if (isMobile) setIsMobileOpen(false);
        }}
        whileTap={{ scale: 0.98 }}
        className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl transition-all duration-200 group relative ${
          isActive
            ? "bg-white/[0.08] text-white"
            : "text-slate-500 hover:text-slate-200 hover:bg-white/[0.04]"
        } ${collapsed ? "justify-center px-0" : ""}`}
      >
        {isActive && (
          <motion.div
            layoutId="activeNavIndicator"
            className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 rounded-r-full bg-blue-500"
            transition={{ type: "spring", stiffness: 500, damping: 30 }}
          />
        )}
        <div
          className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 transition-colors ${
            isActive
              ? "bg-blue-500/15 text-blue-400"
              : "bg-white/[0.04] text-slate-500 group-hover:text-slate-300 group-hover:bg-white/[0.06]"
          }`}
        >
          <Icon size={18} />
        </div>
        {!collapsed && (
          <span
            className={`text-[13px] whitespace-nowrap ${
              isActive ? "font-semibold" : "font-medium"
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
    <div className="flex h-screen bg-[#050505] text-white overflow-hidden font-sans">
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

      {/* Sidebar */}
      <motion.aside
        initial={false}
        animate={{
          width: isMobile ? 300 : isSidebarOpen ? 260 : 80,
          x: isMobile ? (isMobileOpen ? 0 : -300) : 0,
        }}
        transition={{ duration: 0.15, ease: "easeOut" }}
        className="fixed lg:relative inset-y-0 left-0 bg-[#0A0A0A] border-r border-white/[0.08] flex flex-col z-[110]"
      >
        {/* Header */}
        <div className="h-[72px] flex items-center px-5 border-b border-white/[0.06] flex-shrink-0 justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-gradient-to-br from-blue-500 to-blue-700 rounded-xl flex items-center justify-center flex-shrink-0 shadow-lg shadow-blue-600/20">
              <span className="font-bold text-white text-xs">DT</span>
            </div>
            {isExpanded && (
              <div className="flex flex-col">
                <span className="font-bold text-[15px] tracking-tight whitespace-nowrap text-white/90">
                  Admin Console
                </span>
                <span className="text-[10px] text-slate-500 font-medium tracking-wide uppercase">
                  Dobble Tap
                </span>
              </div>
            )}
          </div>
          {isMobile && (
            <button
              onClick={() => setIsMobileOpen(false)}
              className="p-2 text-slate-500 hover:text-white transition-colors rounded-lg hover:bg-white/5"
            >
              <X size={18} />
            </button>
          )}
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-3 pt-6 pb-4 overflow-y-auto no-scrollbar">
          {isExpanded && (
            <p className="px-3.5 mb-3 text-[10px] font-semibold uppercase tracking-widest text-slate-600">
              Navigation
            </p>
          )}

          <div className="space-y-1">
            {menuItems.map((item) => (
              <NavItem
                key={item.id}
                item={item}
                collapsed={!isSidebarOpen && !isMobile}
              />
            ))}
          </div>

          {isExpanded ? (
            <p className="px-3.5 mt-8 mb-3 text-[10px] font-semibold uppercase tracking-widest text-slate-600">
              Quick Links
            </p>
          ) : (
            <div className="mt-6 mb-2 mx-3 border-t border-white/[0.06]" />
          )}

          <div className="space-y-1">
            <NavItem
              item={{
                id: "creator",
                label: "Creator App",
                icon: Monitor,
                path: "/app",
              }}
              collapsed={!isSidebarOpen && !isMobile}
            />
          </div>
        </nav>

        {/* Admin Profile Section */}
        <div className="flex-shrink-0 border-t border-white/[0.06] p-3">
          {isExpanded ? (
            <div className="rounded-xl bg-white/[0.03] p-3">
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
                    <span className="text-[10px] text-slate-500 font-medium">
                      Administrator
                    </span>
                  </div>
                </div>
                {onLogout && (
                  <button
                    onClick={onLogout}
                    className="p-2 rounded-lg text-slate-500 hover:text-red-400 hover:bg-red-500/10 transition-all duration-200"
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
                  className="p-1.5 rounded-lg text-slate-600 hover:text-red-400 hover:bg-red-500/10 transition-all duration-200"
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

      {/* Content Area */}
      <main className="flex-1 flex flex-col min-w-0 bg-[#050505]">
        <header className="h-[72px] flex items-center px-6 border-b border-white/[0.06] bg-[#0A0A0A]/50 backdrop-blur-sm flex-shrink-0 z-50">
          <button
            type="button"
            onClick={() => {
              if (isMobile) setIsMobileOpen((prev) => !prev);
              else setIsSidebarOpen((prev) => !prev);
            }}
            aria-label={
              isMobileOpen || (!isSidebarOpen && !isMobile)
                ? "Close menu"
                : "Open menu"
            }
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.06] transition-all"
          >
            {isMobile ? (
              <Menu size={20} />
            ) : isSidebarOpen ? (
              <ChevronLeft size={20} />
            ) : (
              <Menu size={20} />
            )}
          </button>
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
