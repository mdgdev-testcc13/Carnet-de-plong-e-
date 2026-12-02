/** Traduit les erreurs Supabase / réseau les plus courantes en messages clairs. */
export function errorMessage(error: unknown): string {
  const raw =
    typeof error === 'string'
      ? error
      : error && typeof error === 'object' && 'message' in error
        ? String((error as { message: unknown }).message)
        : ''

  const map: [RegExp, string][] = [
    [/invalid login credentials/i, 'E-mail ou mot de passe incorrect.'],
    [/email not confirmed/i, "Votre adresse e-mail n'est pas encore confirmée. Vérifiez votre boîte de réception."],
    [/user already registered/i, 'Un compte existe déjà avec cette adresse e-mail.'],
    [/password should be at least/i, 'Le mot de passe doit contenir au moins 8 caractères.'],
    [/same password/i, "Le nouveau mot de passe doit être différent de l'ancien."],
    [/rate limit|too many requests/i, 'Trop de tentatives. Patientez quelques minutes avant de réessayer.'],
    [/failed to fetch|network/i, 'Connexion impossible. Vérifiez votre accès à Internet.'],
    [/payload too large|exceeded the maximum allowed size/i, 'Fichier trop volumineux.'],
    [/mime type .* is not supported|invalid mime/i, 'Format de fichier non accepté.'],
    [/row-level security|permission denied/i, "Action non autorisée sur ces données."],
    [/jwt expired/i, 'Votre session a expiré. Reconnectez-vous.'],
  ]
  for (const [pattern, message] of map) if (pattern.test(raw)) return message
  return raw || 'Une erreur inattendue est survenue.'
}
