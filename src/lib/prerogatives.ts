/**
 * Prérogatives par niveau (profondeurs maximales) et objectifs de formation par défaut.
 *
 * Repères : Code du sport (plongée à l'air en milieu naturel, France) pour les niveaux
 * FFESSM / CMAS, standards des organismes pour PADI / SSI. Indicatif seulement :
 * le directeur de plongée et la structure décident des conditions réelles.
 */
import { TECH } from './technical-fields'
import type { TechnicalParams } from './types'

export type Prerogative = {
  id: string
  label: string
  /** Résumé court : « PE40 · PA20 » */
  short: string
  /** Profondeur max en plongée encadrée (m) */
  guided: number
  /** Profondeur max en autonomie (m), null si pas d'autonomie */
  autonomous: number | null
  description: string
}

export const PREROGATIVES_DISCLAIMER =
  "Indicatif, d'après le Code du sport et les standards des organismes. Le directeur de plongée, la structure et les conditions du jour décident."

const P = {
  bapteme: { id: 'bapteme', label: 'Baptême', short: '6 m', guided: 6, autonomous: null, description: 'Découverte, toujours accompagné d’un moniteur, 6 m maximum.' },
  pe12: { id: 'pe12', label: 'PE12', short: 'PE12', guided: 12, autonomous: null, description: 'Plongée encadrée jusqu’à 12 m.' },
  pa12: { id: 'pa12', label: 'PA12', short: 'PE12 · PA12', guided: 12, autonomous: 12, description: 'Plongée encadrée ou autonome jusqu’à 12 m.' },
  n1: { id: 'n1', label: 'Niveau 1', short: 'PE20', guided: 20, autonomous: null, description: 'Plongée encadrée jusqu’à 20 m.' },
  pa20: { id: 'pa20', label: 'PA20', short: 'PA20', guided: 20, autonomous: 20, description: 'Plongée autonome jusqu’à 20 m (sous la responsabilité d’un directeur de plongée).' },
  n2: { id: 'n2', label: 'Niveau 2', short: 'PE40 · PA20', guided: 40, autonomous: 20, description: 'Encadré jusqu’à 40 m, autonome jusqu’à 20 m avec un directeur de plongée.' },
  pa40: { id: 'pa40', label: 'PA40', short: 'PE40 · PA40', guided: 40, autonomous: 40, description: 'Plongée autonome jusqu’à 40 m.' },
  n3: { id: 'n3', label: 'Niveau 3', short: 'PE60 · PA60', guided: 60, autonomous: 60, description: 'Autonome jusqu’à 60 m (au-delà de 40 m : sur décision du directeur de plongée).' },
  n4: { id: 'n4', label: 'Niveau 4 – Guide de palanquée', short: 'GP · PA60', guided: 60, autonomous: 60, description: 'Guide une palanquée jusqu’à 40 m, autonome jusqu’à 60 m.' },
  n5: { id: 'n5', label: 'Niveau 5 – Directeur de plongée', short: 'DP · PA60', guided: 60, autonomous: 60, description: 'Dirige des plongées d’exploration, autonome jusqu’à 60 m.' },
  moniteur: { id: 'moniteur', label: 'Moniteur', short: 'E1 → E4', guided: 60, autonomous: 60, description: 'Enseigne selon sa qualification (E1 à E4).' },
  ow: { id: 'ow', label: 'Open Water', short: '18 m', guided: 18, autonomous: 18, description: 'Plongée avec un binôme de même niveau jusqu’à 18 m (en France : PE20 · PA12).' },
  aow: { id: 'aow', label: 'Advanced Open Water', short: '30 m', guided: 30, autonomous: 30, description: 'Jusqu’à 30 m avec un binôme (en France : PE40 · PA20 avec la spécialité profonde).' },
  rescue: { id: 'rescue', label: 'Rescue Diver', short: '30 m', guided: 30, autonomous: 30, description: 'Sauvetage et assistance ; profondeur de l’Advanced (30 m).' },
  divemaster: { id: 'divemaster', label: 'Divemaster', short: '40 m', guided: 40, autonomous: 40, description: 'Professionnel encadrant, jusqu’à 40 m.' },
  cmas1: { id: 'cmas1', label: 'CMAS 1 étoile', short: 'PE20', guided: 20, autonomous: null, description: 'Équivalent Niveau 1 : encadré jusqu’à 20 m.' },
  cmas2: { id: 'cmas2', label: 'CMAS 2 étoiles', short: 'PE40 · PA20', guided: 40, autonomous: 20, description: 'Équivalent Niveau 2.' },
  cmas3: { id: 'cmas3', label: 'CMAS 3 étoiles', short: 'PA60', guided: 60, autonomous: 60, description: 'Équivalent Niveau 3.' },
} satisfies Record<string, Prerogative>

