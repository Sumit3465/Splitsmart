import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowDown, UserPlus, Receipt, ArrowLeftRight, Minus, Plus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import './landing.css';

function Hills() {
  return <svg viewBox="0 0 500 180" aria-hidden="true" className="ss-art">
    <defs>
      <linearGradient id="dusk" x2="0" y2="1">
        <stop stopColor="#66559c"/><stop offset=".5" stopColor="#ff9778"/><stop offset="1" stopColor="#ffd783"/>
      </linearGradient>
      <path id="pine" d="M0 0l-8 24h4l-9 18h6l-10 20h15v10h4V62h15L7 42h6L4 24h4Z"/>
    </defs>
    <path fill="url(#dusk)" d="M0 0h500v180H0z"/>
    <circle cx="356" cy="85" r="48" fill="#ffe7a4"/>
    <path d="M0 116L75 74l39 17 77-48 45 41 27-8 66 39 59-12 55-38 57 26v90H0" fill="#a15c80"/>
    <path d="M133 79l58-36 45 41-36-19 7 13-23-17-19 16 6-11Z" fill="#ffd2b7"/>
    <path d="M0 64l54 26 40-10 53 33 47-18 65 33 52-7 47 11 70-28 72-22v99H0" fill="#594574"/>
    <path d="M0 98q75 9 144 39t160 12q110-11 196-44v75H0" fill="#302e54"/>
    <g fill="#191f36">
      {[0,24,54,78,95,116,423,443,471,498].map((x,i)=><use key={x} href="#pine" transform={`translate(${x} ${[25,58,40,85,68,102,95,71,36,60][i]}) scale(${x<78||x>450?1.65:1.15})`}/>)}
      <path d="M0 130q220 49 500-4v54H0Z"/>
    </g>
    <path fill="#ff8539" d="M268 156l36-52 58 8 39 46-76 6Z"/>
    <path fill="#ffcf73" d="M268 156l36-52 30 59Z"/>
    <path fill="#58304b" d="M281 157l23-44 13 48Z"/>
    <path stroke="#ffe0a0" d="M304 104l-60 53m118-45 59 45"/>
    <path fill="none" stroke="#453452" strokeWidth="2" d="M258 49q6-2 10 4 1-6 9-8m7-15q5-1 8 3 2-5 7-6"/>
  </svg>;
}

function Example() {
  const [count, setCount] = useState(4);
  const [amount, setAmount] = useState('4800');
  const paise = Math.round(Number(amount)*100);
  const money = value => (value/100).toLocaleString('en-IN',{style:'currency',currency:'INR',minimumFractionDigits:0,maximumFractionDigits:2});
  const share = Math.floor(paise/count);
  const extra = paise % count;
  return <section className="ss-example" aria-label="Try a sample split">
    <Hills/>
    <div className="ss-content">
      <div className="ss-row"><h2>Manali weekend</h2><small>TRY A SPLIT</small></div>
      <div className="ss-row"><label htmlFor="trip">Trip total</label>
        <div className="ss-price">₹ <input id="trip" aria-label="Trip total in rupees" inputMode="decimal" value={amount}
          onChange={e=> { if (/^\d{0,7}(\.\d{0,2})?$/.test(e.target.value)) setAmount(e.target.value); }}/></div>
      </div>
      <div className="ss-row">People
        <div className="ss-counter">
          <button disabled={count===2} aria-label="Remove one person" onClick={()=>setCount(count-1)}><Minus size={16}/></button>
          {count}
          <button disabled={count===50} aria-label="Add one person" onClick={()=>setCount(count+1)}><Plus size={16}/></button>
        </div>
      </div>
      <div className="ss-row ss-result" aria-live="polite">
        {!paise ? 'Enter a positive amount' : extra ?
          <span>{extra} × {money(share+1)} · {count-extra} × {money(share)}</span> :
          <>Per person <strong>{money(share)}</strong></>}
      </div>
    </div>
  </section>;
}

const steps = [
  [UserPlus,'Create a group','Find friends by name or email. Add guests with just a name.'],
  [Receipt,'Add an expense','Record who paid and choose who shares each bill.'],
  [ArrowLeftRight,'Settle up','See who owes whom, with suggested payments that simplify the balances.']
];

export function Landing() {
  const {user,loading} = useAuth();
  const destination = user ? '/dashboard' : '/register';
  return <div className="ss-home" id="home">
    <header><nav className="ss-wrap ss-row" aria-label="Main">
      <Link to="/" className="brand-link"><span className="logo-badge">S</span><b>SplitSmart</b></Link>
      <div className="ss-links">
        <a href="#steps">How it works</a>
        {!loading && !user && <Link to="/login">Log in</Link>}
        {!loading && <Link className="ss-action" to={destination}>{user?'Dashboard':'Sign up'}</Link>}
      </div>
    </nav></header>
    <main className="ss-wrap">
      <div className="ss-hero">
        <div>
          <h1>Share the trip.<br/><em>Split the bill.</em></h1>
          <p>From weekend getaways to shared rent, track what everyone paid and see exactly who owes what.</p>
          <div className="ss-links">
            {!loading && <Link className="ss-action" to={destination}>{user?'Open dashboard':'Get started'} <ArrowRight size={19}/></Link>}
            <a href="#steps">How it works <ArrowDown size={16}/></a>
          </div>
        </div>
        <Example/>
      </div>
      <section id="steps">
        <h2>How it works</h2>
        <div className="ss-grid">{steps.map(([Icon,title,body],i)=>
          <article key={title}><div className="ss-row"><Icon size={26}/>0{i+1}</div>
            <h3>{title}</h3><p>{body}</p></article>)}</div>
      </section>
    </main>
    <footer className="ss-wrap ss-row"><b>SplitSmart</b><a href="#home">Back to top ↑</a></footer>
  </div>;
}
