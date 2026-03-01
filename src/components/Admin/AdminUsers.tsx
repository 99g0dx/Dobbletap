import React, { useState, useMemo, useCallback } from "react";
import {
  Search,
  ChevronLeft,
  ChevronRight,
  Users,
  ShieldBan,
  LogOut,
  Trash2,
} from "lucide-react";
import { motion } from "motion/react";
import { toast } from "sonner";
import {
  useAdminUsers,
  adminFetch,
  type AdminUserRow,
} from "../../hooks/useAdminData";
import { PageHeader } from "./PageHeader";
import { TableRowSkeleton } from "./AdminSkeletons";

const PAGE_SIZE = 20;

const TYPE_BADGE_STYLES: Record<string, string> = {
  creator: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
  agency: "bg-purple-500/10 text-purple-400 border-purple-500/20",
  brand: "bg-amber-500/10 text-amber-400 border-amber-500/20",
};
const typeBadge = (type: string | null) =>
  TYPE_BADGE_STYLES[type || "creator"] || TYPE_BADGE_STYLES.creator;

const STATUS_BADGE_STYLES: Record<string, string> = {
  active: "bg-emerald-500/10 text-emerald-300 border-emerald-500/30",
  banned: "bg-red-500/10 text-red-300 border-red-500/30",
};
const statusBadge = (status: string | null) =>
  STATUS_BADGE_STYLES[status ?? "active"] ||
  "bg-white/5 text-[rgb(245,245,245)]/60 border-white/10";

const fadeUp = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.25 },
};

