import { useQuery } from '@tanstack/react-query'
import { signedUrl } from '../../api/storage'

export function RequestPhotos({ paths }: { paths: string[] }) {
  const q = useQuery({
    queryKey: ['request-photos', paths],
    queryFn: () => Promise.all(paths.map((p) => signedUrl('request-photos', p, 600).catch(() => null))),
    enabled: paths.length > 0,
    staleTime: 5 * 60_000,
  })
  if (!paths.length) return null
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {(q.data ?? paths.map(() => null)).map((url, i) =>
        url ? (
          <a key={i} href={url} target="_blank" rel="noreferrer" className="block aspect-square overflow-hidden rounded-md border border-line">
            <img src={url} alt={`Request photo ${i + 1}`} className="size-full object-cover" />
          </a>
        ) : (
          <div key={i} className="aspect-square animate-pulse rounded-md bg-canvas" />
        ),
      )}
    </div>
  )
}
