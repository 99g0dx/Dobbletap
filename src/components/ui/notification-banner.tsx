'use client';

import { ReactNode } from 'react';

interface NotificationBannerProps {
  variant?: 'info' | 'success' | 'warning' | 'danger';
  icon?: string;
  title?: string;
  message: string;
  action?: {
    label: string;
    onClick: () => void;
  };
  onDismiss?: () => void;
  children?: ReactNode;
}

export function NotificationBanner({
  variant = 'info',
  icon,
  title,
  message,
  action,
  onDismiss,
  children
}: NotificationBannerProps) {
  const variants = {
    info: {
      bg: 'bg-blue-600/10',
      border: 'border-blue-600/20',
      text: 'text-blue-400',
      iconDefault: 'ℹ️'
    },
    success: {
      bg: 'bg-green-600/10',
      border: 'border-green-600/20',
      text: 'text-green-400',
      iconDefault: '✅'
    },
    warning: {
      bg: 'bg-yellow-600/10',
      border: 'border-yellow-600/20',
      text: 'text-yellow-400',
      iconDefault: '⚠️'
    },
    danger: {
      bg: 'bg-red-600/10',
      border: 'border-red-600/20',
      text: 'text-red-400',
      iconDefault: '❌'
    }
  };

  const { bg, border, text, iconDefault } = variants[variant];

  return (
    <div className={`${bg} border ${border} rounded-lg p-4 mb-6`}>
      <div className="flex items-start gap-3">
        <span className="text-2xl flex-shrink-0">{icon || iconDefault}</span>
        <div className="flex-1">
          {title && (
            <h4 className={`font-semibold mb-1 ${text}`}>{title}</h4>
          )}
          <p className="text-sm text-slate-300">{message}</p>
          {children}
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          {action && (
            <button
              onClick={action.onClick}
              className={`px-3 py-1 rounded text-sm font-medium transition-all ${text} hover:opacity-80`}
            >
              {action.label}
            </button>
          )}
          {onDismiss && (
            <button
              onClick={onDismiss}
              className="text-slate-400 hover:text-white transition-colors"
              aria-label="Dismiss"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
