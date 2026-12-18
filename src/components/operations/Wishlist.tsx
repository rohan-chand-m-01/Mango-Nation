"use client";
import Link from "next/link";
import { useBag } from "@/lib/commerce/bag";
export default function Wishlist(){
 const wishlist=useBag(s=>s.wishlist),toggle=useBag(s=>s.toggleWishlist);
 return <section className="ops-section" id="wishlist"><h2>Saved mangoes</h2>{wishlist.length===0?<p>Your wishlist is empty. <Link className="ops-textlink" href="/shop">Explore mangoes ↗</Link></p>:<ul className="ops-lines">{wishlist.map(slug=><li key={slug}><Link href={"/shop/"+encodeURIComponent(slug)}>{slug.replaceAll("-"," ")}</Link><button className="ops-textlink" onClick={()=>toggle(slug)} aria-label={"Remove "+slug+" from wishlist"}>Remove</button></li>)}</ul>}</section>
}
