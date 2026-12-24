import { useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { LogOut, Menu, X } from 'lucide-react';
import { useAuth } from '../auth/AuthContext.jsx';
import { BrandMark } from '../components/BrandMark.jsx';

export function DashboardLayout({ roleTitle, navItems = [] }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const initials = (user?.fullName || 'SK')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');

  const activeNav = navItems.find((item) =>
    item.end ? location.pathname === item.to : location.pathname.startsWith(item.to)
  );

  const sidebarContent = (
    <div className="flex flex-col h-full bg-gradient-to-b from-[#14532D] to-[#0E3B20] text-white">
      <div className="px-5 py-5 border-b border-white/12 flex items-center justify-between gap-2">
        <Link to="/" className="flex items-center gap-3 min-w-0 group">
          <BrandMark className="w-9 h-9 shrink-0" tone="light" />
          <div className="min-w-0">
            <p className="font-display font-bold text-base tracking-tight truncate group-hover:text-emerald-100 transition-colors">
              Saaf Karachi
            </p>
            <p className="text-[11px] text-emerald-100/70 truncate">{roleTitle}</p>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setDrawerOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-emerald-100 hover:bg-white/10"
          aria-label="Close navigation menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-5 space-y-1" aria-label={`${roleTitle} navigation`}>
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setDrawerOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all duration-150 whitespace-nowrap ${
                  isActive
                    ? 'bg-white text-[#14532D] shadow-sm'
                    : 'text-emerald-50/85 hover:bg-white/10 hover:text-white'
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="truncate">{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="p-4 border-t border-white/12 space-y-3 bg-black/10">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-full bg-white/15 text-emerald-50 font-display font-semibold text-xs flex items-center justify-center shrink-0">
            {initials}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-medium text-white truncate">{user?.fullName}</p>
            <p className="text-[11px] text-emerald-100/70 truncate">{user?.email}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-emerald-50 border border-white/20 hover:bg-white/12 transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
          Sign out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F6F8F7] flex">
      {/* Desktop sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen shadow-[2px_0_16px_-10px_rgba(14,59,32,0.4)]">
        {sidebarContent}
      </aside>

      {/* Mobile drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-[1100] lg:hidden flex">
          <div className="w-64 max-w-[82vw] h-full shadow-2xl">{sidebarContent}</div>
          <button
            type="button"
            className="flex-1 bg-slate-900/50 backdrop-blur-[1px]"
            onClick={() => setDrawerOpen(false)}
            aria-label="Close menu backdrop"
          />
        </div>
      )}

      {/* Main content */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Mobile header */}
        <header className="lg:hidden sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-[#E2E8E5] px-4 h-14 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="p-2 -ml-2 rounded-lg text-slate-700 hover:bg-slate-100"
            aria-label="Open navigation menu"
          >
            <Menu className="w-5 h-5" />
          </button>
          <span className="font-display font-bold text-[#14532D] truncate">Saaf Karachi</span>
          <span className="text-xs font-medium text-slate-500 whitespace-nowrap shrink-0">
            {user?.role}
          </span>
        </header>

        {/* Desktop top breadcrumb bar */}
        <header className="hidden lg:flex sticky top-0 z-20 bg-[#F6F8F7]/90 backdrop-blur border-b border-[#E2E8E5] px-8 h-14 items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-xs text-slate-500 min-w-0">
            <span className="font-medium text-slate-700">{roleTitle}</span>
            <span aria-hidden="true">/</span>
            <span className="text-[#14532D] font-medium truncate">
              {activeNav?.label || 'Details'}
            </span>
          </div>
          <div className="text-xs text-slate-500 whitespace-nowrap shrink-0">
            Signed in as <strong className="text-slate-800">{user?.fullName}</strong>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>

        <footer className="px-4 sm:px-6 lg:px-8 py-4 border-t border-[#E2E8E5] bg-white text-xs text-slate-500 flex flex-wrap items-center justify-between gap-2">
          <span>Saaf Karachi — Report it. Prioritize it. Assign it. Verify it.</span>
          <span>Not an official municipal service.</span>
        </footer>
      </div>
    </div>
  );
}
