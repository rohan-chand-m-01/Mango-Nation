import {notFound} from 'next/navigation'
import Link from 'next/link'
import {policyNames} from '@/components/brand/footer'
import {getSiteSettings} from '@/lib/operations/settings'
type Props={params:Promise<{slug:string}>}
export async function generateMetadata({params}:Props){const {slug}=await params;return {title:policyNames[slug]||'Policy',alternates:{canonical:'/policies/'+slug}}}
export default async function Policy({params}:Props){const {slug}=await params;if(!Object.hasOwn(policyNames,slug))notFound();const {policies}=await getSiteSettings();return <main className="reading"><p className="eyebrow">Customer care</p><h1>{policyNames[slug]}</h1><p className="policy-prose">{policies[slug]||'The store has not published this policy yet. Please contact the team for details before placing a live order.'}</p><Link href="/contact" className="text-link">Contact the team</Link></main>}
