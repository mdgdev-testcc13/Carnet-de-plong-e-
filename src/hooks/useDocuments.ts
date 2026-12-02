import { useMutation, useQuery } from '@tanstack/react-query'
import { BUCKETS, supabase } from '@/lib/supabase'
import { qk, queryClient } from '@/lib/queryClient'
import { removeFiles, uploadDocumentFile } from '@/lib/storage'
import type { DiveDocument, DocumentCategory } from '@/lib/types'
import { useUser } from './useAuth'

export function useDocuments() {
  return useQuery({
    queryKey: qk.documents,
    queryFn: async (): Promise<DiveDocument[]> => {
      const { data, error } = await supabase
        .from('documents')
        .select('*')
        .order('category')
        .order('issued_on', { ascending: false, nullsFirst: false })
        .order('created_at', { ascending: false })
      if (error) throw error
      return (data ?? []) as DiveDocument[]
    },
  })
}

export type DocumentInput = {
  title: string
  category: DocumentCategory
  issuer: string | null
  reference: string | null
  issued_on: string | null
  expires_on: string | null
  notes: string | null
}

type SaveDocumentArgs = {
  existing?: DiveDocument
  values: DocumentInput
  /** Nouveau fichier (remplace l'éventuel fichier existant) */
  file?: File | null
}

export function useSaveDocument() {
  const user = useUser()
  return useMutation({
    mutationFn: async ({ existing, values, file }: SaveDocumentArgs) => {
      let fileFields = {}
      let uploadedPath: string | null = null

      if (file) {
        const uploaded = await uploadDocumentFile(user.id, file)
        uploadedPath = uploaded.path
        fileFields = {
          storage_path: uploaded.path,
          file_name: uploaded.fileName,
          mime_type: uploaded.mimeType,
          size_bytes: uploaded.size,
        }
      }

      try {
        if (existing) {
          const { error } = await supabase
            .from('documents')
            .update({ ...values, ...fileFields })
            .eq('id', existing.id)
          if (error) throw error
          // Ancien fichier remplacé → on le supprime du Storage
          if (file && existing.storage_path) {
            await removeFiles(BUCKETS.documents, [existing.storage_path]).catch(() => undefined)
          }
        } else {
          const { error } = await supabase.from('documents').insert({ ...values, ...fileFields })
          if (error) throw error
        }
      } catch (err) {
        if (uploadedPath) await removeFiles(BUCKETS.documents, [uploadedPath]).catch(() => undefined)
        throw err
      }
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: qk.documents }),
  })
}

export function useDeleteDocument() {
  return useMutation({
    mutationFn: async (doc: DiveDocument) => {
      if (doc.storage_path) await removeFiles(BUCKETS.documents, [doc.storage_path])
      const { error } = await supabase.from('documents').delete().eq('id', doc.id)
      if (error) throw error
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: qk.documents }),
  })
}
