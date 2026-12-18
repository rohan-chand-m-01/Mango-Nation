'use client'
import {useRef,useState} from 'react'
import Image from 'next/image'
import Link from 'next/link'
import {MapPin,ChevronRight,ChevronLeft,ShoppingBag} from 'lucide-react'
import {motion,useReducedMotion} from 'framer-motion'
const slides=[
  {image:'/images/hero.webp',alt:'Whole golden mangoes, green leaves and a freshly scored mango cheek on teak',name:'Ratnagiri Alphonso',place:'Maharashtra, India'},
  {image:'/images/orchard.webp',alt:'A mango cradled in a grower’s hands in an orchard',name:'In the orchard',place:'The mango harvest'},
  {image:'/images/packing.webp',alt:'Ripe mangoes nestled in wood wool in a wooden crate',name:'The harvest box',place:'From orchard to doorstep'},
]
export default function Hero(){
  const [slide,setSlide]=useState(0)
  const reduced=useReducedMotion()
  const photo=useRef<HTMLDivElement>(null)
  const current=slides[slide]
  return <section className="home-hero" aria-label="Mango Nation orchard collection" onPointerMove={e=>{if(reduced||e.pointerType!=='mouse')return;const x=e.clientX/e.currentTarget.clientWidth-.5;photo.current?.style.setProperty('--shift',x*5+'px')}} onPointerLeave={()=>photo.current?.style.setProperty('--shift','0px')}>
    <div className="hero-picture" ref={photo}><Image key={current.image} src={current.image} alt={current.alt} fill sizes="100vw" preload={slide===0} quality={75}/></div><div className={'hero-scrim scrim-'+slide}/>
    <div className="shell hero-shell"><div className="hero-copy">
      <motion.p className="eyebrow hero-eyebrow" initial={false} animate={{y:0}}><span/>From the orchards of India</motion.p>
      <h1>The King of Fruits.<br/><em>Delivered Like Royalty.</em></h1>
      <p className="hero-description">Discover the richness of India’s finest mango varieties,<br className="desktop-br"/> from orchard to doorstep.</p>
      <div className="hero-actions"><Link className="btn-gold" href="/shop"><ShoppingBag size={17} strokeWidth={1.7}/>Explore Mangoes</Link><Link className="hero-story" href="/story">Discover Our Story</Link></div>
    </div><div className="hero-bottom"><div className="hero-pager" role="group" aria-label="Orchard photographs"><span className="photo-counter">{String(slide+1).padStart(2,'0')}</span>{slides.map((item,i)=><button aria-label={'Show '+item.name} aria-pressed={slide===i} key={item.name} onClick={()=>setSlide(i)} className={'slide-tick'+(slide===i?' selected':'')}><span/></button>)}<span className="counter-end">03</span></div><div className="photo-credit" aria-live="polite"><MapPin size={17}/><div><strong>{current.name}</strong><span>{current.place}</span></div><div className="photo-controls"><button aria-label="Previous photograph" onClick={()=>setSlide((slide+2)%3)}><ChevronLeft/></button><button aria-label="Next photograph" onClick={()=>setSlide((slide+1)%3)}><ChevronRight/></button></div></div></div></div>
  </section>
}
