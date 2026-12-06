import { Link } from 'react-router'
import { ChevronRight } from 'lucide-react'
import { navGroups } from '@/components/layout/nav'
import { useIncomingShares } from '@/hooks/useBuddies'
import { useIsAdmin } from '@/hooks/useAdmin'
import { PageHeader, SectionTitle } from '@/components/ui/PageHeader'
import { cn } from '@/components/ui/cn'

export default function MorePage() {
  const shares = useIncomingShares()
  const pending = shares.data?.length ?? 0
  const isAdmin = useIsAdmin().data === true
  return (
    <div className="flex flex-col gap-6 animate-fade-up">
      <PageHeader title="Plus" />
      {navGroups(isAdmin).map((group) => (
        <section key={group.label}>
          <SectionTitle>{group.label}</SectionTitle>
          <ul className="card divide-y divide-slate-100 overflow-hidden">
            {group.items.map(({ to, label, icon: Icon, hint }) => (
              <li key={to}>
                <Link to={to} className="flex items-center gap-3 p-4 transition hover:bg-slate-50">
                  <span
                    className={cn(
                      'grid size-10 shrink-0 place-items-center rounded-2xl',
                      to === '/emergency'
                        ? 'bg-rose-50 text-rose-600'
                        : to === '/admin'
                          ? 'bg-indigo-50 text-indigo-600'
                          : 'bg-ocean-50 text-ocean-600',
                    )}
                  >
                    <Icon className="size-5" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] font-semibold text-slate-800">{label}</span>
                    {hint && <span className="block truncate text-[13px] text-slate-500">{hint}</span>}
                  </span>
                  {to === '/buddies' && pending > 0 && (
                    <span className="rounded-full bg-rose-600 px-2 py-0.5 text-xs font-bold text-white">{pending}</span>
                  )}
                  <ChevronRight className="size-5 text-slate-300" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
