import React, { useCallback, useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  BarChart3,
  BookMarked,
  BookOpenText,
  Compass,
  FileSpreadsheet,
  FolderKanban,
  Home,
  LayoutDashboard,
  Layers,
  LogOut,
  Menu,
  Network,
  NotebookPen,
  Presentation,
  Settings,
  Sparkles,
  Target,
  Timer,
  X,
} from 'lucide-react';
import { envConfig } from '../config/env';
import { useOptionalAuth } from '../context/AuthContext';
import { useStudy } from '../context/StudyContext';

interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  group: 'Overview' | 'Practice & Diagnosis' | 'Study Studio' | 'System';
}

export const APP_ROUTES: NavItem[] = [
  { to: '/', label: 'Home', icon: Home, group: 'Overview' },
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, group: 'Overview' },
  { to: '/practice', label: 'Practice', icon: Target, group: 'Practice & Diagnosis' },
  { to: '/mock-tests', label: 'Mock Tests', icon: Timer, group: 'Practice & Diagnosis' },
  { to: '/results', label: 'Results', icon: FileSpreadsheet, group: 'Practice & Diagnosis' },
  { to: '/mistakes', label: 'Mistake Notebook', icon: BookMarked, group: 'Practice & Diagnosis' },
  { to: '/reports', label: 'Reports', icon: BarChart3, group: 'Practice & Diagnosis' },
  { to: '/sources', label: 'Sources', icon: FolderKanban, group: 'Study Studio' },
  { to: '/ai-studio', label: 'AI Studio', icon: Sparkles, group: 'Study Studio' },
  { to: '/flashcards', label: 'Flashcards', icon: Layers, group: 'Study Studio' },
  { to: '/revision-slides', label: 'Revision Slides', icon: Presentation, group: 'Study Studio' },
  { to: '/notes', label: 'Notes / Study Sites', icon: NotebookPen, group: 'Study Studio' },
  { to: '/infographics', label: 'Infographics', icon: Network, group: 'Study Studio' },
  { to: '/concept-stories', label: 'Concept Stories', icon: BookOpenText, group: 'Study Studio' },
  { to: '/settings', label: 'Settings', icon: Settings, group: 'System' },
];

const NAV_GROUPS: NavItem['group'][] = [
  'Overview',
  'Practice & Diagnosis',
  'Study Studio',
  'System',
];

