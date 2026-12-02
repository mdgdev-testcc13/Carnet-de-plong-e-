import type { ReactNode } from 'react'
import { Logo, WaveDecor } from '@/components/Brand'

type Props = { title: string; subtitle?: ReactNode; children: ReactNode; footer?: ReactNode }

export function AuthLayout({ title, subtitle, children, footer }: Props) {
  return (
    <div className="min-h-dvh bg-foam lg:grid lg:grid-cols-[1.1fr_1fr]">
      {/* Bandeau océan */}
      <div className="relative overflow-hidden bg-gradient-to-br from-ocean-950 via-ocean-900 to-ocean-700 px-6 pt-[max(2.5rem,env(safe-area-inset-top))] pb-24 text-white lg:flex lg:flex-col lg:justify-between lg:p-14">
        <WaveDecor />
        <div className="relative flex items-center gap-3">
          <Logo className="size-11" />
          <div className="leading-tight">
            <p className="text-lg font-extrabold">Carnet</p>
            <p className="text-sm text-ocean-200">de plongée</p>
          </div>
        </div>
        <div className="relative mt-10 max-w-md lg:mt-0">
          <h2 className="text-3xl leading-tight font-extrabold tracking-tight lg:text-5xl">
            Chaque immersion
            <br />
            <span className="text-lagoon-300">mérite son tampon.</span>
          </h2>
          <p className="mt-4 hidden text-lg text-ocean-100/80 lg:block">
            Consignez vos plongées, suivez vos heures et votre record de profondeur, gardez vos brevets à portée de main.
          </p>
        </div>
        <p className="relative hidden text-sm text-ocean-200/70 lg:block">Vos données sont privées et protégées.</p>
      </div>

      {/* Formulaire */}
      <div className="relative -mt-14 px-4 pb-10 lg:mt-0 lg:flex lg:items-center lg:justify-center lg:p-12">
        <div className="card mx-auto w-full max-w-md p-6 sm:p-8 lg:border-none lg:bg-transparent lg:shadow-none">
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">{title}</h1>
          {subtitle && <p className="mt-1 text-[15px] text-slate-500">{subtitle}</p>}
          <div className="mt-6">{children}</div>
        </div>
        {footer && <div className="mx-auto mt-6 max-w-md text-center text-[15px] text-slate-600">{footer}</div>}
      </div>
    </div>
  )
}

export function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-5" aria-hidden>
      <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.2-2.1 3.5-5.1 3.5-8.7Z" />
      <path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24Z" />
      <path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6h-4a12 12 0 0 0 0 10.8l4-3.1Z" />
      <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.9 3.6-4.9 6.7-4.9Z" />
    </svg>
  )
}
