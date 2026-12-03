import { useMutation, useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { qk, queryClient } from '@/lib/queryClient'
import type { TrainingSkill } from '@/lib/types'

export function useSkills() {
  return useQuery({
    queryKey: qk.skills,
    queryFn: async (): Promise<TrainingSkill[]> => {
      const { data, error } = await supabase.from('training_skills').select('*').order('level').order('position').order('created_at')
      if (error) throw error
      return data ?? []
    },
  })
}

const refresh = () => queryClient.invalidateQueries({ queryKey: qk.skills })

export function useAddSkills() {
  return useMutation({
    mutationFn: async ({ level, labels, start = 0 }: { level: string; labels: string[]; start?: number }) => {
      const rows = labels.map((label, i) => ({ level, label: label.trim().slice(0, 160), position: start + i })).filter((r) => r.label)
      if (!rows.length) return
      const { error } = await supabase.from('training_skills').insert(rows)
      if (error) throw error
    },
    onSuccess: refresh,
  })
}

export function useRenameSkill() {
  return useMutation({
    mutationFn: async ({ id, label }: { id: string; label: string }) => {
      const { error } = await supabase.from('training_skills').update({ label: label.trim().slice(0, 160) }).eq('id', id)
      if (error) throw error
    },
    onSuccess: refresh,
  })
}

export function useDeleteSkills() {
  return useMutation({
    mutationFn: async (ids: string[]) => {
      if (!ids.length) return
      const { error } = await supabase.from('training_skills').delete().in('id', ids)
      if (error) throw error
    },
    onSuccess: refresh,
  })
}
