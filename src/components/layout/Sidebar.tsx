import { NavLink, Link } from 'react-router'
import { LogOut, Plus } from 'lucide-react'
import { navGroups, SIDEBAR_MAIN, type NavItem } from './nav'
import { Logo } from '../Brand'
import { cn } from '../ui/cn'
import { Avatar } from '../Avatar'
import { useAuth } from '@/hooks/useAuth'
import { useDisplayName, useProfile } from '@/hooks/useProfile'
import { useIsAdmin } from '@/hooks/useAdmin'

/** Navigation latérale (ordinateur / tablette paysage). */
export function Sidebar() {
  const { signOut } = useAuth()
  const name = useDisplayName()
  const { data: profile } = useProfile()
  const isAdmin = useIsAdmin().data === true

  return (
    <aside className="sticky top-0 hidden h-dvh w-72 shrink-0 flex-col border-r border-slate-200/70 bg-white/70 px-5 py-6 backdrop-blur lg:flex">
      <Link to="/" className="flex items-center gap-3 px-2">
        <Logo />
        <div className="leading-tight">
          <p className="text-[17px] font-extrabold tracking-tight text-slate-900">Carnet</p>
          <p className="text-xs font-semibold text-slate-500">de plongée</p>
        </div>
      </Link>

      <Link
        to="/dives/new"
        className="mt-8 flex h-12 items-center justify-center gap-2 rounded-2xl bg-gradient-to-b from-ocean-500 to-ocean-700 font-semibold text-white shadow-[0_8px_20px_-8px_rgb(29_89_174/0.7)] transition hover:to-ocean-800 active:scale-[0.98]"
      >
        <Plus className="size-5" strokeWidth={2.5} />
        Nouvelle plongée
      </Link>

      <nav aria-label="Navigation principale" className="-mx-2 mt-6 flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-2 pb-4">
        {SIDEBAR_MAIN.map((item) => (
          <SideLink key={item.to} {...item} />
        ))}
        {navGroups(isAdmin).map((group) => (
          <div key={group.label} className="mt-4 flex flex-col gap-0.5">
            <p className="px-3.5 pb-1 text-[11px] font-bold tracking-wider text-slate-400 uppercase">{group.label}</p>
            {group.items.map((item) => (
              <SideLink key={item.to} {...item} compact />
            ))}
          </div>
        ))}
      </nav>

      <div className="mt-2 flex shrink-0 items-center gap-3 rounded-2xl border border-slate-200/70 bg-white p-3">
        <Avatar className="size-10 text-sm" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold text-slate-900">{name}</p>
          <p className="truncate text-xs text-slate-500">{profile?.certification_level || 'Plongeur'}</p>
        </div>
        <button
          type="button"
          onClick={() => void signOut()}
          className="grid size-9 place-items-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          aria-label="Se déconnecter"
          title="Se déconnecter"
        >
          <LogOut className="size-[18px]" />
        </button>
      </div>
    </aside>
  )
}

function SideLink({ to, label, icon: Icon, end, compact }: NavItem & { compact?: boolean }) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        cn(
          'flex shrink-0 items-center gap-3 rounded-2xl px-3.5 font-semibold transition',
          compact ? 'h-10 text-[14px]' : 'h-11 text-[15px]',
          isActive ? 'bg-ocean-50 text-ocean-700' : 'text-slate-600 hover:bg-slate-900/5 hover:text-slate-900',
          to === '/emergency' && !isActive && 'text-rose-600',
        )
      }
    >
      <Icon className="size-5" aria-hidden />
      {label}
    </NavLink>
  )
}
