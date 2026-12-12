import { useCallback, useEffect, useRef, useState } from 'react'

export type CameraError = 'denied' | 'missing' | 'insecure' | 'other'
export type CameraStatus = 'idle' | 'starting' | 'live' | 'error'

/** Live camera access for in-browser capture. Photos can only come from the camera, never from a file. */
export function useCamera(facingMode: 'user' | 'environment') {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const [status, setStatus] = useState<CameraStatus>('idle')
  const [error, setError] = useState<CameraError | null>(null)

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null
    if (videoRef.current) videoRef.current.srcObject = null
    setStatus('idle')
  }, [])

  const start = useCallback(async () => {
    setError(null)
    if (!window.isSecureContext) { setError('insecure'); setStatus('error'); return }
    if (!navigator.mediaDevices?.getUserMedia) { setError('missing'); setStatus('error'); return }
    setStatus('starting')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: facingMode }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      })
      streamRef.current = stream
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        await videoRef.current.play().catch(() => undefined)
      }
      setStatus('live')
    } catch (e) {
      const name = (e as DOMException)?.name
      setError(name === 'NotAllowedError' || name === 'SecurityError' ? 'denied' : name === 'NotFoundError' || name === 'OverconstrainedError' ? 'missing' : 'other')
      setStatus('error')
    }
  }, [facingMode])

  useEffect(() => stop, [stop])

  /** Full-resolution JPEG of the current frame. */
  const capture = useCallback(async (): Promise<Blob> => {
    const v = videoRef.current
    if (!v || !v.videoWidth) throw new Error('Camera is not ready yet.')
    const scale = Math.min(1, 1280 / v.videoWidth)
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(v.videoWidth * scale)
    canvas.height = Math.round(v.videoHeight * scale)
    canvas.getContext('2d')!.drawImage(v, 0, 0, canvas.width, canvas.height)
    return new Promise((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not capture the photo.'))), 'image/jpeg', 0.85),
    )
  }, [])

  /** Small greyscale sample of the current frame, used for the motion/lighting checks. */
  const sample = useCallback((): Uint8ClampedArray | null => {
    const v = videoRef.current
    if (!v || !v.videoWidth) return null
    const canvas = document.createElement('canvas')
    canvas.width = 64
    canvas.height = 48
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!
    ctx.drawImage(v, 0, 0, 64, 48)
    const rgba = ctx.getImageData(0, 0, 64, 48).data
    const grey = new Uint8ClampedArray(64 * 48)
    for (let i = 0; i < grey.length; i++) grey[i] = (rgba[i * 4] * 0.299 + rgba[i * 4 + 1] * 0.587 + rgba[i * 4 + 2] * 0.114) | 0
    return grey
  }, [])

  return { videoRef, status, error, start, stop, capture, sample }
}

export function frameDifference(a: Uint8ClampedArray, b: Uint8ClampedArray) {
  let sum = 0
  for (let i = 0; i < a.length; i++) sum += Math.abs(a[i] - b[i])
  return sum / a.length
}

export function brightness(a: Uint8ClampedArray) {
  let sum = 0
  for (let i = 0; i < a.length; i++) sum += a[i]
  return sum / a.length
}
