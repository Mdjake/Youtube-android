import { Flame, FolderHeart, Home, Users } from 'lucide-react';
import { useApp } from '../context/AppContext';

export function MobileBottomNav() {
  const { route, navigate } = useApp();

  const items = [
    {
      key: 'home',
      label: 'Home',
      icon: <Home className="w-5 h-5" />,
      active: route.page === 'home',
      onClick: () => navigate({ page: 'home' }),
    },
    {
      key: 'trending',
      label: 'Trending',
      icon: <Flame className="w-5 h-5" />,
      active: route.page === 'trending',
      onClick: () => navigate({ page: 'trending' }),
    },
    {
      key: 'subscriptions',
      label: 'Subs',
      icon: <Users className="w-5 h-5" />,
      active: route.page === 'subscriptions',
      onClick: () => navigate({ page: 'subscriptions' }),
    },
    {
      key: 'library',
      label: 'Library',
      icon: <FolderHeart className="w-5 h-5" />,
      active: route.page === 'library',
      onClick: () => navigate({ page: 'library' }),
    },
  ];

  return (
    <nav
      aria-label="Mobile navigation"
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#0f0f0f]/95 backdrop-blur-md border-t border-neutral-200 dark:border-neutral-800 pb-safe"
    >
      <div className="grid grid-cols-4 h-14 items-center">
        {items.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={item.onClick}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-colors ${
              item.active
                ? 'text-[#ff0033] font-semibold'
                : 'text-neutral-600 dark:text-neutral-400'
            }`}
          >
            {item.icon}
            <span className="text-[10px] tracking-tight">{item.label}</span>
          </button>
        ))}
      </div>
    </nav>
  );
}
