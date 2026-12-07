import React, { forwardRef } from 'react';
import { AlertCircle } from 'lucide-react';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  onRightIconClick?: () => void;
  fullWidth?: boolean;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(({
  label,
  error,
  helperText,
  leftIcon,
  rightIcon,
  onRightIconClick,
  fullWidth = true,
  className = '',
  id,
  disabled,
  ...rest
}, ref) => {
  const inputId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);

  return (
    <div className={`${fullWidth ? 'w-full' : 'inline-block'} mb-3`}>
      {label && (
        <label
          htmlFor={inputId}
          className="block mb-1.5 text-sm font-medium text-gray-700 dark:text-slate-300 select-none"
        >
          {label}
        </label>
      )}

      <div className="relative">
        {leftIcon && (
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400 dark:text-slate-500">
            {leftIcon}
          </div>
        )}

        <input
          id={inputId}
          ref={ref}
          disabled={disabled}
          className={`
            w-full rounded-lg border transition-colors
            h-10 sm:h-11 text-sm
            ${leftIcon ? 'pl-9' : 'pl-3'}
            ${rightIcon ? 'pr-9' : 'pr-3'}
            py-2 text-gray-900 placeholder-gray-400 bg-white
            dark:text-slate-100 dark:placeholder-slate-500 dark:bg-slate-900
            ${error
              ? 'border-rose-500 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20'
              : 'border-gray-300 dark:border-slate-700 hover:border-gray-400 dark:hover:border-slate-600 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20'
            }
            disabled:bg-gray-100 dark:disabled:bg-slate-950 disabled:text-gray-500 disabled:cursor-not-allowed
            focus:outline-none ${className}
          `}
          {...rest}
        />

        {rightIcon && (
          <div
            onClick={onRightIconClick}
            className={`absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 dark:text-slate-400 ${
              onRightIconClick ? 'cursor-pointer hover:text-gray-700 dark:hover:text-slate-200' : 'pointer-events-none'
            }`}
          >
            {rightIcon}
          </div>
        )}
      </div>

      {error ? (
        <p className="mt-1 text-xs font-medium text-rose-600 dark:text-rose-400 flex items-center gap-1">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{error}</span>
        </p>
      ) : helperText ? (
        <p className="mt-1 text-xs text-gray-500 dark:text-slate-400">
          {helperText}
        </p>
      ) : null}
    </div>
  );
});

Input.displayName = 'Input';
export default Input;
