import { NavLink, Link } from 'react-router'
import { Plus } from 'lucide-react'
import { NAV_ITEMS } from './nav'
import { cn } from '../ui/cn'

/** Barre de navigation mobile : 4 onglets (dont « Plus ») + bouton central « ajouter une plongée ». */
export function BottomNav() {
  const [home, logbook, passport, more] = NAV_ITEMS
  const left = [home!, logbook!]
  const right = [passport!, more!]

  return (
    <nav
      aria-label="Navigation principale"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200/70 bg-white/85 pb-safe backdrop-blur-xl lg:hidden"
    >
      <div className="mx-auto grid h-16 max-w-md grid-cols-5 items-center px-2">
        {left.map((item) => (
          <Tab key={item.to} {...item} />
        ))}
        <div className="flex justify-center">
          <Link
            to="/dives/new"
            aria-label="Ajouter une plongée"
            className="-mt-7 grid size-14 place-items-center rounded-2xl bg-gradient-to-b from-ocean-500 to-ocean-800 text-white shadow-[0_10px_24px_-8px_rgb(29_89_174/0.8)] ring-4 ring-foam transition active:scale-95"
          >
            <Plus className="size-7" strokeWidth={2.5} />
          </Link>
        </div>
        {right.map((item) => (
          <Tab key={item.to} {...item} />
        ))}
      </div>
    </nav>
  )
}

function Tab({ to, label, icon: Icon, end }: (typeof NAV_ITEMS)[number]) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        cn(
          'flex flex-col items-center gap-1 rounded-2xl py-1.5 text-[11px] font-semibold transition',
          isActive ? 'text-ocean-700' : 'text-slate-400 hover:text-slate-600',
        )
      }
    >
      {({ isActive }) => (
        <>
          <span className={cn('grid h-7 w-12 place-items-center rounded-full transition', isActive && 'bg-ocean-100')}>
            <Icon className="size-[22px]" strokeWidth={isActive ? 2.4 : 2} aria-hidden />
          </span>
          {label}
        </>
      )}
    </NavLink>
  )
}
