import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { LoadingSpinner } from '../components/LoadingSpinner';
import './analytics.css';

const rupees = new Intl.NumberFormat('en-IN', {style:'currency',currency:'INR'});
const money = amount => rupees.format(amount/100);
const cents = e => Math.round(e.amount*100);
const month = e => e.date?.slice(0,7) || 'Undated';
const category = e => e.category || 'Other';
const sum = rows => rows.reduce((n,e) => n+cents(e),0);
const label = key => key === 'Undated' ? key :
  new Date(key+'-01T00:00:00Z').toLocaleDateString('en-IN',{month:'short',year:'numeric',timeZone:'UTC'});

function Breakdown({rows, by, selected, select, title}) {
  const totals = new Map();
  for (const e of rows) totals.set(by(e), (totals.get(by(e)) || 0)+cents(e));
  const monthly = by === month;
  const bars = [...totals].sort(([a,x],[b,y]) => monthly ? b.localeCompare(a) : y-x);
  const scale = Math.max(1, ...totals.values());
  return <section className="card">
    <h2>{title}</h2>
    <p>Select a {monthly ? 'month' : 'category'} to filter. Select again to clear.</p>
    {bars.map(([key,value]) => <button type="button" key={key}
      aria-pressed={key === selected} className="plot-bar"
      onClick={() => select(key === selected ? '' : key)}>
      <span>{monthly ? label(key) : key}</span><b>{money(value)}</b>
      <i aria-hidden="true"><i style={{width:value/scale*100+'%'}}/></i>
    </button>)}
  </section>;
}

export function Analytics() {
  const {user} = useAuth();
  const [rows,setRows] = useState(null);
  const [error,setError] = useState('');
  const [attempt,retry] = useState(0);
  const [group,setGroup] = useState('');
  const [period,setPeriod] = useState('');
  const [type,setType] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    const {signal} = controller;
    api.expenses.getAll(null,signal).then(data => {
      if (!Array.isArray(data)) throw new Error('Unable to read expenses.');
      if (!signal.aborted) setRows(data);
    }).catch(err => {if (!signal.aborted) setError(err.message);});
    return () => controller.abort();
  },[attempt]);
  if (error) return <div className="main-content" role="alert">
    <p className="alert alert-error">{error}</p>
    <button className="btn btn-outline" onClick={() => {setError('');retry(n=>n+1);}}>Retry</button>
  </div>;
  if (!rows) return <LoadingSpinner message="Loading analytics…"/>;
  const groups = new Map(rows.filter(e=>e.group?._id).map(e=>[e.group._id,e.group.name]));
  const base = rows.filter(e=>!group || e.group?._id === group);
  const inMonth = e => !period || month(e) === period;
  const inCategory = e => !type || category(e) === type;
  const visible = base.filter(e=>inMonth(e) && inCategory(e));
  function reset(id='') {setGroup(id);setPeriod('');setType('');}

  return <div className="overview insights">
    <header className="ov-row">
      <div><small>ANALYTICS</small><h1>Spending breakdown</h1></div>
      {rows.length > 0 && <select aria-label="Group" className="form-select" value={group}
        onChange={e=>reset(e.target.value)}>
        <option value="">All groups</option>
        {[...groups].map(([id,name])=><option key={id} value={id}>{name}</option>)}
      </select>}
    </header>
    {!rows.length ? <section className="card"><h2>No expenses yet</h2>
      <p>Add an expense in a group to see your spending breakdown.</p>
      <Link className="btn btn-primary" to="/dashboard">My groups</Link>
    </section> : <>
      <div className="ov-row"><span>{period ? label(period) : 'All months'} · {type || 'All categories'}</span>
        <button className="btn btn-outline btn-sm" onClick={()=>reset()}>Reset filters</button></div>
      <div className="ov-stats" aria-live="polite">
        <div><span>Group spend</span><strong>{money(sum(visible))}</strong></div>
        <div><span>You paid</span><strong>{money(sum(visible.filter(e=>e.paidBy?._id===user._id)))}</strong></div>
        <div><span>Expenses</span><strong>{visible.length}</strong></div>
      </div>
      <div className="plots">
        <Breakdown title="By category" rows={base.filter(inMonth)} by={category} selected={type} select={setType}/>
        <Breakdown title="By month" rows={base.filter(inCategory)} by={month} selected={period} select={setPeriod}/>
      </div>
      <section className="card">
        <h2>Matching expenses</h2>
        {visible.map(e=><Link key={e._id} className="ov-entry" to={`/groups/${e.group?._id}`}>
          <div>{e.description}<span>{e.group?.name} · {e.date?.slice(0,10)} · {e.paidBy?.name || 'Member'} paid</span></div>
          <b>{money(cents(e))}</b>
        </Link>)}
      </section>
    </>}
  </div>;
}
