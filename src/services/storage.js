import { supabase, result } from './supabase.js'

export async function upload(file) {
  if (
    !['image/webp', 'image/jpeg', 'image/png', 'image/avif'].includes(file.type) ||
    file.size > 5 * 1024 * 1024
  )
    throw new Error('Choose a JPG, PNG, AVIF or WebP image up to 5 MB.')
  const bucket = supabase.storage.from('menu-images')
  const path = crypto.randomUUID() + '.' + file.type.split('/')[1]
  await result(bucket.upload(path, file, { contentType: file.type, upsert: false }))
  return bucket.getPublicUrl(path).data.publicUrl
}
