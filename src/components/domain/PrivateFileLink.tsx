import { useState } from 'react'
import { ExternalLink } from 'lucide-react'
import { signedUrl, type Bucket } from '../../api/storage'
import { useToast } from '../ui/Toast'
import { errorMessage } from '../../lib/errors'

/** Opens a private document via a 60-second signed URL created on click. */
export function PrivateFileLink({ bucket, path, label = 'View document' }: { bucket: Exclude<Bucket, 'avatars'>; path: string; label?: string }) {
  const [busy, setBusy] = useState(false)
  const toast = useToast()
  return (
    <button
      type="button"
      disabled={busy}
      className="inline-flex items-center gap-1 text-sm font-semibold text-rose-700 hover:underline disabled:opacity-60"
      onClick={async () => {
        // Open synchronously (avoids popup blockers), then detach the opener before navigating.
        const w = window.open('', '_blank')
        if (w) w.opener = null
        setBusy(true)
        try {
          const url = await signedUrl(bucket, path, 60)
          if (w) w.location.href = url
          else toast.error('Allow pop-ups for Sahaja to view documents.')
        } catch (e) {
          w?.close()
          toast.error(errorMessage(e))
        } finally {
          setBusy(false)
        }
      }}
    >
      <ExternalLink className="size-4" aria-hidden /> {busy ? 'Opening…' : label}
    </button>
  )
}
