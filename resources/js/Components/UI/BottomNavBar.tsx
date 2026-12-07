import React from 'react';
import { Link } from '@inertiajs/react';
import { sound } from '@/Utils/sound';

export interface NavItem {
  id: string;
  label: string;
  href: string;
  active?: boolean;
  badge?: number | string;
  icon: React.ReactNode;
}

export interface BottomNavBarProps {
  items: NavItem[];
  onSelect?: (id: string, href: string) => void;
}

export const BottomNavBar: React.FC<BottomNavBarProps> = ({
  items,
  onSelect,
}) => {
  return (
    <nav
      aria-label="Navigasi Utama"
      className="fixed bottom-0 left-0 right-0 z-40 bg-white dark:bg-slate-900 border-t border-gray-200 dark:border-slate-800 shadow-sm sm:hidden pb-safe"
    >
      <div className="flex items-center justify-around h-14 px-2">
        {items.map((item) => {
          const isActive = !!item.active;

          return (
            <Link
              key={item.id}
              href={item.href}
              onClick={(e) => {
                sound.playClick();
                if (onSelect) {
                  e.preventDefault();
                  onSelect(item.id, item.href);
                }
              }}
              className={`relative flex flex-col items-center justify-center py-1 px-3 rounded-lg transition-colors cursor-pointer select-none ${
                isActive
                  ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                  : 'text-gray-500 dark:text-slate-400 hover:text-gray-900 dark:hover:text-slate-200 font-medium'
              }`}
            >
              <div className="relative">
                <div className={`p-1 rounded-lg ${isActive ? 'bg-emerald-50 dark:bg-emerald-950/60' : ''}`}>
                  {item.icon}
                </div>

                {item.badge !== undefined && item.badge !== 0 && (
                  <span className="absolute -top-1 -right-2 px-1.5 min-w-[18px] text-xs font-semibold bg-rose-600 text-white rounded-full text-center">
                    {item.badge}
                  </span>
                )}
              </div>

              <span className="text-xs truncate max-w-full mt-0.5">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
};

export default BottomNavBar;
