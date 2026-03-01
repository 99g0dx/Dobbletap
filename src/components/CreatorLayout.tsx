"use client";

import React, { useState, useEffect, useCallback } from "react";
import { Menu, X, ChevronLeft, LayoutDashboard, Wallet, User, BarChart3, Inbox, Bell, LogOut } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import type { Screen } from "../app-types";
import logo from "figma:asset/fcad7446971be733d3427a6b22f8f64253529daf.png";

const SIDEBAR_WIDTH_EXPANDED = 260;
const SIDEBAR_WIDTH_COLLAPSED = 80;
const SIDEBAR_WIDTH_MOBILE = 300;
const BREAKPOINT = 1024;

interface NavItem {
  screen: Screen;
  label: string;
  icon: React.ElementType;
}

const NAV_ITEMS: NavItem[] = [
  { screen: "home", label: "Home", icon: LayoutDashboard },
  { screen: "campaigns", label: "Campaigns", icon: Inbox },
  { screen: "wallet", label: "Wallet", icon: Wallet },
  { screen: "activity", label: "Activity", icon: Bell },
  { screen: "insights", label: "Insights", icon: BarChart3 },
  { screen: "creator-requests", label: "Requests", icon: Inbox },
  { screen: "profile", label: "Profile", icon: User },
];

interface CreatorLayoutProps {
  currentScreen: Screen;
  onNavigate: (screen: Screen) => void;
  children: React.ReactNode;
  /** Right slot in app header (e.g. notifications) */
  headerRight?: React.ReactNode;
  onLogout?: () => void;
  onNavigateToAdmin?: () => void;
  canAccessAdminView?: boolean;
}

