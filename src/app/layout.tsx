import type { Metadata, Viewport } from 'next'
import { Header } from '@/components/brand/header'
import { Footer } from '@/components/brand/footer'
import { CartDrawer } from '@/components/commerce/cart'
import { getSiteSettings } from '@/lib/operations/settings'
import { siteUrl,jsonLd } from '@/lib/site'
import './globals.css'
export const dynamic='force-dynamic'
export const metadata:Metadata={
  metadataBase:siteUrl, title:{default:'Mango Nation — A Nation United by Mangoes',template:'%s | Mango Nation'},
  description:"Discover India’s mango varieties, explore their orchard origins and choose your next box of mangoes.",
  openGraph:{type:'website',siteName:'Mango Nation',locale:'en_IN',images:[{url:'/images/hero.webp',width:1984,height:794,alt:'Golden mangoes and a freshly cut mango cheek'}]},
  twitter:{card:'summary_large_image',images:['/images/hero.webp']},
}
export const viewport:Viewport={themeColor:'#173d29'}
export default async function RootLayout({children}:{children:React.ReactNode}){
  const settings=await getSiteSettings()
  return <html lang="en-IN"><head><link rel="preload" href="/fonts/fraunces-latin-wght-normal.woff2" as="font" type="font/woff2" crossOrigin="anonymous"/><link rel="preload" href="/fonts/manrope-latin-wght-normal.woff2" as="font" type="font/woff2" crossOrigin="anonymous"/></head><body><a className="skip-link" href="#content">Skip to content</a><Header announcement={settings.announcement}/><div id="content" tabIndex={-1}>{children}</div><Footer settings={settings}/><CartDrawer/><script type="application/ld+json" dangerouslySetInnerHTML={{__html:jsonLd({'@context':'https://schema.org','@type':'Organization',name:'Mango Nation',url:siteUrl.href,logo:new URL('/brand/mango-nation.webp',siteUrl).href,telephone:settings.phone,address:settings.address,...(settings.contactEmail?{email:settings.contactEmail}:{}),sameAs:settings.socialLinks.map(s=>s.url)})}}/></body></html>
}
