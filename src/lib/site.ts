const configured = process.env.NEXT_PUBLIC_SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? 'https://' + process.env.VERCEL_PROJECT_PRODUCTION_URL : undefined)
export const siteUrl = new URL(configured || 'http://localhost:3000')
if (!['http:', 'https:'].includes(siteUrl.protocol)) throw new Error('NEXT_PUBLIC_SITE_URL must be an HTTP or HTTPS URL.')
export const jsonLd = (value:unknown)=>JSON.stringify(value).replace(/</g,'\\u003c')
