import {siteUrl} from '@/lib/site'
export default function robots(){return {rules:{userAgent:'*',allow:'/',disallow:['/admin','/seller','/account','/checkout','/order/','/api/']},sitemap:new URL('/sitemap.xml',siteUrl).href}}
