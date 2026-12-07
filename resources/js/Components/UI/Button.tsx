import React from 'react';
import { sound } from '@/Utils/sound';
import { Loader2 } from 'lucide-react';

export type ButtonVariant = 'primary' | 'danger' | 'info' | 'warning' | 'secondary' | 'dark' | 'ghost' | 'outline';
export type ButtonSize = 'sm' | 'md' | 'lg' | 'xl';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
  soundFeedback?: 'click' | 'beep' | 'error' | 'chime' | 'none';
  fullWidth?: boolean;
  icon?: React.ReactNode;
}

const variantStyles: Record<ButtonVariant, string> = {
  primary:
    'bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white border border-emerald-600 shadow-sm focus:ring-emerald-500/30',
  danger:
    'bg-rose-600 hover:bg-rose-700 active:bg-rose-800 text-white border border-rose-600 shadow-sm focus:ring-rose-500/30',
  info:
    'bg-sky-600 hover:bg-sky-700 active:bg-sky-800 text-white border border-sky-600 shadow-sm focus:ring-sky-500/30',
  warning:
    'bg-amber-500 hover:bg-amber-600 active:bg-amber-700 text-white border border-amber-500 shadow-sm focus:ring-amber-400/30',
  secondary:
    'bg-white hover:bg-gray-50 active:bg-gray-100 text-gray-700 border border-gray-300 shadow-sm focus:ring-gray-300 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200 dark:border-slate-700',
  dark:
    'bg-gray-900 hover:bg-gray-800 text-white border border-gray-900 shadow-sm focus:ring-gray-700/30 dark:bg-slate-700 dark:hover:bg-slate-600',
  ghost:
    'bg-transparent hover:bg-gray-100 active:bg-gray-200 text-gray-600 hover:text-gray-900 border border-transparent focus:ring-gray-300 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white',
  outline:
    'bg-transparent hover:bg-gray-50 active:bg-gray-100 text-gray-700 border border-gray-300 focus:ring-gray-300 dark:text-slate-200 dark:border-slate-700 dark:hover:bg-slate-800',
};

const sizeStyles: Record<ButtonSize, string> = {
  sm: 'h-9 px-3 text-xs font-medium rounded-lg gap-1.5',
  md: 'h-10 px-4 text-sm font-medium rounded-lg gap-2',
  lg: 'h-11 px-5 text-sm font-semibold rounded-lg gap-2',
  xl: 'h-12 px-6 text-base font-semibold rounded-xl gap-2.5',
};

export const Button: React.FC<ButtonProps> = ({
  children,
  variant = 'primary',
  size = 'md',
  isLoading = false,
  soundFeedback = 'click',
  fullWidth = false,
  icon,
  className = '',
  disabled,
  onClick,
  type = 'button',
  ...rest
}) => {
  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (disabled || isLoading) return;

    if (soundFeedback === 'click') sound.playClick();
    else if (soundFeedback === 'beep') sound.playBeep();
    else if (soundFeedback === 'error') sound.playError();
    else if (soundFeedback === 'chime') sound.playChime();

    if (onClick) onClick(e);
  };

  const baseClasses =
    'inline-flex items-center justify-center select-none transition-colors focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-offset-white dark:focus:ring-offset-slate-900 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer';
  const widthClass = fullWidth ? 'w-full' : '';

  return (
    <button
      type={type}
      disabled={disabled || isLoading}
      onClick={handleClick}
      className={`${baseClasses} ${variantStyles[variant]} ${sizeStyles[size]} ${widthClass} ${className}`}
      {...rest}
    >
      {isLoading ? (
        <span className="inline-flex items-center justify-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin shrink-0 text-current" />
          <span>Memproses...</span>
        </span>
      ) : (
        <>
          {icon && <span className="shrink-0 inline-flex items-center justify-center">{icon}</span>}
          <span className="inline-flex items-center justify-center gap-1.5">{children}</span>
        </>
      )}
    </button>
  );
};

export default Button;
