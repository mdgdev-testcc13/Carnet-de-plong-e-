import { NavLink, Link } from 'react-router'
import { LogOut, Plus } from 'lucide-react'
import { SIDEBAR_ITEMS } from './nav'
import { Logo } from '../Brand'
import { cn } from '../ui/cn'
import { useAuth } from '@/hooks/useAuth'
import { useDisplayName, useProfile } from '@/hooks/useProfile'
import { initials } from '@/lib/format'

/** Navigation latérale (ordinateur / tablette paysage). */
export function Sidebar() {
  const { signOut } = useAuth()
  const name = useDisplayName()
  const { data: profile } = useProfile()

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

      <nav aria-label="Navigation principale" className="mt-6 flex flex-col gap-1">
        {SIDEBAR_ITEMS.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              cn(
                'flex h-11 items-center gap-3 rounded-2xl px-3.5 text-[15px] font-semibold transition',
                isActive ? 'bg-ocean-50 text-ocean-700' : 'text-slate-600 hover:bg-slate-900/5 hover:text-slate-900',
              )
            }
          >
            <Icon className="size-5" aria-hidden />
            {label}
          </NavLink>
        ))}
      </nav>

      <div className="mt-auto flex items-center gap-3 rounded-2xl border border-slate-200/70 bg-white p-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-gradient-to-br from-lagoon-400 to-ocean-600 text-sm font-bold text-white">
          {initials(name)}
        </span>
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
