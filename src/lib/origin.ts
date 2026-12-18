export function isSameOrigin(request:Request) {
  const value=request.headers.get('origin')
  if (!value) return true
  let origin:URL
  try { origin=new URL(value) } catch { return false }
  const incoming=new URL(request.url)
  const configured=process.env.NEXT_PUBLIC_SITE_URL
  return origin.origin===incoming.origin ||
    (configured!==undefined && origin.origin===new URL(configured).origin) ||
    (origin.protocol===incoming.protocol && origin.host===request.headers.get('host'))
}
