import { Logo } from '@/components/Brand'

/** Affiché si les variables d'environnement Supabase ne sont pas renseignées. */
export default function ConfigMissingPage() {
  return (
    <div className="grid min-h-dvh place-items-center bg-foam p-4">
      <div className="card w-full max-w-lg p-6 sm:p-8">
        <Logo className="size-12" />
        <h1 className="mt-5 text-2xl font-extrabold tracking-tight">Configuration Supabase manquante</h1>
        <p className="mt-2 text-[15px] text-slate-600">
          L'application a besoin de l'URL de votre projet Supabase et de sa clé publique.
        </p>
        <ol className="mt-5 list-decimal space-y-2 pl-5 text-[15px] text-slate-700">
          <li>
            Copiez <code className="rounded bg-slate-100 px-1.5 py-0.5 text-sm">.env.example</code> en{' '}
            <code className="rounded bg-slate-100 px-1.5 py-0.5 text-sm">.env.local</code>
          </li>
          <li>
            Renseignez <code className="rounded bg-slate-100 px-1.5 py-0.5 text-sm">VITE_SUPABASE_URL</code> et{' '}
            <code className="rounded bg-slate-100 px-1.5 py-0.5 text-sm">VITE_SUPABASE_PUBLISHABLE_KEY</code>
          </li>
          <li>Relancez <code className="rounded bg-slate-100 px-1.5 py-0.5 text-sm">npm run dev</code></li>
        </ol>
        <p className="mt-5 text-sm text-slate-500">
          En production (GitHub Pages, Vercel, Netlify), ajoutez ces deux variables dans les réglages du service. Voir le README.
        </p>
      </div>
    </div>
  )
}
