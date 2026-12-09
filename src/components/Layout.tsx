import { NavLink, Link, Outlet, useLocation } from 'react-router-dom'
import { useEffect } from 'react'
import { Building2, Cpu, Home, Layers, Moon, Newspaper, Search, Sun } from 'lucide-react'
import { site } from '../lib/site'
import { useData } from '../lib/db'
import { useTheme } from '../hooks/useTheme'
import { HeaderSearch } from './HeaderSearch'
import { DemoBanner } from './ui'
import { fmtDate } from '../lib/format'

const NAV = [
  { to: '/', label: '情報大廳', icon: Home, end: true },
  { to: '/industry-chain', label: '產業鏈地圖', icon: Layers },
  { to: '/companies', label: '企業知識庫', icon: Building2 },
  { to: '/products', label: 'AI 產品', icon: Cpu },
  { to: '/daily', label: '每日情報', icon: Newspaper },
]

function Logo() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden>
      <rect x="1" y="1" width="22" height="22" rx="3" fill="none" stroke="var(--accent)" strokeWidth="1.6" />
      <path d="M6 17V9M10.5 17V6M15 17v-5M19 17v-8" stroke="var(--accent)" strokeWidth="1.8" strokeLinecap="square" />
    </svg>
  )
}

export function Layout() {
  const idx = useData()
  const { theme, toggle } = useTheme()
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[100] focus:rounded focus:bg-surface focus:px-3 focus:py-2">
        跳到主要內容
      </a>
      {idx.db.manifest.demo && <DemoBanner />}
      <header className="sticky top-0 z-40 border-b border-line bg-bg">
        <div className="mx-auto flex h-14 max-w-[1600px] items-center gap-4 px-4 lg:px-6">
          <Link to="/" className="flex shrink-0 items-center gap-2 text-[15px] font-semibold">
            <Logo />
            <span className="hidden sm:inline">{site.name}</span>
            <span className="sm:hidden">{site.short_name}</span>
          </Link>
          <nav aria-label="主要導覽" className="ml-4 hidden h-full items-stretch gap-5 md:flex">
            {NAV.map((n) => (
              <NavLink
                key={n.to}
                to={n.to}
                end={n.end}
                className={({ isActive }) =>
                  `flex items-center border-b-2 pt-0.5 text-sm transition-colors ${isActive ? 'border-accent text-ink' : 'border-transparent text-muted hover:text-ink'}`
                }
              >
                {n.label}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex flex-1 items-center justify-end gap-2">
            <div className="hidden w-full max-w-md sm:block">
              <HeaderSearch />
            </div>
            <Link to="/search" className="rounded-md p-2 text-muted hover:text-ink sm:hidden" aria-label="搜尋">
              <Search size={18} />
            </Link>
            <button
              type="button"
              onClick={toggle}
              className="rounded-md p-2 text-muted hover:bg-surface-2 hover:text-ink"
              aria-label={theme === 'dark' ? '切換為淺色模式' : '切換為深色模式'}
            >
              {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            </button>
          </div>
        </div>
      </header>

      <main id="main" className="mx-auto w-full max-w-[1600px] flex-1 px-4 pt-5 pb-24 md:pb-12 lg:px-6">
        <Outlet />
      </main>

      <footer className="border-t border-line pb-20 md:pb-0">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center gap-x-6 gap-y-1 px-4 py-5 text-xs text-faint lg:px-6">
          <span>
            © {new Date().getFullYear()} {site.name} · {site.tagline}
          </span>
          <span>資料更新：{fmtDate(idx.db.manifest.data_updated_at)}</span>
          <span>本站為產業知識平台，不提供投資建議。</span>
          <Link to="/about" className="hover:text-ink">
            關於本站與資料原則
          </Link>
        </div>
      </footer>

      {/* mobile bottom navigation */}
      <nav aria-label="行動版導覽" className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-line bg-bg pb-[env(safe-area-inset-bottom)] md:hidden">
        {NAV.map((n) => (
          <NavLink
            key={n.to}
            to={n.to}
            end={n.end}
            className={({ isActive }) => `flex h-14 min-w-0 flex-col items-center justify-center gap-0.5 text-[11px] whitespace-nowrap ${isActive ? 'text-accent' : 'text-muted'}`}
          >
            <n.icon size={18} strokeWidth={1.75} aria-hidden />
            {n.label}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
