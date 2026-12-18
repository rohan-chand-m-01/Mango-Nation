import type { NextConfig } from 'next'
const remotePatterns: NonNullable<NextConfig['images']>['remotePatterns'] = []
if (process.env.NEXT_PUBLIC_SUPABASE_URL) {
  const storage = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL)
  remotePatterns.push({ protocol: storage.protocol === 'https:' ? 'https' : 'http', hostname: storage.hostname, port:storage.port, pathname: '/storage/v1/object/public/**' })
}
const config: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  images: { remotePatterns, formats: ['image/webp'] },
  async headers() { return [{source:'/:path*',headers:[{key:'X-Content-Type-Options',value:'nosniff'},{key:'Referrer-Policy',value:'strict-origin-when-cross-origin'},{key:'X-Frame-Options',value:'SAMEORIGIN'},{key:'Permissions-Policy',value:'camera=(), microphone=(), geolocation=()'}]}] },
}
export default config
