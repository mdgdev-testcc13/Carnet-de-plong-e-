/**
 * Types de la base Supabase.
 *
 * Écrits à la main pour correspondre à supabase/migrations/20261202000000_init.sql.
 * Vous pouvez les régénérer automatiquement :
 *   npx supabase gen types typescript --project-id <ref> --schema public > src/lib/database.types.ts
 */

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string
          display_name: string | null
          certification_level: string | null
          club: string | null
          email_reminders: boolean
          prior_dives: number
          prior_minutes: number
          packing_list: Json
          buddy_code: string
          created_at: string
          updated_at: string
        }
        Insert: {
          id: string
          display_name?: string | null
          certification_level?: string | null
          club?: string | null
          email_reminders?: boolean
          prior_dives?: number
          prior_minutes?: number
          packing_list?: Json
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          display_name?: string | null
          certification_level?: string | null
          club?: string | null
          email_reminders?: boolean
          prior_dives?: number
          prior_minutes?: number
          packing_list?: Json
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      dives: {
        Row: {
          id: string
          user_id: string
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
          technical: Json
          country_code: string | null
          species: string[]
          rating: number | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id?: string
          started_at: string
          duration_min: number
          max_depth_m: number
          site_name: string
          location?: string | null
          latitude?: number | null
          longitude?: number | null
          map_url?: string | null
          buddy?: string | null
          dive_center?: string | null
          notes?: string | null
          technical?: Json
          country_code?: string | null
          species?: string[]
          rating?: number | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          started_at?: string
          duration_min?: number
          max_depth_m?: number
          site_name?: string
          location?: string | null
          latitude?: number | null
          longitude?: number | null
          map_url?: string | null
          buddy?: string | null
          dive_center?: string | null
          notes?: string | null
          technical?: Json
          country_code?: string | null
          species?: string[]
          rating?: number | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      dive_photos: {
        Row: {
          id: string
          dive_id: string
          user_id: string
          storage_path: string
          caption: string | null
          position: number
          width: number | null
          height: number | null
          created_at: string
        }
        Insert: {
          id?: string
          dive_id: string
          user_id?: string
          storage_path: string
          caption?: string | null
          position?: number
          width?: number | null
          height?: number | null
          created_at?: string
        }
        Update: {
          id?: string
          dive_id?: string
          user_id?: string
          storage_path?: string
          caption?: string | null
          position?: number
          width?: number | null
          height?: number | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'dive_photos_dive_id_fkey'
            columns: ['dive_id']
            isOneToOne: false
            referencedRelation: 'dives'
            referencedColumns: ['id']
          },
        ]
      }
      documents: {
        Row: {
          id: string
          user_id: string
          title: string
          category: string
          issuer: string | null
          reference: string | null
          issued_on: string | null
          expires_on: string | null
          storage_path: string | null
          file_name: string | null
          mime_type: string | null
          size_bytes: number | null
          notes: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id?: string
          title: string
          category?: string
          issuer?: string | null
          reference?: string | null
          issued_on?: string | null
          expires_on?: string | null
          storage_path?: string | null
          file_name?: string | null
          mime_type?: string | null
          size_bytes?: number | null
          notes?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          title?: string
          category?: string
          issuer?: string | null
          reference?: string | null
          issued_on?: string | null
          expires_on?: string | null
          storage_path?: string | null
          file_name?: string | null
          mime_type?: string | null
          size_bytes?: number | null
          notes?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      dive_profiles: {
        Row: {
          dive_id: string
          user_id: string
          source: string | null
          samples: Json
          created_at: string
        }
        Insert: {
          dive_id: string
          user_id?: string
          source?: string | null
          samples: Json
          created_at?: string
        }
        Update: {
          dive_id?: string
          user_id?: string
          source?: string | null
          samples?: Json
          created_at?: string
        }
        Relationships: []
      }
      dive_validations: {
        Row: {
          id: string
          dive_id: string | null
          skill_id: string | null
          user_id: string
          token: string
          created_at: string
          expires_at: string
          signed_at: string | null
          signer_name: string | null
          signer_qualification: string | null
          signer_licence: string | null
          signer_comment: string | null
          signature_svg: string | null
        }
        Insert: {
          id?: string
          dive_id?: string | null
          skill_id?: string | null
          user_id?: string
          token?: string
          created_at?: string
          expires_at?: string
        }
        Update: {
          expires_at?: string
        }
        Relationships: []
      }
      emergency_cards: {
        Row: { user_id: string; data: Json; updated_at: string }
        Insert: { user_id?: string; data?: Json; updated_at?: string }
        Update: { user_id?: string; data?: Json; updated_at?: string }
        Relationships: []
      }
      gear: {
        Row: {
          id: string
          user_id: string
          kind: string
          name: string
          brand: string | null
          model: string | null
          serial_number: string | null
          purchased_on: string | null
          maintenance: Json
          notes: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id?: string
          kind?: string
          name: string
          brand?: string | null
          model?: string | null
          serial_number?: string | null
          purchased_on?: string | null
          maintenance?: Json
          notes?: string | null
        }
        Update: {
          kind?: string
          name?: string
          brand?: string | null
          model?: string | null
          serial_number?: string | null
          purchased_on?: string | null
          maintenance?: Json
          notes?: string | null
        }
        Relationships: []
      }
      training_skills: {
        Row: {
          id: string
          user_id: string
          level: string
          label: string
          position: number
          validated_at: string | null
          validator_name: string | null
          validator_qualification: string | null
          validation_comment: string | null
          signature_svg: string | null
          created_at: string
        }
        Insert: { id?: string; level: string; label: string; position?: number }
        Update: { level?: string; label?: string; position?: number }
        Relationships: []
      }
      favorite_sites: {
        Row: { id: string; user_id: string; site_name: string; notes: string | null; created_at: string; updated_at: string }
        Insert: { id?: string; user_id?: string; site_name: string; notes?: string | null }
        Update: { site_name?: string; notes?: string | null }
        Relationships: []
      }
      buddy_links: {
        Row: { user_a: string; user_b: string; created_at: string }
        Insert: { user_a: string; user_b: string }
        Update: { user_a?: string; user_b?: string }
        Relationships: []
      }
      dive_shares: {
        Row: {
          id: string
          from_user: string
          to_user: string
          source_dive_id: string | null
          snapshot: Json
          status: string
          created_at: string
          responded_at: string | null
          accepted_dive_id: string | null
        }
        Insert: { from_user: string; to_user: string; snapshot: Json }
        Update: { status?: string }
        Relationships: []
      }
      passports: {
        Row: {
          user_id: string
          passport_number: string
          issued_at: string
          last_stamp_number: number
        }
        Insert: {
          user_id: string
          passport_number?: string
          issued_at?: string
          last_stamp_number?: number
        }
        Update: {
          user_id?: string
          passport_number?: string
          issued_at?: string
          last_stamp_number?: number
        }
        Relationships: []
      }
      passport_stamps: {
        Row: {
          id: string
          user_id: string
          dive_id: string
          stamp_number: number
          stamped_at: string
          dive_started_at: string
          site_name: string
          location: string | null
          max_depth_m: number
          duration_min: number
          shape: string
          ink: string
          rotation_deg: number
        }
        Insert: {
          id?: string
          user_id: string
          dive_id: string
          stamp_number: number
          stamped_at?: string
          dive_started_at: string
          site_name: string
          location?: string | null
          max_depth_m: number
          duration_min: number
          shape: string
          ink: string
          rotation_deg?: number
        }
        Update: {
          id?: string
          user_id?: string
          dive_id?: string
          stamp_number?: number
          stamped_at?: string
          dive_started_at?: string
          site_name?: string
          location?: string | null
          max_depth_m?: number
          duration_min?: number
          shape?: string
          ink?: string
          rotation_deg?: number
        }
        Relationships: [
          {
            foreignKeyName: 'passport_stamps_dive_id_fkey'
            columns: ['dive_id']
            isOneToOne: true
            referencedRelation: 'dives'
            referencedColumns: ['id']
          },
        ]
      }
    }
    Views: {
      dive_log: {
        Row: {
          id: string | null
          user_id: string | null
          started_at: string | null
          duration_min: number | null
          max_depth_m: number | null
          site_name: string | null
          location: string | null
          latitude: number | null
          longitude: number | null
          map_url: string | null
          buddy: string | null
          dive_center: string | null
          notes: string | null
          technical: Json | null
          country_code: string | null
          species: string[] | null
          rating: number | null
          created_at: string | null
          updated_at: string | null
          dive_number: number | null
          photo_count: number | null
          cover_path: string | null
        }
        Relationships: []
      }
      dive_stats: {
        Row: {
          user_id: string | null
          total_dives: number | null
          total_minutes: number | null
          max_depth_m: number | null
          last_dive_at: string | null
          record_dive_id: string | null
          record_site_name: string | null
          record_started_at: string | null
          logged_dives: number | null
          prior_dives: number | null
          prior_minutes: number | null
        }
        Relationships: []
      }
    }
    Functions: {
      stamp_ink_for_depth: {
        Args: { depth: number }
        Returns: string
      }
      get_validation_request: {
        Args: { p_token: string }
        Returns: {
          status: string
          kind: string
          diver_name: string
          dive_number: number | null
          site_name: string | null
          location: string | null
          country_code: string | null
          started_at: string | null
          duration_min: number | null
          max_depth_m: number | null
          buddy: string | null
          dive_center: string | null
          technical: Json | null
          skill_level: string | null
          skill_label: string | null
          expires_at: string
          signed_at: string | null
          signer_name: string | null
        }[]
      }
      sign_validation: {
        Args: {
          p_token: string
          p_signer_name: string
          p_signer_qualification: string
          p_signer_licence: string
          p_comment: string
          p_signature_svg: string
        }
        Returns: string
      }
      delete_my_account: {
        Args: never
        Returns: undefined
      }
      add_buddy: {
        Args: { p_code: string }
        Returns: { buddy_id: string; display_name: string }[]
      }
      my_buddies: {
        Args: never
        Returns: { buddy_id: string; display_name: string; certification_level: string | null; club: string | null; since: string }[]
      }
      regenerate_buddy_code: {
        Args: never
        Returns: string
      }
      share_dive: {
        Args: { p_dive_id: string; p_buddy: string }
        Returns: string
      }
      respond_dive_share: {
        Args: { p_share_id: string; p_accept: boolean }
        Returns: string | null
      }
      is_app_admin: {
        Args: never
        Returns: boolean
      }
      admin_stats: {
        Args: never
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}
