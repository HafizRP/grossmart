import React from 'react';

export interface CardProps {
  children: React.ReactNode;
  className?: string;
  padding?: 'none' | 'sm' | 'md';
}

const paddings = {
  none: '',
  sm: 'p-4',
  md: 'p-4 sm:p-5',
};

export const Card: React.FC<CardProps> = ({
  children,
  className = '',
  padding = 'md',
}) => (
  <div
    className={`bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-xl shadow-sm ${paddings[padding]} ${className}`}
  >
    {children}
  </div>
);

export interface PageHeaderProps {
  title: string;
  description?: string;
  actions?: React.ReactNode;
}

export const PageHeader: React.FC<PageHeaderProps> = ({
  title,
  description,
  actions,
}) => (
  <Card className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
    <div>
      <h1 className="text-lg sm:text-xl font-semibold text-gray-900 dark:text-slate-100">
        {title}
      </h1>
      {description && (
        <p className="text-sm text-gray-500 dark:text-slate-400 mt-0.5">
          {description}
        </p>
      )}
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
  </Card>
);

export interface StatCardProps {
  label: string;
  value: React.ReactNode;
  icon?: React.ReactNode;
  tone?: 'default' | 'success' | 'warning' | 'danger' | 'info';
  footer?: React.ReactNode;
}

const toneIcon: Record<NonNullable<StatCardProps['tone']>, string> = {
  default: 'bg-gray-100 text-gray-600 dark:bg-slate-800 dark:text-slate-300',
  success: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400',
  warning: 'bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400',
  danger: 'bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400',
  info: 'bg-sky-50 text-sky-600 dark:bg-sky-950/60 dark:text-sky-400',
};

const toneValue: Record<NonNullable<StatCardProps['tone']>, string> = {
  default: 'text-gray-900 dark:text-slate-100',
  success: 'text-emerald-700 dark:text-emerald-400',
  warning: 'text-amber-700 dark:text-amber-400',
  danger: 'text-rose-700 dark:text-rose-400',
  info: 'text-sky-700 dark:text-sky-400',
};

export const StatCard: React.FC<StatCardProps> = ({
  label,
  value,
  icon,
  tone = 'default',
  footer,
}) => (
  <Card padding="sm" className="flex flex-col justify-between">
    <div>
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-gray-500 dark:text-slate-400">
          {label}
        </span>
        {icon && (
          <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${toneIcon[tone]}`}>
            {icon}
          </div>
        )}
      </div>
      <div className={`text-xl sm:text-2xl font-bold mt-2 tabular-nums ${toneValue[tone]}`}>
        {value}
      </div>
    </div>
    {footer && (
      <div className="mt-3 pt-2.5 border-t border-gray-100 dark:border-slate-800 text-xs text-gray-500 dark:text-slate-400">
        {footer}
      </div>
    )}
  </Card>
);
