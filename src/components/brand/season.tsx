'use client'
import {useState} from 'react'
import Link from 'next/link'
import {CalendarDays} from 'lucide-react'
import type {Product} from '@/lib/catalog/types'
const months=['January','February','March','April','May','June','July','August','September','October','November','December']
export function Season({products}:{products:Product[]}){
  const [month,setMonth]=useState(5)
  const matches=products.filter(p=>p.seasonMonths.includes(month))
  return <section id="harvest" className="season-section"><div className="shell season-inner"><div><p className="eyebrow"><CalendarDays size={16}/>Season calendar</p><h2>The harvest <em>calendar.</em></h2><p>Explore the usual harvest window for each variety. The weather has the final say.</p></div><div><label className="field-label" htmlFor="harvest-month">Choose a month</label><select id="harvest-month" value={month} onChange={e=>setMonth(Number(e.target.value))}>{months.map((m,i)=><option key={m} value={i+1}>{m}</option>)}</select><div className="month-matches" aria-live="polite">{matches.length?matches.map(p=><Link key={p.slug} href={'/shop/'+p.slug}>{p.name}</Link>):<p>No harvest windows are listed for {months[month-1]}.</p>}</div></div></div></section>
}
