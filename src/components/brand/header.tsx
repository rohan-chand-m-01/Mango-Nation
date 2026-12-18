'use client'
import Link, { useLinkStatus } from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { Leaf, Search, UserRound, Menu, X } from 'lucide-react'
import { BagButton } from '@/components/commerce/cart'
import { Wordmark } from './wordmark'

const navigation = [['Home','/'],['Shop Mangoes','/shop'],['Our Story','/story'],['Bulk Orders','/bulk'],['Sell With Us','/sell']]
function AccountIcon(){
  const {pending}=useLinkStatus()
  return pending?<span className="account-loading-spinner" aria-hidden="true"/>:<UserRound aria-hidden="true"/>
}
export function Header({announcement}:{announcement:string}){
  const pathname=usePathname()
  const [compact,setCompact]=useState(false)
  const search=useRef<HTMLDialogElement>(null)
  const menu=useRef<HTMLDialogElement>(null)
  useEffect(()=>{
    const sync=()=>setCompact(window.scrollY>65)
    sync()
    window.addEventListener('scroll',sync,{passive:true})
    return ()=>window.removeEventListener('scroll',sync)
  },[])
  useEffect(()=>{search.current?.close();menu.current?.close()},[pathname])
  const active=(href:string)=>href==='/'?pathname==='/':pathname.startsWith(href)
  const simple=pathname.startsWith('/checkout')
  return <>
    {announcement && !simple && <div className="announcement"><Leaf size={13} aria-hidden="true"/><span>{announcement}</span></div>}
    <header className={'brand-header'+(compact?' compact':'')+(simple?' simple-header':'')}>
      <div className="shell nav-inner">
        <Link href="/" className="brand-link" aria-label="Mango Nation home"><Wordmark/></Link>
        {simple ? <Link className="text-link" href="/cart">Back to bag</Link> : <>
          <nav className="desktop-nav" aria-label="Main navigation">{navigation.map(([name,href])=><Link key={href} className={active(href)?'is-current':''} aria-current={active(href)?'page':undefined} href={href}>{name}</Link>)}</nav>
          <div className="nav-tools"><button className="icon-btn" onClick={()=>search.current?.showModal()} aria-label="Search mangoes"><Search/></button><Link href="/account" className="icon-btn account-link" aria-label="My account"><AccountIcon/></Link><span className="tools-rule"/><BagButton className="nav-bag"/><button className="icon-btn menu-button" aria-label="Open navigation" onClick={()=>menu.current?.showModal()}><Menu/></button></div>
        </>}
      </div>
    </header>
    <dialog className="nav-dialog search-dialog" ref={search} onClick={e=>{if(e.target===search.current)search.current.close()}} aria-labelledby="search-title"><div className="nav-dialog-content"><div className="dialog-heading"><h2 id="search-title">Search the orchard.</h2><button className="icon-btn" aria-label="Close search" onClick={()=>search.current?.close()}><X/></button></div><form action="/shop" onSubmit={()=>search.current?.close()}><label htmlFor="site-search">Variety, flavour or origin</label><div className="search-box"><Search size={20}/><input id="site-search" type="search" name="q" placeholder="Try Alphonso or Ratnagiri" maxLength={100} required/><button>Search</button></div></form><Link href="/shop" className="text-link" onClick={()=>search.current?.close()}>Browse all mangoes</Link></div></dialog>
    <dialog className="nav-dialog mobile-menu" ref={menu} aria-labelledby="menu-title"><div className="dialog-heading"><span id="menu-title"><Wordmark/></span><button className="icon-btn" aria-label="Close navigation" onClick={()=>menu.current?.close()}><X/></button></div><nav aria-label="Mobile navigation">{[...navigation,['My account','/account'],['Mango Journal','/journal']].map(([name,href])=><Link href={href} key={href} onClick={()=>menu.current?.close()}>{name}</Link>)}</nav></dialog>
  </>
}
