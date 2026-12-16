import React, {useEffect,useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {FormDialog} from './FormDialog';
import {sharing} from '../services/api';
import qrcode from './qrcode.mjs';
import './sharing.css';

function QR({value,label}) {
  const qr=qrcode(0,'M');
  qr.addData(value);
  qr.make();
  return <img className="share-qr" alt={label} src={qr.createDataURL(6,24)}/>;
}
function useAction() {
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  async function run(fn) {
    if(busy) return;
    setBusy(true);
    setMessage('');
    try {setMessage(await fn() || '');}
    catch(e) {setMessage(e.message || 'Please try again.');}
    finally {setBusy(false);}
  }
  return {run,busy,notice:message && <p role="status">{message}</p>};
}
const btn='btn btn-outline btn-sm';
export function UpiSettings() {
  const [upiId,setId]=useState(null);
  const [password,setPassword]=useState('');
  const {busy,run,notice}=useAction();
  const [loadError,setLoadError]=useState('');
  useEffect(()=>{
    let active=true;
    sharing.profile().then(data=>{if(active)setId(data.upiId);})
      .catch(e=>{if(active)setLoadError(e.message);});
    return ()=>{active=false;};
  },[]);
  return <form className="card ss-share" onSubmit={event=>{
    event.preventDefault();
    run(async()=>{
      const saved=await sharing.save({upiId:upiId.trim(),password});
      setPassword(''); setId(saved.upiId);
      return saved.upiId?'UPI ID saved.':'UPI ID removed.';
    });
  }}>
    <h2>Receive via UPI</h2>{loadError && <p role="alert">{loadError}</p>}
    <p>People who owe you money can see this ID. Check it carefully. SplitSmart cannot verify your bank details. Leave blank to remove.</p>
    <label>UPI ID<input value={upiId??''} disabled={upiId===null} maxLength={100} placeholder="name@bank" onChange={e=>setId(e.target.value)}/></label>
    <label>Current SplitSmart password<input type="password" required autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)}/></label>
    <button className={btn} disabled={busy||upiId===null}>Save UPI ID</button>{notice}
  </form>;
}
export function InviteEntry() {
  const navigate=useNavigate();
  useEffect(()=>{
    const code=new URLSearchParams(location.hash.slice(1)).get('invite');
    if(code) sessionStorage.setItem('ssInvite',code.slice(0,40));
    navigate('/dashboard',{replace:true});
  },[navigate]);
  return null;
}
export function JoinGroup() {
  const [code,setCode]=useState(()=>sessionStorage.getItem('ssInvite')||'');
  const [open,setOpen]=useState(Boolean(code));
  const {run,busy,notice}=useAction();
  const navigate=useNavigate();
  function close(){sessionStorage.removeItem('ssInvite');setOpen(false);setCode('');}
  return <>
    <button className={btn} onClick={()=>setOpen(true)}>Join group</button>
    {open && <FormDialog title="Join group" busy={busy} onClose={close}>
      <form className="modal-card ss-share" onSubmit={e=>{
        e.preventDefault();
        run(async()=>{const result=await sharing.join(code);close();navigate('/groups/'+result.id);});
      }}>
        <h2>Join a group</h2>
        <p>Only join invitations you trust. Group members can see your name and email.</p>
        <label>Invite code<input required maxLength={40} value={code} onChange={e=>setCode(e.target.value)}/></label>
        {notice}<div className="share-line"><button className="btn btn-primary" disabled={busy}>Join now</button>
        <button type="button" className={btn} disabled={busy} onClick={close}>Cancel</button></div>
      </form>
    </FormDialog>}
  </>;
}
export function Invite({id,name}) {
  const [open,setOpen]=useState(false);
  const [{code,expires},setInvite]=useState({});
  const {busy,run,notice}=useAction();
  const close=()=>setOpen(false);
  const link=location.origin+'/join#invite='+code;
  const change=method=>run(async()=>{
    const data=await sharing.invite(id,method);
    setInvite(data);
    if(method==='delete') return 'Invitation revoked.';
  });
  return <>
    <button className={btn} onClick={()=>{setOpen(true);if(!code) change('get');}}>Invite members</button>
    {open && <FormDialog title="Invite members" busy={busy} onClose={close}>
      <div className="modal-card ss-share">
        <h2>Invite to {name}</h2>
        <p>Anyone with this code can join for 24 hours and view group history. A new code replaces the previous one.</p>
        {expires && <p>Expires {new Date(expires).toLocaleString()}. Save the code before leaving this page.</p>}
        {code && <>
          <QR value={link} label="Scan to join group"/>
          <strong>{code}</strong>
          <input readOnly aria-label="Invite link" value={link} onFocus={e=>e.target.select()}/>
          {['localhost','127.0.0.1'].includes(location.hostname) && <p>Local link only. For another device, use the code on a reachable deployment.</p>}
          <div className="share-line">
            <button className={btn} onClick={()=>run(async()=>{await navigator.clipboard.writeText(link);return 'Link copied.';})}>Copy invite link</button>
            <a className={btn} target="_blank" rel="noopener noreferrer" href={'https://wa.me/?text='+encodeURIComponent('Join '+name+' on SplitSmart '+link+' Code '+code)}>Share on WhatsApp</a>
          </div>
        </>}
        {notice}
        <div className="share-line">
          <button disabled={busy} className={btn} onClick={()=>change('post')}>{expires?'Replace invite':'Generate invite'}</button>
          {expires && <button disabled={busy} className={btn} onClick={()=>change('delete')}>Revoke invite</button>}
          <button disabled={busy} className={btn} onClick={close}>Close</button>
        </div>
      </div>
    </FormDialog>}
  </>;
}

