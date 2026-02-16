import React from "react";

interface GradientButtonProps {
  children: React.ReactNode;
  variant?: "primary" | "secondary";
  size?: "default" | "lg";
  onClick?: () => void;
  className?: string;
}

export function GradientButton({
  children,
  variant = "primary",
  size = "default",
  onClick,
  className = "",
}: GradientButtonProps) {
  const baseClasses =
    "rounded-xl font-medium transition-all duration-300 relative overflow-hidden group";

  const sizeClasses = size === "lg" ? "px-6 sm:px-8 py-3.5 sm:py-4 text-base sm:text-lg" : "px-5 sm:px-6 py-2.5 sm:py-3 text-sm sm:text-base";

  const variantClasses =
    variant === "primary"
      ? "bg-[#FF0000] text-white hover:bg-[#FF2A2A] sm:shadow-[0_0_18px_rgba(255,0,0,0.25)] hover:shadow-[0_0_24px_rgba(255,0,0,0.35)] hover:scale-[1.02]"
      : "border border-white/15 text-white hover:border-white/30 hover:bg-white/5 sm:backdrop-blur-sm";

  return (
    <button
      type="button"
      onClick={onClick}
      className={`${baseClasses} ${sizeClasses} ${variantClasses} ${className}`}
    >
      {children}
    </button>
  );
}
