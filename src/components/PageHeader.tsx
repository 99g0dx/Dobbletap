import React from "react";
import { ChevronLeft } from "lucide-react";
import { useNavigate } from "react-router-dom";

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  /** Show back button. Use either onBack or backTo. */
  showBack?: boolean;
  /** Navigate to this path when back is clicked (uses react-router). */
  backTo?: string;
  /** Called when back is clicked (overrides backTo if provided). */
  onBack?: () => void;
  /** Right-side slot (e.g. Refresh button) */
  action?: React.ReactNode;
  /** Optional class for the title (e.g. "hidden lg:block" to avoid duplicate with layout header on mobile) */
  titleClassName?: string;
  /** Optional class for the subtitle (e.g. "mt-0 lg:mt-1" when title is hidden on mobile) */
  subtitleClassName?: string;
}

export const PageHeader: React.FC<PageHeaderProps> = ({
  title,
  subtitle,
  showBack,
  backTo,
  onBack,
  action,
  titleClassName,
  subtitleClassName,
}) => {
  const navigate = useNavigate();

  const handleBack = () => {
    if (onBack) onBack();
    else if (backTo) navigate(backTo);
  };

  return (
    <div className="space-y-0">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            {showBack && (
              <button
                type="button"
                onClick={handleBack}
                aria-label="Back to dashboard"
                className="flex items-center justify-center w-10 h-10 min-h-[44px] rounded-lg bg-white/[0.06] border border-white/[0.08] text-[rgb(245,245,245)] hover:bg-white/[0.1] hover:border-white/[0.12] transition-colors flex-shrink-0"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
            )}
            <div className="min-w-0">
              <h1 className={`text-xl sm:text-2xl font-bold tracking-tight truncate text-white ${titleClassName ?? ""}`}>
                {title}
              </h1>
              {subtitle && (
                <p className={`text-sm text-white/40 mt-1 break-words ${subtitleClassName ?? ""}`}>
                  {subtitle}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
      {action && (
        <div className="flex flex-wrap items-center justify-end min-h-[44px] mt-4">
          {action}
        </div>
      )}
    </div>
  );
};
