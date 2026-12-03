import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client'
import '@fontsource-variable/plus-jakarta-sans'
import '@fontsource/special-elite'
import './index.css'
import { queryClient } from '@/lib/queryClient'
import { PERSIST_MAX_AGE, persister, shouldPersistQuery } from '@/lib/offline/persist'
import { isSupabaseConfigured } from '@/lib/supabase'
import { AuthProvider } from '@/hooks/useAuth'
import { ToastProvider } from '@/components/ui/Toast'
import { AppRoutes } from '@/routes'
import ConfigMissingPage from '@/pages/ConfigMissingPage'
import { applyHeadIcons, getLogo } from '@/lib/logos'
import { applyTheme } from '@/lib/theme'

applyHeadIcons(getLogo())
applyTheme()

// basename : gère le sous-chemin GitHub Pages (/<nom-du-depot>/)
const basename = import.meta.env.BASE_URL.replace(/\/$/, '') || '/'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {isSupabaseConfigured ? (
      <PersistQueryClientProvider
        client={queryClient}
        persistOptions={{
          persister,
          maxAge: PERSIST_MAX_AGE,
          buster: 'v2',
          dehydrateOptions: { shouldDehydrateQuery: shouldPersistQuery },
        }}
      >
        <BrowserRouter basename={basename}>
          <ToastProvider>
            <AuthProvider>
              <AppRoutes />
            </AuthProvider>
          </ToastProvider>
        </BrowserRouter>
      </PersistQueryClientProvider>
    ) : (
      <ConfigMissingPage />
    )}
  </StrictMode>,
)
