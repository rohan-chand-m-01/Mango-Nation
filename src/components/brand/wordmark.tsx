import Image from 'next/image'

export function Wordmark(){
  return <span className="brand-wordmark"><Image src="/brand/mango-nation.webp" alt="Mango Nation" width={973} height={256} priority className="official-logo"/></span>
}
