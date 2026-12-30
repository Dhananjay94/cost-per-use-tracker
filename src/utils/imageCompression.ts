const MAX_DIMENSION = 400
const MAX_BYTES = 50 * 1024
const QUALITIES = [0.7, 0.62, 0.54, 0.46, 0.38, 0.3, 0.24]

interface DecodedImage {
  source: CanvasImageSource
  width: number
  height: number
  release: () => void
}

function decodeWithImageElement(file: Blob): Promise<DecodedImage> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const image = new Image()
    image.onload = () => resolve({ source: image, width: image.naturalWidth, height: image.naturalHeight, release: () => URL.revokeObjectURL(url) })
    image.onerror = () => { URL.revokeObjectURL(url); reject(new Error('This image could not be opened.')) }
    image.src = url
  })
}

async function decodeImage(file: Blob): Promise<DecodedImage> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file)
      return { source: bitmap, width: bitmap.width, height: bitmap.height, release: () => bitmap.close() }
    } catch { /* Use the image element fallback for formats createImageBitmap cannot decode. */ }
  }
  return decodeWithImageElement(file)
}

function dataUrlBytes(dataUrl: string): number {
  const base64 = dataUrl.slice(dataUrl.indexOf(',') + 1)
  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0
  return Math.floor(base64.length * 3 / 4) - padding
}

/** Resizes an image to at most 400px and compresses it to a Firestore-safe data URL. */
export async function compressImage(file: Blob): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('Choose an image file to attach.')
  const decoded = await decodeImage(file)
  try {
    if (decoded.width < 1 || decoded.height < 1) throw new Error('This image has invalid dimensions.')
    const scale = Math.min(1, MAX_DIMENSION / Math.max(decoded.width, decoded.height))
    let width = Math.max(1, Math.round(decoded.width * scale))
    let height = Math.max(1, Math.round(decoded.height * scale))
    const canvas = document.createElement('canvas')
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Image compression is unavailable in this browser.')

    canvas.width = width
    canvas.height = height
    context.drawImage(decoded.source, 0, 0, width, height)
    const initial = canvas.toDataURL('image/webp', 0.7)
    const mimeType = initial.startsWith('data:image/webp') ? 'image/webp' : 'image/jpeg'
    let result = initial.startsWith(`data:${mimeType}`) ? initial : canvas.toDataURL(mimeType, 0.7)

    while (dataUrlBytes(result) > MAX_BYTES && Math.max(width, height) > 64) {
      let bestResult = result
      for (const quality of QUALITIES) {
        const candidate = canvas.toDataURL(mimeType, quality)
        if (dataUrlBytes(candidate) < dataUrlBytes(bestResult)) bestResult = candidate
        if (dataUrlBytes(candidate) <= MAX_BYTES) { bestResult = candidate; break }
      }
      result = bestResult
      if (dataUrlBytes(result) <= MAX_BYTES) break
      const shrink = Math.max(0.55, Math.sqrt(MAX_BYTES / dataUrlBytes(result)) * 0.88)
      width = Math.max(1, Math.floor(width * shrink))
      height = Math.max(1, Math.floor(height * shrink))
      canvas.width = width
      canvas.height = height
      context.drawImage(decoded.source, 0, 0, width, height)
      result = canvas.toDataURL(mimeType, QUALITIES[QUALITIES.length - 1])
    }

    if (dataUrlBytes(result) >= MAX_BYTES) throw new Error('This photo could not be compressed below 50 KB. Try a simpler image.')
    return result
  } finally {
    decoded.release()
  }
}
