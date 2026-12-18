import {siteUrl} from '@/lib/site';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getProduct, getProducts } from '@/lib/catalog/data';
import { getProductReviews } from '@/lib/operations/settings';
import { ProductDetail } from '@/components/catalog/ProductDetail';

type Params = {params: Promise<{slug:string}>};
export const revalidate = 30;
export async function generateStaticParams() { return []; }
export async function generateMetadata({params}: Params): Promise<Metadata> {
  const product = await getProduct((await params).slug);
  if (!product) return { title:'Mango not found', robots:{index:false} };
  return { title:product.name+' Mangoes', description:product.description, alternates:{canonical:'/shop/'+product.slug},
    openGraph:{title:product.name+' Mangoes | Mango Nation',description:product.flavor,images:product.images},twitter:{card:'summary_large_image',images:product.images} };
}

export default async function ProductPage({params}: Params) {
  const {slug}=await params;
  const [product,all]=await Promise.all([getProduct(slug),getProducts()]);
  if (!product) notFound();
  const reviews=await getProductReviews(product.id);
  const site = siteUrl.href.replace(/\/$/,'');
  const url = site+'/shop/'+product.slug;
  const image = product.images.map((src) => new URL(src,site).href);
  const schema = [
    {'@context':'https://schema.org','@type':'Product',name:product.name+' Mangoes',image,description:product.description,
      brand:{'@type':'Brand',name:'Mango Nation'},sku:product.id,
      offers:product.variants.map((v) => ({'@type':'Offer',url,sku:v.id,name:v.label,price:v.pricePaise/100,priceCurrency:'INR',availability:'https://schema.org/'+(v.stock>0?'InStock':'OutOfStock')}))},
    {'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:[['Home',site],['Shop mangoes',site+'/shop'],[product.name,url]].map(([name,item],i) => ({'@type':'ListItem',position:i+1,name,item}))},
  ];
  const related = all.filter((p) => p.id!==product.id).sort((a,b) => Number(b.region===product.region)-Number(a.region===product.region) || Number(b.texture===product.texture)-Number(a.texture===product.texture)).slice(0,4);
  return <><script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(schema).replace(/</g,'\\u003c')}}/><ProductDetail product={product} related={related} reviews={reviews}/></>;
}
