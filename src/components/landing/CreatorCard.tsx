import React from "react";
import { MapPin, Verified } from "lucide-react";

interface CreatorCardProps {
  name: string;
  location: string;
  followers: string;
  image: string;
  niche: string;
  earnings: string;
  verified?: boolean;
}

export function CreatorCard({
  name,
  location,
  followers,
  image,
  niche,
  earnings,
  verified,
}: CreatorCardProps) {
  return (
    <div className="group relative">
      <div className="relative bg-[#111111] rounded-2xl border border-white/[0.06] overflow-hidden hover:border-white/10 hover:shadow-[0_8px_30px_rgba(0,0,0,0.5)] transition-all duration-300">
        <div className="aspect-square overflow-hidden bg-[#161616]">
          <img
            src={image}
            alt={name}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          />
        </div>

        <div className="p-5">
          <div className="flex items-start justify-between mb-3">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <h3 className="font-semibold text-white">{name}</h3>
                {verified && (
                  <div className="p-0.5 rounded-full bg-white">
                    <Verified
                      className="w-3 h-3 text-[#000000] fill-[#000000]"
                      strokeWidth={0}
                    />
                  </div>
                )}
              </div>
              <div className="flex items-center gap-1.5 text-xs text-white/55">
                <MapPin className="w-3 h-3" />
                <span>{location}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4 mb-4 pb-4 border-b border-white/[0.06]">
            <div>
              <div className="text-sm font-semibold text-white">
                {followers}
              </div>
              <div className="text-xs text-white/55">Followers</div>
            </div>
            <div className="w-px h-8 bg-white/10" />
            <div>
              <div className="text-sm font-semibold text-[#FF0000]">
                {earnings}
              </div>
              <div className="text-xs text-white/55">Earned</div>
            </div>
          </div>

          <div className="flex items-center justify-between">
            <span className="px-3 py-1 rounded-full bg-white/5 text-xs text-white/75 border border-white/10">
              {niche}
            </span>
            <div className="flex items-center gap-1.5">
              <div className="w-1.5 h-1.5 rounded-full bg-[#FF0000]" />
              <span className="text-xs text-white/75">Active</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
