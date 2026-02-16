import React from "react";
import type { LucideIcon } from "lucide-react";

interface BentoFeatureProps {
  icon: LucideIcon;
  title: string;
  description: string;
  image?: string;
  size?: "small" | "large";
}

export function BentoFeature({
  icon: Icon,
  title,
  description,
  image,
  size = "small",
}: BentoFeatureProps) {
  return (
    <div
      className={`group relative rounded-2xl bg-[#111111] border border-white/[0.06] overflow-hidden hover:border-white/10 hover:shadow-[0_8px_30px_rgba(0,0,0,0.5)] transition-all duration-500 ${
        size === "large" ? "sm:col-span-2" : ""
      }`}
    >
      <div className="relative p-6 sm:p-8 h-full flex flex-col">
        <div className="flex items-start justify-between mb-4">
          <div className="p-3 rounded-xl bg-white/5 border border-white/10">
            <Icon className="w-5 h-5 text-white" strokeWidth={1.5} />
          </div>
          {image && (
            <div className="w-16 h-16 rounded-xl overflow-hidden opacity-40 group-hover:opacity-60 transition-opacity">
              <img src={image} alt="" className="w-full h-full object-cover" />
            </div>
          )}
        </div>

        <h3 className="text-lg font-semibold text-white mb-2">{title}</h3>
        <p className="text-sm text-white/75 leading-relaxed">{description}</p>

        {size === "large" && (
          <div className="mt-auto pt-6">
            <div className="inline-flex items-center gap-2 text-sm text-white/75 group-hover:text-white group-hover:gap-3 transition-all">
              <span>Learn more</span>
              <svg
                className="w-4 h-4"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M17 8l4 4m0 0l-4 4m4-4H3"
                />
              </svg>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
