import { X, LogOut, LayoutDashboard } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import type { Screen, AccountType } from "../app-types";
import logo from "figma:asset/fcad7446971be733d3427a6b22f8f64253529daf.png";

interface MobileNavProps {
  isOpen: boolean;
  onClose: () => void;
  currentScreen: Screen;
  accountType: AccountType;
  onNavigate: (screen: Screen) => void;
  isAuthenticated: boolean;
  onToggleAuth: () => void;
  role?: string | null;
  onNavigateToAdmin?: () => void;
  pendingRequestsCount?: number;
}

export function MobileNav({
  isOpen,
  onClose,
  isAuthenticated,
  onToggleAuth,
  role,
  onNavigateToAdmin,
}: MobileNavProps) {
  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50"
          />

          {/* Menu Panel */}
          <motion.div
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", damping: 25, stiffness: 300 }}
            className="fixed top-0 right-0 bottom-0 w-[280px] bg-[#0D0D0D] border-l border-white/[0.06] z-50 flex flex-col"
          >
            {/* Header */}
            <div className="flex items-center justify-between p-4 border-b border-white/[0.06]">
              <div className="flex items-center gap-3">
                <img src={logo} alt="Dobble Tap" className="h-7 w-7" />
                <span className="text-sm font-semibold text-white">
                  Account
                </span>
              </div>
              <button
                onClick={onClose}
                className="p-2 text-slate-400 hover:text-white transition-colors"
                aria-label="Close menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Account actions only — main nav is in the bottom bar */}
            <div className="p-4 space-y-2 flex-1">
              {role === "admin" && onNavigateToAdmin && (
                <button
                  onClick={() => {
                    onNavigateToAdmin();
                    onClose();
                  }}
                  className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-blue-600/10 text-blue-400 rounded-lg text-sm font-medium hover:bg-blue-600/20 transition-colors border border-blue-600/20"
                >
                  <LayoutDashboard className="w-5 h-5" />
                  Admin Dashboard
                </button>
              )}
              <button
                onClick={() => {
                  onToggleAuth();
                  onClose();
                }}
                className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-white/[0.05] text-slate-300 rounded-lg text-sm font-medium hover:bg-white/[0.08] transition-colors border border-white/[0.08]"
              >
                <LogOut className="w-5 h-5" />
                {isAuthenticated ? "Sign out" : "Login"}
              </button>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
