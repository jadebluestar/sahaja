import { supabase } from '../lib/supabase'
import type { Category, Locality } from '../lib/types'

export async function fetchCategories(includeInactive = false): Promise<Category[]> {
  let q = supabase.from('service_categories').select('*').order('sort_order').order('name')
  if (!includeInactive) q = q.eq('is_active', true)
  const { data, error } = await q
  if (error) throw error
  return data
}

export async function fetchLocalities(): Promise<Locality[]> {
  const { data, error } = await supabase.from('localities').select('*').order('sort_order')
  if (error) throw error
  return data
}

export type CategoryGroup = { group: Category; services: Category[] }

export function groupCategories(all: Category[]): CategoryGroup[] {
  const groups = all.filter((c) => !c.parent_id)
  return groups.map((g) => ({ group: g, services: all.filter((c) => c.parent_id === g.id) }))
}
