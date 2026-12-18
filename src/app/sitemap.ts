import {siteUrl} from '@/lib/site'
import {getProducts} from '@/lib/catalog/data'
export const dynamic='force-dynamic'
export default async function sitemap(){return ['/','/shop','/story','/journal','/sell','/bulk','/contact',...(await getProducts()).map(p=>'/shop/'+p.slug)].map(path=>({url:new URL(path,siteUrl).href}))}