export function CreatorLayout({
  currentScreen,
  onNavigate,
  children,
  headerRight,
  onLogout,
  onNavigateToAdmin,
  canAccessAdminView,
}: CreatorLayoutProps) {
  const [isMobile, setIsMobile] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [sidebarExpanded, setSidebarExpanded] = useState(true);

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < BREAKPOINT);
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  const toggleSidebar = useCallback(() => {
    if (isMobile) setMobileOpen((p) => !p);
    else setSidebarExpanded((p) => !p);
  }, [isMobile]);

  const sidebarWidth = isMobile ? SIDEBAR_WIDTH_MOBILE : sidebarExpanded ? SIDEBAR_WIDTH_EXPANDED : SIDEBAR_WIDTH_COLLAPSED;
  const isExpanded = isMobile ? mobileOpen : sidebarExpanded;

  const handleNav = useCallback(
    (screen: Screen) => {
      onNavigate(screen);
      if (isMobile) setMobileOpen(false);
    },
    [onNavigate, isMobile]
  );

  return (
    <div className="flex min-h-screen bg-[#0A0A0A] text-white">
      {/* Backdrop (mobile only) */}
      <AnimatePresence>
        {isMobile && mobileOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.12 }}
            onClick={() => setMobileOpen(false)}
            className="fixed inset-0 bg-black/70 z-[100] lg:hidden"
            aria-hidden
          />
        )}
      </AnimatePresence>

      {/* Sidebar */}
      <motion.aside
        initial={false}
        animate={{
          width: sidebarWidth,
          x: isMobile ? (mobileOpen ? 0 : -SIDEBAR_WIDTH_MOBILE) : 0,
        }}
        transition={{ duration: 0.2, ease: "easeOut" }}
        className="fixed inset-y-0 left-0 z-[110] flex flex-col bg-[#0A0A0A] border-r border-white/[0.08]"
      >
        <div className="h-14 flex items-center px-4 border-b border-white/[0.06] flex-shrink-0 justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <img src={logo} alt="Dobbletap" className="w-8 h-8 rounded-lg flex-shrink-0" />
            {isExpanded && (
              <span className="font-semibold text-sm tracking-tight text-white truncate">Dobbletap</span>
            )}
          </div>
          {isMobile ? (
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close menu"
              className="p-2 text-zinc-500 hover:text-white transition-colors rounded-lg hover:bg-white/5 flex-shrink-0"
            >
              <X size={18} />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setSidebarExpanded((p) => !p)}
              aria-label={sidebarExpanded ? "Collapse sidebar" : "Expand sidebar"}
              className="p-2 text-zinc-500 hover:text-white transition-colors rounded-lg hover:bg-white/5 flex-shrink-0"
            >
              {sidebarExpanded ? <ChevronLeft size={18} /> : <Menu size={18} />}
            </button>
          )}
        </div>

        <nav className="flex-1 px-3 pt-4 pb-4 overflow-y-auto no-scrollbar">
          <div className="space-y-1.5">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = currentScreen === item.screen;
              return (
                <button
                  key={item.screen}
                  type="button"
                  onClick={() => handleNav(item.screen)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg transition-colors duration-200 text-left min-h-[44px] ${
                    active ? "text-white bg-white/[0.08]" : "text-zinc-500 hover:text-zinc-300 hover:bg-white/[0.04]"
                  } ${!isExpanded ? "justify-center px-0" : ""}`}
                >
                  <Icon size={20} className="flex-shrink-0" />
                  {isExpanded && <span className="text-sm font-medium truncate">{item.label}</span>}
                </button>
              );
            })}
          </div>
        </nav>

        <div className="flex-shrink-0 border-t border-white/[0.06] p-3 space-y-1.5">
          {canAccessAdminView && onNavigateToAdmin && (
            <button
              type="button"
              onClick={() => {
                onNavigateToAdmin();
                if (isMobile) setMobileOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-blue-400 hover:bg-blue-500/10 transition-colors min-h-[44px] ${!isExpanded ? "justify-center px-0" : ""}`}
            >
              <LayoutDashboard size={20} className="flex-shrink-0" />
              {isExpanded && <span className="text-sm font-medium">Admin</span>}
            </button>
          )}
          {onLogout && (
            <button
              type="button"
              onClick={() => {
                onLogout();
                if (isMobile) setMobileOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-zinc-500 hover:text-white hover:bg-white/[0.04] transition-colors min-h-[44px] ${!isExpanded ? "justify-center px-0" : ""}`}
            >
              <LogOut size={20} className="flex-shrink-0" />
              {isExpanded && <span className="text-sm font-medium">Sign out</span>}
            </button>
          )}
        </div>
      </motion.aside>

      {/* Spacer for main content (desktop) */}
      <motion.div
        initial={false}
        animate={{ width: isMobile ? 0 : sidebarWidth }}
        transition={{ duration: 0.2, ease: "easeOut" }}
        className="flex-shrink-0"
        aria-hidden
      />

      {/* Main: app header + content */}
      <div className="flex-1 flex flex-col min-w-0 min-h-screen">
        {/* App header (spec: hamburger left, logo center, right slot) */}
        <header className="relative h-14 flex-shrink-0 flex items-center justify-between px-4 border-b border-white/[0.08] bg-[#0A0A0A]">
          <button
            type="button"
            onClick={toggleSidebar}
            aria-label={isMobile ? (mobileOpen ? "Close menu" : "Open menu") : sidebarExpanded ? "Collapse sidebar" : "Expand sidebar"}
            className="flex items-center justify-center w-10 h-10 rounded-lg text-[rgb(245,245,245)] hover:text-white hover:bg-white/[0.06] transition-colors flex-shrink-0"
          >
            <Menu size={22} />
          </button>
          <div className="absolute left-1/2 -translate-x-1/2 flex items-center gap-2 pointer-events-none">
            <img src={logo} alt="Dobbletap" className="w-8 h-8 rounded-lg flex-shrink-0" />
            <span className="font-semibold text-sm tracking-tight text-white whitespace-nowrap">Dobbletap</span>
          </div>
          <div className="min-w-[44px] h-10 flex items-center justify-end flex-shrink-0">
            {headerRight ?? <div className="w-10 h-10" aria-hidden />}
          </div>
        </header>

        {/* Content area */}
        <main className="flex-1 overflow-y-auto no-scrollbar">
          <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full">
            {children}
          </div>
        </main>
      </div>

      <style
        dangerouslySetInnerHTML={{
          __html: ".no-scrollbar::-webkit-scrollbar{display:none}.no-scrollbar{-ms-overflow-style:none;scrollbar-width:none}",
        }}
      />
    </div>
  );
}