export const AdminUsers: React.FC = () => {
  const [searchTerm, setSearchTerm] = useState("");
  const [page, setPage] = useState(0);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const { data: adminUsersRaw, isLoading, refetch } = useAdminUsers();
  const adminUsers = adminUsersRaw ?? [];

  const filteredUsers = useMemo(
    () =>
      adminUsers.filter(
        (u) =>
          u.full_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
          u.brand_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
          u.email?.toLowerCase().includes(searchTerm.toLowerCase())
      ),
    [adminUsers, searchTerm]
  );

  const totalPages = Math.max(1, Math.ceil(filteredUsers.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages - 1);
  const paginatedUsers = useMemo(
    () =>
      filteredUsers.slice(
        currentPage * PAGE_SIZE,
        (currentPage + 1) * PAGE_SIZE
      ),
    [filteredUsers, currentPage]
  );

  const runUserAction = useCallback(
    async (path: string, method: RequestInit["method"]) => {
      await adminFetch(`/admin/users/${path}`, { method });
    },
    []
  );

  const handleToggleBan = useCallback(
    async (user: AdminUserRow) => {
      if (!user.user_id) return;
      setActionLoading(user.user_id);
      try {
        const action = user.status === "banned" ? "unban" : "ban";
        await runUserAction(`${user.user_id}/${action}`, "POST");
        toast.success(
          `${user.email ?? user.full_name ?? "User"} ${action === "ban" ? "banned" : "reinstated"}`
        );
        refetch();
      } catch (err) {
        console.error("Ban toggle failed:", err);
        toast.error("Could not change ban state");
      } finally {
        setActionLoading(null);
      }
    },
    [runUserAction, refetch]
  );

  const handleForceLogout = useCallback(
    async (userId: string) => {
      if (!userId) return;
      setActionLoading(userId);
      try {
        await runUserAction(`${userId}/force-logout`, "POST");
        toast.success("Forced logout issued");
        refetch();
      } catch (err) {
        console.error("Force logout failed:", err);
        toast.error("Could not force logout");
      } finally {
        setActionLoading(null);
      }
    },
    [runUserAction, refetch]
  );

  const handleDeleteUser = useCallback(
    async (user: AdminUserRow) => {
      if (!user.user_id) return;
      if (!window.confirm("Delete this account? This cannot be undone."))
        return;
      setActionLoading(user.user_id);
      try {
        await runUserAction(user.user_id, "DELETE");
        toast.success("User deleted");
        refetch();
      } catch (err) {
        console.error("Delete user failed:", err);
        toast.error("Failed to delete user");
      } finally {
        setActionLoading(null);
      }
    },
    [runUserAction, refetch]
  );

  return (
    <div className="space-y-8">
      <PageHeader
        showBack
        title="Manage Users"
        subtitle="Ban, delete, or force logout for registered accounts. Search and paginate below."
      />

      <div className="relative w-full max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30 pointer-events-none" />
        <input
          type="text"
          placeholder="Search by name or email..."
          value={searchTerm}
          onChange={(e) => {
            setSearchTerm(e.target.value);
            setPage(0);
          }}
          className="w-full pl-10 pr-4 py-2.5 min-h-[44px] bg-white/5 border border-white/10 rounded-xl focus:outline-none focus:ring-2 focus:ring-white/20 text-sm placeholder-white/25 text-[rgb(245,245,245)]"
        />
      </div>

      <motion.section
        {...fadeUp}
        className="bg-white/[0.03] border border-white/[0.06] rounded-2xl p-6 flex flex-col items-center justify-center text-[rgb(245,245,245)]"
        style={{
          boxShadow: "0px 4px 12px 0px rgba(0, 0, 0, 0.15)",
          borderColor: "rgba(255, 255, 255, 1)",
        }}
      >
        {/* Desktop table */}
        <div className="w-full hidden md:block overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-white/10">
                <th className="px-6 py-3.5 text-[11px] font-semibold uppercase tracking-wider text-white/50">
                  User
                </th>
                <th className="px-6 py-3.5 text-[11px] font-semibold uppercase tracking-wider text-white/50">
                  Type
                </th>
                <th className="px-6 py-3.5 text-[11px] font-semibold uppercase tracking-wider text-white/50">
                  Status
                </th>
                <th className="px-6 py-3.5 text-[11px] font-semibold uppercase tracking-wider text-white/50">
                  Joined
                </th>
                <th className="px-6 py-3.5 text-[11px] font-semibold uppercase tracking-wider text-white/50 text-right">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {isLoading ? (
                <TableRowSkeleton rows={8} cols={5} />
              ) : paginatedUsers.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center">
                    <Users className="w-10 h-10 text-white/10 mx-auto mb-3" />
                    <p className="text-sm text-white/40">
                      {searchTerm
                        ? "No users matching your search."
                        : "No users found."}
                    </p>
                  </td>
                </tr>
              ) : (
                paginatedUsers.map((user) => (
                  <tr
                    key={user.user_id}
                    className="hover:bg-white/[0.03] transition-colors"
                  >
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500/20 to-indigo-500/20 border border-white/10 flex items-center justify-center text-[rgb(245,245,245)] font-bold flex-shrink-0">
                          {(user.full_name || user.brand_name || "U")[0].toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-[rgb(245,245,245)] truncate">
                            {user.full_name || user.brand_name || "—"}
                          </p>
                          <p className="text-xs text-white/40 truncate">
                            {user.email ?? "—"}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-medium uppercase tracking-wider border ${typeBadge(user.account_type ?? null)}`}
                      >
                        {user.account_type ?? "creator"}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-medium uppercase tracking-wider border ${statusBadge(user.status ?? null)}`}
                      >
                        {user.status ?? "active"}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm text-white/40">
                      {user.created_at
                        ? new Date(user.created_at).toLocaleDateString(undefined, {
                            day: "2-digit",
                            month: "short",
                            year: "2-digit",
                          })
                        : "—"}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => handleToggleBan(user)}
                          disabled={actionLoading === user.user_id}
                          className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl bg-white/5 border border-white/10 text-white/60 hover:text-amber-400 hover:bg-white/10 disabled:opacity-40 transition-colors"
                          title={user.status === "banned" ? "Unban" : "Ban"}
                          aria-label={user.status === "banned" ? "Unban user" : "Ban user"}
                        >
                          <ShieldBan className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleForceLogout(user.user_id)}
                          disabled={actionLoading === user.user_id}
                          className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl bg-white/5 border border-white/10 text-white/60 hover:text-blue-400 hover:bg-white/10 disabled:opacity-40 transition-colors"
                          title="Force logout"
                          aria-label="Force logout"
                        >
                          <LogOut className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteUser(user)}
                          disabled={actionLoading === user.user_id}
                          className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl bg-white/5 border border-white/10 text-white/60 hover:text-red-400 hover:bg-red-500/10 disabled:opacity-40 transition-colors"
                          title="Delete user"
                          aria-label="Delete user"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile cards */}
        <div className="w-full md:hidden space-y-4">
          {isLoading ? (
            <div className="space-y-3">
              {[1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  className="h-24 rounded-xl bg-white/[0.06] animate-pulse"
                />
              ))}
            </div>
          ) : paginatedUsers.length === 0 ? (
            <div className="py-12 text-center">
              <Users className="w-10 h-10 text-white/10 mx-auto mb-3" />
              <p className="text-sm text-white/40">
                {searchTerm
                  ? "No users matching your search."
                  : "No users found."}
              </p>
            </div>
          ) : (
            paginatedUsers.map((user) => (
              <div
                key={user.user_id}
                className="rounded-2xl border border-white/10 bg-white/[0.04] p-4 flex flex-col gap-3"
              >
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-blue-500/20 to-indigo-500/20 border border-white/10 flex items-center justify-center text-[rgb(245,245,245)] font-bold flex-shrink-0">
                    {(user.full_name || user.brand_name || "U")[0].toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-[rgb(245,245,245)] truncate">
                      {user.full_name || user.brand_name || "—"}
                    </p>
                    <p className="text-xs text-white/40 truncate">
                      {user.email ?? "—"}
                    </p>
                    <div className="flex flex-wrap gap-1.5 mt-1.5">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded text-[10px] font-medium border ${typeBadge(user.account_type ?? null)}`}
                      >
                        {user.account_type ?? "creator"}
                      </span>
                      <span
                        className={`inline-flex px-2 py-0.5 rounded text-[10px] font-medium border ${statusBadge(user.status ?? null)}`}
                      >
                        {user.status ?? "active"}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 pt-2 border-t border-white/5">
                  <span className="text-[11px] text-white/30 flex-1">
                    Sess. {user.force_logout_version ?? 0} · Joined{" "}
                    {user.created_at
                      ? new Date(user.created_at).toLocaleDateString(undefined, {
                          day: "2-digit",
                          month: "short",
                          year: "2-digit",
                        })
                      : "—"}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleToggleBan(user)}
                      disabled={actionLoading === user.user_id}
                      className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-white/5 border border-white/10 text-white/60 hover:text-amber-400 disabled:opacity-40"
                      aria-label={user.status === "banned" ? "Unban" : "Ban"}
                    >
                      <ShieldBan className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleForceLogout(user.user_id)}
                      disabled={actionLoading === user.user_id}
                      className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-white/5 border border-white/10 text-white/60 hover:text-blue-400 disabled:opacity-40"
                      aria-label="Force logout"
                    >
                      <LogOut className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteUser(user)}
                      disabled={actionLoading === user.user_id}
                      className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-white/5 border border-white/10 text-white/60 hover:text-red-400 disabled:opacity-40"
                      aria-label="Delete"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Pagination */}
        {!isLoading && filteredUsers.length > 0 && totalPages > 1 && (
          <div className="flex flex-wrap items-center justify-between gap-3 w-full pt-5 mt-4 border-t border-white/10">
            <p className="text-sm text-white/40">
              Page {currentPage + 1} of {totalPages}
              <span className="ml-2 text-white/30">
                ({filteredUsers.length} user{filteredUsers.length !== 1 ? "s" : ""})
              </span>
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                disabled={currentPage === 0}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-white/5 border border-white/10 text-sm font-medium text-[rgb(245,245,245)] hover:bg-white/10 disabled:opacity-40 disabled:pointer-events-none transition-colors inline-flex items-center gap-2"
              >
                <ChevronLeft className="w-4 h-4" />
                Previous
              </button>
              <button
                type="button"
                onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                disabled={currentPage >= totalPages - 1}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-white/5 border border-white/10 text-sm font-medium text-[rgb(245,245,245)] hover:bg-white/10 disabled:opacity-40 disabled:pointer-events-none transition-colors inline-flex items-center gap-2"
              >
                Next
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </motion.section>
    </div>
  );
};
