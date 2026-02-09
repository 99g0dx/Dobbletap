'use client';

interface StatsCardProps {
  label: string;
  value: number;
  variant?: 'default' | 'success' | 'warning' | 'danger';
  icon?: string;
}

export function StatsCard({ label, value, variant = 'default', icon }: StatsCardProps) {
  const variants = {
    default: {
      bg: 'bg-white/[0.02]',
      border: 'border-white/[0.05]',
      text: 'text-white'
    },
    success: {
      bg: 'bg-green-600/10',
      border: 'border-green-600/20',
      text: 'text-green-400'
    },
    warning: {
      bg: 'bg-yellow-600/10',
      border: 'border-yellow-600/20',
      text: 'text-yellow-400'
    },
    danger: {
      bg: 'bg-red-600/10',
      border: 'border-red-600/20',
      text: 'text-red-400'
    }
  };

  const { bg, border, text } = variants[variant];

  return (
    <div className={`${bg} border ${border} rounded-lg p-4 transition-all hover:scale-105`}>
      <div className="flex items-center justify-between mb-2">
        <p className={`text-xs ${text} font-medium`}>{label}</p>
        {icon && <span className="text-2xl">{icon}</span>}
      </div>
      <p className={`text-3xl font-bold ${text}`}>{value}</p>
    </div>
  );
}
