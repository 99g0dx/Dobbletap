import React, { useState, useMemo } from "react";
import { Search, ChevronLeft, ChevronRight, Users } from "lucide-react";
import { motion } from "motion/react";
import { useUserProfiles } from "../../hooks/useAdminData";
import { TableRowSkeleton } from "./AdminSkeletons";

const PAGE_SIZE = 20;

const TYPE_BADGE_STYLES: Record<string, string> = {
  creator: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
  agency: "bg-purple-500/10 text-purple-400 border-purple-500/20",
  brand: "bg-amber-500/10 text-amber-400 border-amber-500/20",
};
const typeBadge = (type: string | null) =>
  TYPE_BADGE_STYLES[type || "creator"] || TYPE_BADGE_STYLES.creator;

const fadeUp = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.25 },
};

export const AdminUsers: React.FC = () => {
  const [searchTerm, setSearchTerm] = useState("");
  const [page, setPage] = useState(0);

  const { data, isLoading } = useUserProfiles(page, PAGE_SIZE);
  const users = data?.users ?? [];
  const totalCount = data?.totalCount ?? 0;
  const totalPages = Math.ceil(totalCount / PAGE_SIZE);

  const filteredUsers = useMemo(
    () =>
      users.filter(
        (u) =>
          u.full_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
          u.email?.toLowerCase().includes(searchTerm.toLowerCase()),
      ),
    [users, searchTerm],
  );

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="min-w-0 flex-1">
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight">Manage Users</h1>
          <p className="text-sm text-white/40 mt-1">
            View and search all {totalCount > 0 ? `${totalCount} ` : ""}platform accounts.
          </p>
        </div>
        <div className="relative w-full md:w-64 flex-shrink-0">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30 pointer-events-none" />
          <input
            type="text"
            placeholder="Search users..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10 pr-4 py-2.5 min-h-[44px] bg-white/5 border border-white/[0.08] rounded-xl focus:outline-none focus:ring-2 focus:ring-white/20 transition-all w-full text-sm placeholder-white/25"
          />
        </div>
      </div>

      {/* Table */}
      <motion.div
        {...fadeUp}
        className="bg-white/[0.03] border border-white/[0.06] rounded-2xl overflow-hidden"
      >
        {/* Desktop table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-white/[0.08] bg-white/[0.02]">
                <th className="px-6 py-3.5 text-[11px] font-semibold uppercase tracking-wider text-white/40">
                  User
                </th>
                <th className="px-6 py-3.5 text-[11px] font-semibold uppercase tracking-wider text-white/40">
                  Type
                </th>
                <th className="px-6 py-3.5 text-[11px] font-semibold uppercase tracking-wider text-white/40">
                  Joined
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.04]">
              {isLoading ? (
                <TableRowSkeleton rows={8} cols={3} />
              ) : filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={3} className="px-6 py-12 text-center">
                    <Users className="w-8 h-8 text-white/10 mx-auto mb-2" />
                    <p className="text-sm text-white/30">
                      {searchTerm ? "No users matching your search." : "No users found."}
                    </p>
                  </td>
                </tr>
              ) : (
                filteredUsers.map((user) => (
                  <tr
                    key={user.user_id}
                    className="hover:bg-white/[0.03] transition-colors"
                  >
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-blue-600/20 flex items-center justify-center text-blue-400 font-bold flex-shrink-0">
                          {user.full_name?.[0]?.toUpperCase() || "U"}
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-white truncate">
                            {user.full_name || "N/A"}
                          </p>
                          <p className="text-xs text-white/30 truncate">{user.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border ${typeBadge(user.account_type)}`}
                      >
                        {user.account_type || "creator"}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm text-white/40">
                      {new Date(user.created_at).toLocaleDateString()}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile card list */}
        <div className="md:hidden divide-y divide-white/[0.04]">
          {isLoading ? (
            <div className="px-4 py-8 text-center">
              <div className="w-5 h-5 border-2 border-white/20 border-t-white rounded-full animate-spin mx-auto" />
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="px-4 py-12 text-center">
              <Users className="w-8 h-8 text-white/10 mx-auto mb-2" />
              <p className="text-sm text-white/30">
                {searchTerm ? "No users matching your search." : "No users found."}
              </p>
            </div>
          ) : (
            filteredUsers.map((user) => (
              <div key={user.user_id} className="p-4 flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-blue-600/20 flex items-center justify-center text-blue-400 font-bold flex-shrink-0">
                  {user.full_name?.[0]?.toUpperCase() || "U"}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-white truncate">
                    {user.full_name || "N/A"}
                  </p>
                  <p className="text-xs text-white/30 truncate">{user.email}</p>
                </div>
                <div className="flex flex-col items-end gap-1 flex-shrink-0">
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border ${typeBadge(user.account_type)}`}
                  >
                    {user.account_type || "creator"}
                  </span>
                  <span className="text-xs text-white/40">
                    {new Date(user.created_at).toLocaleDateString()}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-6 py-4 border-t border-white/[0.06]">
            <p className="text-xs text-white/40">
              Page {page + 1} of {totalPages} ({totalCount} users)
            </p>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                disabled={page === 0}
                className="min-h-[44px] min-w-[44px] p-2 rounded-lg bg-white/5 border border-white/[0.08] disabled:opacity-30 hover:bg-white/10 transition-colors flex items-center justify-center"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                disabled={page >= totalPages - 1}
                className="min-h-[44px] min-w-[44px] p-2 rounded-lg bg-white/5 border border-white/[0.08] disabled:opacity-30 hover:bg-white/10 transition-colors flex items-center justify-center"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </motion.div>
    </div>
  );
};
