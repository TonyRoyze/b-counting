import type { Entry } from './workspace'
export async function prepareAttachment(file: File) {
  if (!['image/jpeg', 'image/png', 'image/webp', 'application/pdf'].includes(file.type)) throw new Error('Choose a JPG, PNG, WebP image or PDF')
  if (file.size > 20 * 1024 * 1024) throw new Error('Choose a file smaller than 20 MB')
  let blob: Blob = file
  let name = file.name
  if (file.type.startsWith('image/')) {
    const bitmap = await createImageBitmap(file)
    try { const scale = Math.min(1, 1800 / Math.max(bitmap.width, bitmap.height)); const canvas = document.createElement('canvas'); canvas.width = Math.round(bitmap.width * scale); canvas.height = Math.round(bitmap.height * scale); const ctx = canvas.getContext('2d'); if (!ctx) throw new Error('Image processing unavailable'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height); ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height); const image = await new Promise<Blob>((resolve, reject) => canvas.toBlob(b => b ? resolve(b) : reject(new Error('Image compression failed')), 'image/jpeg', .78)); if (image.size < file.size) { blob = image; name = file.name.replace(/\.[^.]+$/, '') + '.jpg' } } finally { bitmap.close() }
  }
  const type = blob.type
  let compressed = false
  if (typeof CompressionStream !== 'undefined') { const packed = await new Response(blob.stream().pipeThrough(new CompressionStream('gzip'))).blob(); if (packed.size < blob.size) { blob = new Blob([packed], { type: 'application/gzip' }); compressed = true } }
  if (blob.size > 10 * 1024 * 1024) throw new Error('Compressed attachment must be smaller than 10 MB')
  return { blob, name, type, compressed }
}
export async function downloadAttachment(attachment: NonNullable<Entry['attachment']>) {
  if (!attachment.url) throw new Error('Attachment unavailable')
  const response = await fetch(attachment.url)
  if (!response.ok) throw new Error('Download failed')
  let blob = await response.blob()
  if (attachment.compressed) blob = await new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).blob()
  const url = URL.createObjectURL(new Blob([blob], { type: attachment.type })); const link = document.createElement('a'); link.href = url; link.download = attachment.name; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000)
}
