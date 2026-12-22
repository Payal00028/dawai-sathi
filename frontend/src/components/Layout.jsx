import { useState } from 'react';
import { Link, useLocation, Outlet } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import {
  Home,
  Users,
  Pill,
  Clock,
  Upload,
  AlertCircle,
  Volume2,
  Settings as SettingsIcon,
  LogOut,
  User,
} from 'lucide-react';

const NAV_ITEMS = [
  { path: '/', icon: Home, label: 'Dashboard' },
  { path: '/family', icon: Users, label: 'Members / Patients' },
  { path: '/medicines', icon: Pill, label: 'Medicines' },
  { path: '/schedule', icon: Clock, label: 'Medicine Schedule' },
  { path: '/upload', icon: Upload, label: 'Prescription Scanning' },
  { path: '/alerts', icon: AlertCircle, label: 'Alerts & Notifications' },
  { path: '/elder', icon: Volume2, label: 'Elder Mode' },
  { path: '/settings', icon: SettingsIcon, label: 'Settings' },
  { path: '/profile', icon: User, label: 'Profile & Account' },
];

export default function Layout() {
  const { user, household, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const location = useLocation();

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      {/* Top Bar */}
      <header className="h-16 border-b border-gray-200 bg-white px-6 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-4">
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="p-2 text-gray-500 hover:text-gray-700 lg:hidden"
            aria-label="Open sidebar"
          >
            <span className="w-6 h-6">
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </span>
          </button>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-dawa-600 rounded-lg flex items-center justify-center text-white font-bold">
              DS
            </div>
            <span className="font-bold text-dawa-900 text-lg tracking-tight">Dawai Saathi</span>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button
            className="p-2 text-gray-500 hover:text-gray-700 relative"
            aria-label="Notifications"
          >
            <span className="w-5 h-5 text-gray-600">
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v-.351C7 6.766 9.12 9 12 9s5-2.234 5-4.649V5a2 2 0 10-4 0v3.5c0 .894-.45 1.573-1.105 2.057V18a2 2 0 11-4 0v-3.842c0-.699.17-1.395.458-2.032L17 17z" />
              </svg>
            </span>
            <span className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full border border-white"></span>
          </button>
        </div>
      </header>

      <div className="flex-1 flex">
        {/* Sidebar */}
        <aside
          className={`w-64 bg-white border-r border-gray-200 shrink-0 transition-all duration-300 ${
            sidebarOpen ? 'translate-x-0' : '-translate-full'
          } lg:translate-x-0`}
        >
          <div className="flex h-16 items-center justify-between px-6 border-b border-gray-200">
            <button
              onClick={() => setSidebarOpen(false)}
              className="p-2 text-gray-500 hover:text-gray-700 lg:hidden"
              aria-label="Close sidebar"
            >
              <span className="w-6 h-6">
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </span>
            </button>
          </div>

          <nav className="mt-6 px-4 space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = location.pathname === item.path || location.pathname.startsWith(item.path + '/');
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-dawa-50 text-dawa-600'
                      : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="absolute bottom-0 w-full p-4 border-t border-gray-200 bg-white">
            <div className="flex items-center gap-3 px-4 py-2">
              <div className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center text-gray-600">
                {user?.name?.charAt(0).toUpperCase() || 'U'}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-gray-900 truncate">{user?.name || 'User'}</p>
                <p className="text-xs text-gray-500 truncate">{user?.email || ''}</p>
              </div>
              <button
                onClick={logout}
                className="text-xs text-red-600 hover:text-red-800 font-medium py-1"
              >
                Sign out
              </button>
            </div>
            {household && (
              <div className="mt-3 px-4">
                <p className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-1">Household</p>
                <p className="text-sm text-gray-700">{household.name}</p>
              </div>
            )}
          </div>
        </aside>

        {/* Mobile overlay */}
        {!sidebarOpen && (
          <div className="fixed inset-0 z-30 bg-black/50 lg:hidden" onClick={() => setSidebarOpen(true)} />
        )}

        {/* Main Content */}
        <main className="flex-1 overflow-y-auto p-6 lg:p-8 min-h-0">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