/** Correspondance texte libre → prérogatives (l'ordre compte : du plus précis au plus général). */
const MATCHERS: [RegExp, Prerogative][] = [
  [/initiateur|\bmf\s*[12]\b|moniteur|instructeur|instructor|\be[1-4]\b|\bbees\b|\bdejeps\b/, P.moniteur],
  [/divemaster|dive master/, P.divemaster],
  [/niveau\s*5|\bn\s*5\b|directeur de plong/, P.n5],
  [/niveau\s*4|\bn\s*4\b|guide de palanqu|\bgp\b/, P.n4],
  [/niveau\s*3|\bn\s*3\b|\bpa\s*60\b|3\s*(?:\*|etoiles?|étoiles?)/, P.n3],
  [/\bpa\s*40\b/, P.pa40],
  [/niveau\s*2|\bn\s*2\b|\bpe\s*40\b|2\s*(?:\*|etoiles?|étoiles?)/, P.n2],
  [/\bpa\s*20\b/, P.pa20],
  [/niveau\s*1|\bn\s*1\b|\bpe\s*20\b|1\s*(?:\*|etoile|étoile)/, P.n1],
  [/\bpa\s*12\b/, P.pa12],
  [/\bpe\s*12\b/, P.pe12],
  [/rescue/, P.rescue],
  [/advanced|\baow\b/, P.aow],
  [/open\s*water|\bow\b/, P.ow],
  [/bapt[eê]me/, P.bapteme],
]

export function prerogativeFor(level: string | null | undefined): Prerogative | null {
  if (!level) return null
  const text = level.toLowerCase()
  if (/cmas/.test(text)) {
    if (/3/.test(text)) return P.cmas3
    if (/2/.test(text)) return P.cmas2
    if (/1/.test(text)) return P.cmas1
  }
  return MATCHERS.find(([re]) => re.test(text))?.[1] ?? null
}

export const ALL_PREROGATIVES: Prerogative[] = [P.n1, P.n2, P.n3, P.n4, P.n5, P.moniteur, P.pe12, P.pa12, P.pa20, P.pa40, P.ow, P.aow, P.rescue, P.divemaster]

/**
 * Alerte si une plongée dépasse les prérogatives du niveau déclaré.
 * Pas d'alerte en formation (« Élève ») ni pour un encadrant : la profondeur dépend alors du cursus.
 */
export function depthWarning(p: Prerogative | null, dive: { max_depth_m: number; technical: TechnicalParams }): string | null {
  if (!p) return null
  const role = String(dive.technical[TECH.role] ?? '').toLowerCase()
  if (/él[eè]ve|formation|encadrant|moniteur/.test(role)) return null
  const depth = dive.max_depth_m
  if (/autonome|guide/.test(role) && depth > (p.autonomous ?? 0)) {
    return p.autonomous
      ? `Au-delà de vos prérogatives en autonomie (${p.label} : ${p.autonomous} m).`
      : `Le ${p.label} ne permet pas la plongée en autonomie.`
  }
  if (depth > p.guided) return `Au-delà de la profondeur de votre niveau (${p.label} : ${p.guided} m).`
  return null
}

