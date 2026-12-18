'use client';
import { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, Check, RotateCcw } from 'lucide-react';
import type { Product } from '@/lib/catalog/types';
import { recommend, type Preferences } from '@/lib/catalog/query';
import styles from './catalog.module.css';

const questions = [
  { field: 'sweetness', title: 'How sweet do you like it?', options: [['2','Gently sweet'],['4','Sweet and balanced'],['5','Rich and honeyed']] },
  { field: 'tanginess', title: 'A little tang?', options: [['1','Mellow'],['3','A citrus edge'],['5','Bright and tart']] },
  { field: 'fiber', title: 'How do you feel about fibre?', options: [['Smooth','Silky smooth'],['Light fibre','A little fibre'],['Fibrous','A fibrous bite']] },
  { field: 'texture', title: 'Pick your perfect bite.', options: [['Creamy','Soft and creamy'],['Firm','Firm and sliceable'],['Juicy','Full of juice']] },
  { field: 'use', title: 'How will you enjoy it?', options: [['Eating fresh','Eating fresh'],['Shakes','Mango shakes'],['Desserts','Desserts'],['Pickles','Pickles'],['Gifting','Gifting']] },
] as const;
const initial: Preferences = { sweetness: 0, tanginess: 0, fiber: '', texture: '', use: '' };

export function MangoFinder({products}: {products: Product[]}) {
  const [step,setStep] = useState(0);
  const [prefs,setPrefs] = useState<Preferences>(initial);
  const q = questions[step];
  const matches = !q ? recommend(products,prefs) : [];
  const next = () => setStep((s) => Math.min(s+1,questions.length));
  return <section className={styles.finder} id="mango-finder" aria-label="Find your perfect mango">
    <div className={styles.finderTitle}><p className={styles.eyebrow}>Taste finder</p><h2>Find Your<br/><em>Perfect Mango.</em></h2><p>Five questions to find the varieties that suit your palate.</p></div>
    <div className={styles.finderPanel} aria-live="polite">
      {q ? <>
        <p className={styles.step}>Question {step + 1} of {questions.length}</p>
        <div className={styles.steps} aria-hidden="true">{questions.map((s,i) => <i key={s.field} data-active={i <= step}/>)}</div>
        <h3>{q.title}</h3>
        <div className={styles.options} role="group" aria-label={q.title}>{q.options.map(([value,label]) => {
          const checked = String(prefs[q.field]) === value;
          return <button type="button" key={value} aria-pressed={checked} onClick={() => setPrefs({...prefs, [q.field]: q.field === 'sweetness' || q.field === 'tanginess' ? Number(value) : value})}>{label}{checked && <Check size={14}/>}</button>;
        })}</div>
        <div className={styles.finderActions}>{step > 0 && <button type="button" className={styles.textButton} onClick={() => setStep(step-1)}><ArrowLeft size={15}/> Back</button>}<button type="button" className={styles.primary} onClick={next} disabled={!prefs[q.field]}>{step === 4 ? 'Find my mangoes' : 'Continue'} <ArrowRight size={16}/></button></div>
      </> : <>
        <p className={styles.step}>Your taste profile</p><h3>{matches.length ? 'Meet your matches.' : 'Between harvests.'}</h3>
        {matches.length ? <ol className={styles.matches}>{matches.map((p) => <li key={p.id}><Link href={'/shop/'+p.slug}>{p.name}<ArrowRight size={16}/></Link><span>{p.flavor}</span></li>)}</ol> : <p>There are currently no available packs. Check the collection again soon.</p>}
        <button type="button" className={styles.textButton} onClick={() => {setStep(0);setPrefs(initial);}}><RotateCcw size={15}/> Start again</button>
      </>}
    </div>
  </section>;
}
