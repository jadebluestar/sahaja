import { useQuery } from '@tanstack/react-query'
import { fetchCategories, fetchLocalities, groupCategories } from '../api/reference'

export function useCategories() {
  const q = useQuery({ queryKey: ['categories'], queryFn: () => fetchCategories(false), staleTime: 10 * 60_000 })
  const all = q.data ?? []
  return {
    ...q,
    all,
    services: all.filter((c) => c.parent_id),
    groups: groupCategories(all),
    byId: new Map(all.map((c) => [c.id, c])),
  }
}

export function useLocalities() {
  const q = useQuery({ queryKey: ['localities'], queryFn: fetchLocalities, staleTime: 60 * 60_000 })
  const all = q.data ?? []
  return { ...q, all, byName: new Map(all.map((l) => [l.name, l])) }
}
