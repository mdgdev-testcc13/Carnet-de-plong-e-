/**
 * Types « métier » utilisés par l'interface.
 * Les vues SQL renvoient des colonnes typées nullables par Supabase : on les
 * convertit vers ces types non nullables (les contraintes SQL le garantissent).
 */
import type { Database } from './database.types'

type Tables = Database['public']['Tables']

export type TechnicalValue = string | number | string[]
export type TechnicalParams = Record<string, TechnicalValue>

export type Dive = Omit<Tables['dives']['Row'], 'technical'> & {
  technical: TechnicalParams
}

export type DiveEntry = Dive & {
  dive_number: number
  photo_count: number
  cover_path: string | null
}

export type DivePhoto = Tables['dive_photos']['Row']
export type Profile = Tables['profiles']['Row']
export type Passport = Tables['passports']['Row']

export type StampShape = 'round' | 'rect' | 'hex'
export type StampInk = 'lagoon' | 'teal' | 'blue' | 'indigo' | 'crimson'

export type PassportStamp = Omit<Tables['passport_stamps']['Row'], 'shape' | 'ink'> & {
  shape: StampShape
  ink: StampInk
}

export type DocumentCategory =
  | 'certification'
  | 'specialty'
  | 'card'
  | 'license'
  | 'medical'
  | 'insurance'
  | 'other'

export type DiveDocument = Omit<Tables['documents']['Row'], 'category'> & {
  category: DocumentCategory
}

export type DiveStats = {
  /** Total, historique antérieur au carnet numérique compris */
  total_dives: number
  total_minutes: number
  /** Plongées enregistrées dans l'application */
  logged_dives: number
  prior_dives: number
  prior_minutes: number
  max_depth_m: number | null
  last_dive_at: string | null
  record_dive_id: string | null
  record_site_name: string | null
  record_started_at: string | null
}

/** Valeurs saisies dans le formulaire de plongée (avant conversion). */
export type DiveInput = {
  started_at: string
  duration_min: number
  max_depth_m: number
  site_name: string
  location: string | null
  latitude: number | null
  longitude: number | null
  map_url: string | null
  buddy: string | null
  dive_center: string | null
  notes: string | null
  technical: TechnicalParams
  /** Code pays ISO (ex. « FR », « EG ») : visas du passeport */
  country_code: string | null
  /** Espèces observées : aquarium */
  species: string[]
  /** Appréciation de 1 à 5 étoiles */
  rating?: number | null
}

export type DiveValidation = Tables['dive_validations']['Row']

/** Échantillon de profil : [secondes, profondeur (m), température (°C) | null] */
export type ProfileSample = [number, number, number | null]

export type DiveProfile = Omit<Tables['dive_profiles']['Row'], 'samples'> & {
  samples: ProfileSample[]
}

export type GearKind = 'regulator' | 'bcd' | 'computer' | 'tank' | 'suit' | 'fins' | 'mask' | 'light' | 'other'

/** Opération d'entretien périodique (révision détendeur, requalification bouteille…) */
export type MaintenanceItem = {
  id: string
  label: string
  /** Date de la dernière révision (AAAA-MM-JJ) */
  last_done: string | null
  interval_months: number
}

export type Gear = Omit<Tables['gear']['Row'], 'kind' | 'maintenance'> & {
  kind: GearKind
  maintenance: MaintenanceItem[]
}

export type TrainingSkill = Tables['training_skills']['Row']
export type FavoriteSite = Tables['favorite_sites']['Row']

export type EmergencyContact = { name: string; phone: string; relation?: string }

/** Fiche d'urgence : chaque information est facultative, le plongeur choisit ce qu'il y met. */
export type EmergencyData = {
  contacts?: EmergencyContact[]
  blood_type?: string
  allergies?: string
  conditions?: string
  medications?: string
  insurance?: string
  insurance_phone?: string
  licence?: string
  doctor?: string
  notes?: string
}

export type PackingItem = { id: string; label: string }

export type Buddy = { buddy_id: string; display_name: string; certification_level: string | null; club: string | null; since: string }

export type DiveShareSnapshot = {
  sharer_name: string
  started_at: string
  duration_min: number
  max_depth_m: number
  site_name: string
  location: string | null
  country_code: string | null
  dive_center: string | null
  species: string[]
  technical: TechnicalParams
}

export type DiveShare = Omit<Tables['dive_shares']['Row'], 'snapshot' | 'status'> & {
  snapshot: DiveShareSnapshot
  status: 'pending' | 'accepted' | 'declined'
}

/** Chiffres globaux du site (fonction `admin_stats`, réservée à l'administrateur) */
export type MonthCount = { month: string; count: number }
export type AdminStats = {
  generated_at: string
  users: { total: number; confirmed: number; new_7d: number; new_30d: number; active_7d: number; active_30d: number; with_dives: number }
  dives: { total: number; minutes: number; new_7d: number; new_30d: number; max_depth: number | null; prior: number }
  usage: {
    photos: number
    documents: number
    gear: number
    skills: number
    favorites: number
    emergency_cards: number
    buddy_links: number
    shares_accepted: number
    validations_signed: number
    computer_profiles: number
  }
  signups_by_month: MonthCount[]
  dives_by_month: MonthCount[]
  levels: { label: string; count: number }[]
  countries: { code: string; count: number }[]
  storage: { database_bytes: number; buckets: { bucket: string; count: number; bytes: number }[] }
}
