import React from "react";

interface StatCardProps {
  value: string;
  label: string;
  gradient?: string;
}

export function StatCard({
  value,
  label,
  gradient = "from-blue-500 to-violet-500",
}: StatCardProps) {
  return (
    <div className="relative group">
      <div className="absolute inset-0 bg-gradient-to-r from-blue-500/20 to-violet-500/20 rounded-2xl blur-xl group-hover:blur-2xl transition-all duration-300" />
      <div className="relative rounded-2xl bg-gradient-to-br from-white/5 to-white/10 backdrop-blur-xl border border-white/10 p-8 hover:border-blue-500/30 transition-all duration-300">
        <div
          className={`text-5xl font-bold bg-gradient-to-r ${gradient} bg-clip-text text-transparent mb-2`}
        >
          {value}
        </div>
        <div className="text-gray-400">{label}</div>
      </div>
    </div>
  );
}
