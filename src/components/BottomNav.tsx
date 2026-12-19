import React from 'react';
import { NavLink } from 'react-router-dom';

import {
  Clapperboard,
  Home,
  MessageCircle,
  PlusSquare,
  User,
  Images,
  Camera,
} from 'lucide-react';

const NAV_ITEMS = [
  { to: '/', label: 'Home', icon: Home },
  { to: '/photos', label: 'Photos', icon: Camera },
  { to: '/reels', label: 'Reels', icon: Clapperboard },
  { to: '/stories', label: 'Stories', icon: Images },
  { to: '/create', label: 'Create', icon: PlusSquare, accent: true },
  { to: '/messages', label: 'Messages', icon: MessageCircle },
  { to: '/profile', label: 'Profile', icon: User },
];

export default function BottomNav() {
  return (
    <nav className="fixed bottom-0 inset-x-0 z-40 pointer-events-none">
      <div className="mx-auto max-w-lg pointer-events-auto bg-white/95 dark:bg-zinc-900/95 backdrop-blur-md border-t border-rose-100 dark:border-zinc-800 px-1 pt-2 pb-safe">

        <div className="flex items-center justify-around">
          {NAV_ITEMS.map(({ to, label, icon: Icon, accent }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                `flex flex-col items-center gap-1 px-1 py-1 rounded-xl text-[9px] font-medium transition ${
                  accent
                    ? 'text-rose-600 dark:text-rose-400'
                    : isActive
                    ? 'text-rose-600 dark:text-rose-400 font-semibold'
                    : 'text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-zinc-200'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <div
                    className={
                      accent
                        ? 'p-1.5 rounded-xl bg-gradient-to-tr from-rose-600 to-pink-500 text-white shadow-md shadow-rose-500/25'
                        : isActive
                        ? 'p-1 rounded-lg bg-rose-50 dark:bg-rose-500/15'
                        : 'p-1'
                    }
                  >
                    <Icon className="w-5 h-5" />
                  </div>

                  <span>{label}</span>
                </>
              )}
            </NavLink>
          ))}
        </div>

      </div>
    </nav>
  );
}
