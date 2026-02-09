'use client';

import { HTMLAttributes, forwardRef } from 'react';

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'success' | 'warning' | 'danger';
  hover?: boolean;
}

export const Card = forwardRef<HTMLDivElement, CardProps>(
  ({ variant = 'default', hover = true, className = '', children, ...props }, ref) => {
    const variants = {
      default: 'bg-white/[0.02] border-white/[0.05]',
      success: 'bg-green-600/10 border-green-600/20',
      warning: 'bg-yellow-600/10 border-yellow-600/20',
      danger: 'bg-red-600/10 border-red-600/20'
    };

    const hoverStyles = hover ? 'hover:border-white/[0.1] transition-all' : '';

    return (
      <div
        ref={ref}
        className={`border rounded-lg p-4 ${variants[variant]} ${hoverStyles} ${className}`}
        {...props}
      >
        {children}
      </div>
    );
  }
);

Card.displayName = 'Card';

export const CardHeader = ({ className = '', children }: HTMLAttributes<HTMLDivElement>) => (
  <div className={`mb-3 ${className}`}>{children}</div>
);

export const CardTitle = ({ className = '', children }: HTMLAttributes<HTMLHeadingElement>) => (
  <h3 className={`text-lg font-semibold text-white ${className}`}>{children}</h3>
);

export const CardDescription = ({ className = '', children }: HTMLAttributes<HTMLParagraphElement>) => (
  <p className={`text-sm text-slate-400 ${className}`}>{children}</p>
);

export const CardContent = ({ className = '', children }: HTMLAttributes<HTMLDivElement>) => (
  <div className={`${className}`}>{children}</div>
);

export const CardFooter = ({ className = '', children }: HTMLAttributes<HTMLDivElement>) => (
  <div className={`mt-4 flex items-center gap-2 ${className}`}>{children}</div>
);
