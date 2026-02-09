'use client';

interface StatusBadgeProps {
  status: 'pending' | 'accepted' | 'declined';
  className?: string;
}

export function StatusBadge({ status, className = '' }: StatusBadgeProps) {
  const config = {
    pending: {
      icon: '🟡',
      label: 'PENDING',
      color: 'bg-yellow-100 text-yellow-800',
      borderColor: 'border-yellow-300'
    },
    accepted: {
      icon: '✅',
      label: 'ACCEPTED',
      color: 'bg-green-100 text-green-800',
      borderColor: 'border-green-300'
    },
    declined: {
      icon: '❌',
      label: 'DECLINED',
      color: 'bg-red-100 text-red-800',
      borderColor: 'border-red-300'
    }
  };

  const { icon, label, color, borderColor } = config[status];

  return (
    <div
      className={`inline-flex items-center gap-1 px-3 py-1 rounded-full
                  border-2 font-semibold text-sm ${color} ${borderColor} ${className}`}
    >
      <span>{icon}</span>
      <span>{label}</span>
    </div>
  );
}
