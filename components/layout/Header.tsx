'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { LogIn, User as UserIcon } from 'lucide-react';
import { useAuth } from '@/components/auth/AuthProvider';
import { SHELL_CONFIG } from '@/config/homepage';

export interface HeaderProps {
  transparent?: boolean;
  onAiClick?: () => void;
}

function emailAvatarColor(email: string): string {
  // Deterministic, brand-friendly pastel derived from the email hash.
  const hue = Array.from(email).reduce((acc, ch) => acc + ch.charCodeAt(0), 0) % 360;
  return `hsl(${hue} 65% 55%)`;
}

function emailInitial(email: string): string {
  return (email[0] ?? '?').toUpperCase();
}

export function Header({ transparent = false, onAiClick }: HeaderProps) {
  const [scrolled, setScrolled] = useState(false);
  const isTransparent = transparent && !scrolled;
  const { user, isAuthenticated, signOut, hydrated } = useAuth();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > SHELL_CONFIG.HEADER_SCROLL_THRESHOLD);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    function onPointerOutside(e: MouseEvent | TouchEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', onPointerOutside);
    document.addEventListener('touchstart', onPointerOutside, { passive: true });
    return () => {
      document.removeEventListener('mousedown', onPointerOutside);
      document.removeEventListener('touchstart', onPointerOutside);
    };
  }, [menuOpen]);

  function onSignOut() {
    signOut();
    setMenuOpen(false);
    router.replace('/');
  }

  const navTextColor = isTransparent ? 'text-white' : 'text-brand-ink';

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-200 ${
        isTransparent ? 'bg-transparent' : 'bg-white/95 backdrop-blur-md shadow-md'
      }`}
      style={{ height: SHELL_CONFIG.HEADER_HEIGHT_PX }}
    >
      <div className="mx-auto max-w-7xl h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between">
        <Link
          href="/"
          className={`text-xl font-bold tracking-tight ${navTextColor}`}
        >
          <span className="text-brand-primary">Wander</span>
          <span className={isTransparent ? 'text-white' : 'text-brand-ink'}>China</span>
        </Link>

        <nav
          className={`flex items-center gap-4 md:gap-6 text-sm font-medium ${navTextColor}`}
          aria-label="Primary navigation"
        >
          <Link href="/guides" className="hidden md:inline hover:text-brand-primary transition-colors">
            Guides
          </Link>
          <Link href="/community" className="hidden md:inline hover:text-brand-primary transition-colors">
            Community
          </Link>
          <Link href="/ai" className="hidden md:inline hover:text-brand-primary transition-colors">
            AI Planner
          </Link>
          <button
            type="button"
            onClick={onAiClick}
            className="hidden md:inline-flex items-center gap-1.5 rounded-full bg-brand-primary px-4 py-2 text-white hover:bg-indigo-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary focus-visible:ring-offset-2"
            aria-label="Open AI Assistant"
          >
            <span aria-hidden="true">✨</span>
            <span>Ask AI</span>
          </button>

          {/* Pre-hydration skeleton — same dimensions as the real controls to avoid layout shift */}
          {!hydrated && (
            <span
              aria-hidden="true"
              data-testid="auth-skeleton"
              className="ml-1 inline-block h-9 w-24 rounded-full bg-slate-200 animate-pulse"
            />
          )}

          {/* Auth UI — visible at all viewports once hydrated */}
          {hydrated && !isAuthenticated && (
            <Link
              href="/login"
              className={`ml-1 inline-flex items-center gap-1.5 rounded-full text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary focus-visible:ring-offset-2 min-h-[44px] md:min-h-0 ${
                isTransparent
                  ? 'bg-white/15 text-white hover:bg-white/25 px-3 md:px-4'
                  : 'bg-brand-primary text-white hover:bg-indigo-700 px-3 md:px-4 py-2'
              }`}
            >
              <LogIn size={16} aria-hidden="true" className="md:hidden" />
              <span className="hidden md:inline">Sign in</span>
              <span className="sr-only md:hidden">Sign in</span>
            </Link>
          )}

          {hydrated && isAuthenticated && user && (
            <div ref={menuRef} className="relative ml-1">
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                className={`flex items-center gap-2 rounded-full pl-1 pr-3 py-1 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary focus-visible:ring-offset-2 min-h-[44px] md:min-h-0 ${
                  isTransparent
                    ? 'bg-white/15 hover:bg-white/25 text-white'
                    : 'bg-slate-100 hover:bg-slate-200 text-brand-ink'
                }`}
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                aria-label="User menu"
              >
                {user.status === 'email_unverified' ? (
                  <UserIcon
                    size={20}
                    aria-hidden="true"
                    className="md:hidden text-amber-600"
                  />
                ) : (
                  <span
                    aria-hidden="true"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold text-white"
                    style={{ backgroundColor: emailAvatarColor(user.email) }}
                  >
                    {emailInitial(user.email)}
                  </span>
                )}
                <span className="hidden md:inline max-w-[140px] truncate">{user.email}</span>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <polyline points="6 9 12 15 18 9" />
                </svg>
              </button>
              {menuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 top-full mt-2 w-56 max-w-[calc(100vw-2rem)] rounded-xl border border-slate-200 bg-white shadow-lg overflow-hidden z-50"
                >
                  <div className="px-4 py-3 border-b border-slate-100">
                    <p className="text-xs text-brand-muted">Signed in as</p>
                    <p className="text-sm font-medium text-brand-ink truncate">{user.email}</p>
                    {user.status === 'email_unverified' && (
                      <p className="mt-1 text-xs text-amber-700">Email not verified</p>
                    )}
                  </div>
                  {user.status === 'email_unverified' && (
                    <Link
                      href={`/verify-email?email=${encodeURIComponent(user.email)}`}
                      role="menuitem"
                      onClick={() => setMenuOpen(false)}
                      className="block px-4 py-2.5 text-sm text-brand-ink hover:bg-slate-50 min-h-[44px] flex items-center"
                    >
                      Verify email
                    </Link>
                  )}
                  <button
                    type="button"
                    role="menuitem"
                    onClick={onSignOut}
                    className="w-full text-left px-4 py-2.5 text-sm text-rose-700 hover:bg-rose-50 min-h-[44px]"
                  >
                    Sign out
                  </button>
                </div>
              )}
            </div>
          )}
        </nav>
      </div>
    </header>
  );
}