export function Pay({id,tx,history,reload}) {
  const [show,setShow]=useState(false);
  const {run,busy,notice}=useAction();
  if(history.some(p=>p.state==='pending' && p.from===tx.from && p.to===tx.to))
    return <p>Awaiting confirmation. Check payment history before paying again.</p>;
  if(tx.offline) return <p>Guest recipient · settle offline. In-app confirmation requires a registered recipient.</p>;
  if(!tx.canRecord) return null;
  const link='upi://pay?pa='+encodeURIComponent(tx.upi)+'&pn='+encodeURIComponent(Array.from(tx.toName).slice(0,50).join(''))+'&am='+tx.amount.toFixed(2)+'&cu=INR';
  function report(){
    if(window.confirm(tx.guest?'Have you verified receipt of ₹'+tx.amount.toFixed(2)+' from this guest?':'Have you already sent ₹'+tx.amount.toFixed(2)+' to '+tx.toName+'?'))
      run(async()=>{await sharing.report(id,tx);await reload();});
  }
  return <div className="ss-share">
    <p>{tx.upi?'UPI · '+tx.upi+' · Check the recipient in your payment app.':'No UPI ID saved. You can settle offline.'} SplitSmart cannot verify bank transfers.</p>
    <div className="share-line">
      {tx.upi && !tx.guest && <a className="btn btn-primary btn-sm" href={link}>Pay via UPI</a>}
      {tx.upi && <button className={btn} onClick={()=>setShow(!show)}>{show?'Hide QR code':'Show QR code'}</button>}
      <button className={btn} disabled={busy} onClick={report}>{tx.guest?'Confirm guest payment received':'Mark as paid'}</button>
    </div>
    {show && <QR value={link} label="UPI payment QR"/>}{notice}
  </div>;
}
export function PaymentHistory({id,history,me,reload}) {
  const {run,busy,notice}=useAction();
  function respond(p,state) {
    if(state==='confirmed' && !window.confirm('Have you verified that ₹'+(p.paise/100).toFixed(2)+' arrived in your account?')) return;
    run(async()=>{await sharing.respond(id,p._id,state);await reload();});
  }
  return <section className="ss-share">
    <div className="share-line"><h3>Payment history</h3><button className={btn} onClick={reload}>Refresh payments</button></div>
    <p>Balances change only after the recipient confirms receipt.</p>{notice}
    {[...history].reverse().map(p=><div key={p._id} className="share-entry">
      <strong>{p.fromName} → {p.toName} · ₹{(p.paise/100).toFixed(2)}</strong>
      <p>{p.state} {p.guestReceipt?'· guest receipt':''} · {new Date(p.updatedAt).toLocaleString()}</p>
      {p.state==='pending' && <div className="share-line">
        {me===p.to && <>
          <button disabled={busy} className={btn} onClick={()=>respond(p,'confirmed')}>Confirm receipt</button>
          <button disabled={busy} className={btn} onClick={()=>respond(p,'rejected')}>Reject</button>
        </>}
        {me===p.from && <button disabled={busy} className={btn} onClick={()=>respond(p,'cancelled')}>Cancel report</button>}
      </div>}
    </div>)}
  </section>;
}