// -----------------------------------------------------------------------------
// Objectifs de formation par défaut (modifiables par le plongeur)
// -----------------------------------------------------------------------------

export const DEFAULT_OBJECTIVES: Record<string, string[]> = {
  'Niveau 1': [
    'S’équiper et vérifier son matériel',
    'Mise à l’eau (saut droit, bascule arrière)',
    'Équilibrer les oreilles et le masque',
    'Vider son masque',
    'Lâcher et reprendre l’embout',
    'Se stabiliser (poumon-ballast, gilet)',
    'Connaître et utiliser les signes',
    'Remontée contrôlée et palier',
    'Respirer sur la source de secours de l’encadrant',
    'Connaissances : barotraumatismes, prévention, environnement',
  ],
  'Niveau 2': [
    'Préparer et planifier sa plongée',
    'S’orienter (compas, repères naturels)',
    'Remontée assistée d’un équipier',
    'Remontée sans embout (expiration contrôlée)',
    'Donner de l’air à un équipier et remonter',
    'Stabilisation au gilet en pleine eau',
    'Paliers et plongées successives (ordinateur / MN90)',
    'Envoyer un parachute de palier',
    'Connaissances : décompression, essoufflement, narcose',
    'Évoluer en autonomie à 20 m',
  ],
  'Niveau 3': [
    'Organiser et diriger sa palanquée en autonomie',
    'Évoluer dans la zone 40–60 m (narcose)',
    'Assister un équipier en difficulté à 40 m',
    'Remonter un équipier en panne d’air',
    'Tenir un palier en pleine eau au parachute',
    'Planifier une plongée à paliers obligatoires',
    'S’orienter et revenir au point de départ',
    'Connaissances : physiologie, réglementation, matériel',
    'RIFAP (secourisme plongée)',
  ],
  'Niveau 4': [
    'Guider une palanquée jusqu’à 40 m',
    'Briefing et débriefing de palanquée',
    'Remonter un plongeur en difficulté (sauvetage)',
    'Gérer l’air et les paliers de la palanquée',
    'Navigation et retour au mouillage',
    'Épreuves physiques (PMT, capelé, apnée)',
    'Connaissances : réglementation, accidents, matériel, environnement',
    'RIFAP (secourisme plongée)',
  ],
  'Open Water': [
    'Montage et vérification du matériel',
    'Vidage de masque',
    'Récupération du détendeur',
    'Contrôle de la flottabilité',
    'Panne d’air simulée : source d’air alternative',
    'Remontée contrôlée en expiration (CESA)',
    'Navigation au compas',
    'Planifier sa plongée',
  ],
  'Advanced OW': [
    'Plongée profonde (30 m)',
    'Navigation sous-marine',
    'Flottabilité parfaite',
    'Plongée de nuit',
    'Plongée sur épave ou dérivante',
  ],
  Rescue: [
    'Auto-sauvetage',
    'Plongeur paniqué en surface',
    'Plongeur inconscient au fond',
    'Remorquage et insufflations',
    'Sortir un plongeur de l’eau',
    'Gestion d’un accident et oxygénothérapie',
  ],
}

export const TRAINING_LEVELS = Object.keys(DEFAULT_OBJECTIVES)

/** Niveau suivant à préparer à partir du niveau déclaré */
export function nextTrainingLevel(level: string | null | undefined): string {
  const p = prerogativeFor(level)
  switch (p?.id) {
    case 'n1':
    case 'cmas1':
    case 'pe12':
    case 'pa12':
      return 'Niveau 2'
    case 'n2':
    case 'cmas2':
    case 'pa20':
    case 'pa40':
      return 'Niveau 3'
    case 'n3':
    case 'cmas3':
      return 'Niveau 4'
    case 'ow':
      return 'Advanced OW'
    case 'aow':
      return 'Rescue'
    case undefined:
    case 'bapteme':
      return 'Niveau 1'
    default:
      return 'Niveau 4'
  }
}
