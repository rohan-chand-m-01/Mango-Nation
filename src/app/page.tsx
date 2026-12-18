import type {Metadata} from 'next'
import Link from 'next/link'
import Image from 'next/image'
import {Sprout,HandHeart,Crown,Package,Leaf,MapPin,ChevronRight} from 'lucide-react'
import Hero from '@/components/brand/hero'
import {Season} from '@/components/brand/season'
import {getProducts} from '@/lib/catalog/data'
import {ProductCard} from '@/components/catalog/ProductCard'
import {MangoFinder} from '@/components/catalog/MangoFinder'
import {getSiteSettings,getApprovedReviews} from '@/lib/operations/settings'
import Newsletter from '@/components/operations/Newsletter'

export const metadata:Metadata={alternates:{canonical:'/'}}
const icons=[Sprout,HandHeart,Crown,Package]
export default async function Home(){
  const [products,settings,reviews]=await Promise.all([getProducts(),getSiteSettings(),getApprovedReviews()])
  const collection=products.slice(0,4)
  const features=products.filter(p=>p.featured).slice(0,4)
  return <main className="home">
    <Hero/>
    <div className="values"><ul className="shell">{settings.valueStrip.map((label,i)=>{const Icon=icons[i];return <li key={i}><Icon aria-hidden="true"/><span>{label}</span></li>})}</ul></div>
    <section className="shell editorial-section collection"><div className="section-heading"><div><p className="eyebrow"><span/>The variety collection</p><h2>Meet the <em>Royal Family.</em></h2></div><Link className="text-link" href="/shop">View all varieties<ChevronRight size={16}/></Link></div>
    {collection.length?<div className="variety-grid">{collection.map(p=><article key={p.slug} className="variety-tile"><Link href={'/shop/'+p.slug}><div className="variety-image"><Image src={p.image} alt={p.name+' mangoes'} width={625} height={625} sizes="(max-width: 650px) 46vw, 24vw"/></div><div className="variety-location"><MapPin size={13}/>{p.origin}</div><h3>{p.name}</h3><p>{p.flavor}</p></Link></article>)}</div>:<p>The next collection is being prepared. Check back for new varieties.</p>}</section>
    <section className="journey-section"><div className="journey-image"><Image src="/images/orchard-harvest.webp" alt="A grower’s hands cradling a ripe mango in the orchard" fill sizes="(max-width: 780px) 100vw, 50vw"/></div><div className="journey-copy"><p className="eyebrow"><span/>The mango journey</p><h2>From Orchard<br/>to <em>Obsession.</em></h2><ol>{settings.journey.map((step,i)=><li key={i}><span>{String(i+1).padStart(2,'0')}</span>{step}</li>)}</ol><Link href="/story" className="text-link">Discover our story<ChevronRight size={16}/></Link></div></section>
    {features.length>0&&<section className="shell editorial-section"><div className="section-heading"><div><p className="eyebrow"><span/>The orchard selection</p><h2>Your Next <em>Sweet Obsession.</em></h2></div></div><div className="featured-grid">{features.map(p=><ProductCard product={p} key={p.id}/>)}</div></section>}
    <div className="finder-wrap" id="mango-finder"><MangoFinder products={products}/></div><Season products={products}/>
    <section className="shell editorial-section partner-section"><div className="partner-panel"><Image src="/images/packing.webp" alt="A wooden box of mangoes cushioned in wood wool" fill sizes="(max-width:720px) 100vw, 50vw"/><div><p className="eyebrow">Bulk orders</p><h2>Big on Mangoes?<br/><em>So Are We.</em></h2><Link className="light-link" href="/bulk">Enquire about bulk orders</Link></div></div><div className="grower-panel"><Sprout size={37} strokeWidth={1.2}/><p className="eyebrow">For growers and sellers</p><h2>Great Mangoes Deserve<br/>a <em>Great Market.</em></h2><Link className="text-link" href="/sell">Apply to sell with us<ChevronRight size={16}/></Link></div></section>
    {reviews.length>0&&<section className="shell editorial-section review-section"><p className="eyebrow">From our customers</p><h2>Orchard <em>notes.</em></h2><div>{reviews.map(r=><blockquote key={r.id}><p>{r.body}</p><footer>{r.rating} out of 5 · {new Date(r.created_at).toLocaleDateString('en-IN')}</footer></blockquote>)}</div></section>}
    <section className="newsletter-section"><div className="shell newsletter-inner"><div><p className="eyebrow"><Leaf size={17}/>The orchard letter</p><h2>Good Things Come<br/>to Those Who <em>Mango.</em></h2></div><div><p>Get harvest notes and seasonal collection updates in your inbox.</p><Newsletter/></div></div></section>
  </main>
}