export function AppShell() {
  const [openMenuPath, setOpenMenuPath] = useState<string | null>(null);
  const location = useLocation();
  const mobileMenuOpen = openMenuPath === location.pathname;
  const setMobileMenuOpen = useCallback(
    (open: boolean) => setOpenMenuPath(open ? location.pathname : null),
    [location.pathname]
  );
  const auth = useOptionalAuth();
  const { mistakes, preferences, backendConnected, backendInfo } = useStudy();

  const unresolvedCount = mistakes.filter((m) => m.status !== 'Resolved').length;
  const modeLabel = auth?.isSupabaseConfigured
    ? auth.user
      ? 'Supabase Signed In'
      : 'Sign In Required'
    : backendConnected
    ? `API Live (${backendInfo?.persistenceMode ?? 'demo'})`
    : 'Offline Demo';

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen, setMobileMenuOpen]);

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#FAF8F4] text-[#141B29]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-[#141B29] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        Skip to main content
      </a>

      {/* Desktop Left Sidebar */}
      <aside
        aria-label="Primary navigation"
        className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:w-64 lg:flex-col lg:border-r lg:border-[#E4DFD3] lg:bg-[#F5F2EB]"
      >
        <div className="flex items-center gap-3 border-b border-[#E4DFD3] px-5 py-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#D95D39] text-white shadow-xs">
            <Compass className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <div className="text-base font-extrabold tracking-tight text-[#141B29]">
              {envConfig.appName}
            </div>
            <div className="text-[11px] font-medium text-[#525C6E]">
              Diagnose · Practise · Revise
            </div>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4" aria-label="Sidebar routes">
          <div className="space-y-5">
            {NAV_GROUPS.map((group) => (
              <div key={group}>
                <div className="mb-1.5 px-2.5 text-[11px] font-bold uppercase tracking-wider text-[#525C6E]">
                  {group}
                </div>
                <ul className="space-y-0.5">
                  {APP_ROUTES.filter((item) => item.group === group).map((item) => {
                    const Icon = item.icon;
                    return (
                      <li key={item.to}>
                        <NavLink
                          to={item.to}
                          end={item.to === '/'}
                          className={({ isActive }) =>
                            `flex items-center justify-between rounded-xl px-2.5 py-2 text-sm font-medium transition ${
                              isActive
                                ? 'bg-[#141B29] text-white shadow-xs'
                                : 'text-[#2D3648] hover:bg-[#EAE4D7]'
                            }`
                          }
                        >
                          <span className="flex items-center gap-2.5">
                            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                            <span>{item.label}</span>
                          </span>
                          {item.to === '/mistakes' && unresolvedCount > 0 && (
                            <span className="rounded-full bg-[#D95D39] px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                              {unresolvedCount}
                            </span>
                          )}
                        </NavLink>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        </nav>

        <div className="border-t border-[#E4DFD3] p-3.5">
          <div className="rounded-xl border border-[#E4DFD3] bg-white p-3 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#141B29]">Mode</span>
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                  auth?.isSupabaseConfigured && !auth.user
                    ? 'bg-amber-100 text-amber-900'
                    : 'bg-[#13795B]/10 text-[#13795B]'
                }`}
              >
                {modeLabel}
              </span>
            </div>
            {auth?.isSupabaseConfigured && (
              <div className="flex items-center justify-between gap-2 text-[11px]">
                {auth.user ? (
                  <>
                    <span className="truncate text-[#525C6E]" title={auth.user.email ?? undefined}>
                      {auth.user.email}
                    </span>
                    <button
                      type="button"
                      onClick={() => auth.signOut()}
                      aria-label="Sign out"
                      className="inline-flex shrink-0 items-center gap-1 font-semibold text-[#D95D39] hover:underline"
                    >
                      <LogOut className="h-3 w-3" aria-hidden="true" />
                      <span>Out</span>
                    </button>
                  </>
                ) : (
                  <NavLink
                    to="/settings"
                    className="font-semibold text-[#2B59C3] hover:underline"
                  >
                    Sign in via Settings →
                  </NavLink>
                )}
              </div>
            )}
            <p className="text-xs text-[#525C6E] line-clamp-1">
              Target: {preferences.targetExam}
            </p>
          </div>
        </div>
      </aside>

      {/* Mobile Sticky Header */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-[#E4DFD3] bg-[#FAF8F4]/95 px-4 py-3 backdrop-blur lg:hidden">
        <NavLink to="/" className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#D95D39] text-white">
            <Compass className="h-4 w-4" aria-hidden="true" />
          </div>
          <span className="text-base font-extrabold tracking-tight text-[#141B29]">
            {envConfig.appName}
          </span>
        </NavLink>
        <div className="flex items-center gap-2">
          <span className="rounded-full border border-[#D95D39]/25 bg-[#D95D39]/10 px-2 py-0.5 text-[11px] font-semibold text-[#B84422]">
            {auth?.isSupabaseConfigured
              ? auth.user
                ? 'Synced'
                : 'Auth'
              : backendConnected
              ? 'API'
              : 'Demo'}
          </span>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open all sections menu"
            aria-expanded={mobileMenuOpen}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E4DFD3] bg-white text-[#141B29]"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <div className="lg:pl-64">
        <main
          id="main-content"
          className="mx-auto max-w-6xl px-4 pb-24 pt-5 sm:px-6 lg:px-8 lg:pb-12 lg:pt-8"
        >
          {preferences.showDemoBanner && (
            <div
              role="note"
              className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E4DFD3] bg-[#F3EFE6] px-3.5 py-2 text-xs text-[#2D3648]"
            >
              <span>
                <strong className="font-semibold text-[#141B29]">
                  Demonstration Mode:
                </strong>{' '}
                Sample questions, notes, and mark-loss analytics work offline with no API
                key required.
              </span>
              <NavLink
                to="/settings"
                className="font-semibold text-[#2B59C3] underline underline-offset-2 hover:text-[#1D4094]"
              >
                Config & Reset
              </NavLink>
            </div>
          )}
          <Outlet />
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile bottom navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-[#E4DFD3] bg-white/95 backdrop-blur lg:hidden"
      >
        <ul className="grid grid-cols-5">
          <li>
            <NavLink
              to="/"
              end
              className={({ isActive }) =>
                `flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${
                  isActive ? 'text-[#B84422]' : 'text-[#525C6E]'
                }`
              }
            >
              <Home className="h-5 w-5" aria-hidden="true" />
              <span>Home</span>
            </NavLink>
          </li>
          <li>
            <NavLink
              to="/practice"
              className={({ isActive }) =>
                `flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${
                  isActive ? 'text-[#B84422]' : 'text-[#525C6E]'
                }`
              }
            >
              <Target className="h-5 w-5" aria-hidden="true" />
              <span>Practice</span>
            </NavLink>
          </li>
          <li>
            <NavLink
              to="/mistakes"
              className={({ isActive }) =>
                `relative flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${
                  isActive ? 'text-[#B84422]' : 'text-[#525C6E]'
                }`
              }
            >
              <BookMarked className="h-5 w-5" aria-hidden="true" />
              <span>Mistakes</span>
              {unresolvedCount > 0 && (
                <span className="absolute right-3 top-1.5 rounded-full bg-[#D95D39] px-1.5 text-[10px] font-bold text-white">
                  {unresolvedCount}
                </span>
              )}
            </NavLink>
          </li>
          <li>
            <NavLink
              to="/ai-studio"
              className={({ isActive }) =>
                `flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${
                  isActive ? 'text-[#B84422]' : 'text-[#525C6E]'
                }`
              }
            >
              <Sparkles className="h-5 w-5" aria-hidden="true" />
              <span>Studio</span>
            </NavLink>
          </li>
          <li>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="More routes"
              className="flex min-h-[56px] w-full flex-col items-center justify-center gap-0.5 text-[11px] font-semibold text-[#525C6E]"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
              <span>More</span>
            </button>
          </li>
        </ul>
      </nav>

      {/* Mobile Full Route Drawer */}
      {mobileMenuOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="All ExamMastery routes"
          className="fixed inset-0 z-50 flex flex-col justify-end bg-[#141B29]/50 lg:hidden"
        >
          <div className="max-h-[85vh] overflow-y-auto rounded-t-3xl bg-[#FAF8F4] p-5 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b border-[#E4DFD3] pb-3">
              <div>
                <h2 className="text-base font-extrabold text-[#141B29]">
                  All Study Sections
                </h2>
                <p className="text-xs text-[#525C6E]">
                  Text, formulas, practice, and mistake revision tools
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#E4DFD3] bg-white text-[#141B29]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="space-y-4 pb-4">
              {NAV_GROUPS.map((group) => (
                <div key={group}>
                  <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-[#525C6E]">
                    {group}
                  </h3>
                  <div className="grid grid-cols-2 gap-2">
                    {APP_ROUTES.filter((item) => item.group === group).map((item) => {
                      const Icon = item.icon;
                      return (
                        <NavLink
                          key={item.to}
                          to={item.to}
                          end={item.to === '/'}
                          className={({ isActive }) =>
                            `flex items-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold ${
                              isActive
                                ? 'border-[#141B29] bg-[#141B29] text-white'
                                : 'border-[#E4DFD3] bg-white text-[#141B29]'
                            }`
                          }
                        >
                          <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                          <span className="truncate">{item.label}</span>
                        </NavLink>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
