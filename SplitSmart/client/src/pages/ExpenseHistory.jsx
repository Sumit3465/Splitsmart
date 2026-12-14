import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api';
import { LoadingSpinner } from '../components/LoadingSpinner';
import './history.css';

const currency = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });

export function ExpenseHistory() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState('');
  const [category, setCategory] = useState('');
  const [order, setOrder] = useState('newest');

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    setLoading(true);
    setError('');
    api.expenses.getAll(null, signal)
      .then(data => {
        if (!Array.isArray(data)) throw new Error('Unexpected expense response.');
        if (!signal.aborted) setRows(data);
      })
      .catch(err => { if (!signal.aborted) setError(err.message); })
      .finally(() => { if (!signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [attempt]);

  if (loading) return <LoadingSpinner message="Loading expenses…" />;

  const groups = new Map(rows.filter(e => e.group?._id).map(e => [e.group._id, e.group.name]));
  const categories = [...new Set(rows.map(e => e.category).filter(Boolean))].sort();
  const term = query.trim().toLowerCase();
  const visible = rows.filter(e =>
    (!group || e.group?._id === group) && (!category || category === e.category) &&
    (!term || [e.description, e.paidBy?.name, e.group?.name].some(s => s?.toLowerCase().includes(term)))
  );
  if (order === 'highest') visible.sort((a,b) => b.amount - a.amount);
  if (order === 'oldest') visible.reverse();
  const total = visible.reduce((sum,e) => sum + Math.round(e.amount * 100), 0);
  function reset() {
    setQuery(''); setGroup(''); setCategory(''); setOrder('newest');
  }

  return <section className="overview ledger">
    <header><small>ALL GROUPS</small><h1>Expense history</h1></header>
    {error ? <div className="card" role="alert">
      <p>{error}</p><button className="btn btn-outline" onClick={() => setAttempt(n => n+1)}>Retry</button>
    </div> : !rows.length ? <div className="card">
      <h2>No expenses yet</h2>
      <p>Open a group and add an expense to see it here.</p>
      <Link className="btn btn-primary" to="/dashboard">My groups</Link>
    </div> : <>
      <div className="ledger-filters">
        <label>Search<input type="search" className="form-input" value={query}
          placeholder="Expense, payer or group" onChange={e => setQuery(e.target.value)}/></label>
        <label>Group<select className="form-select" value={group} onChange={e => setGroup(e.target.value)}>
          <option value="">All groups</option>
          {[...groups].map(([id,name]) => <option key={id} value={id}>{name}</option>)}
        </select></label>
        <label>Category<select className="form-select" value={category} onChange={e => setCategory(e.target.value)}>
          <option value="">All categories</option>
          {categories.map(c => <option key={c}>{c}</option>)}
        </select></label>
        <label>Sort by<select className="form-select" value={order} onChange={e => setOrder(e.target.value)}>
          <option value="newest">Newest first</option><option value="oldest">Oldest first</option>
          <option value="highest">Highest amount</option>
        </select></label>
      </div>
      <div className="ov-row ledger-summary">
        <div aria-live="polite"><strong>{currency.format(total/100)}</strong> · {visible.length} of {rows.length} expenses</div>
        <button className="btn btn-outline btn-sm" onClick={reset}>Reset filters</button>
      </div>
      <div className="card">
        {!visible.length && <p>No matching expenses. Try another search or reset the filters.</p>}
        {visible.map(e => <article key={e._id} className="ov-row ledger-item">
          <div><h3>{e.description}</h3>
            <p>{e.group?._id && <Link to={`/groups/${e.group._id}`}>{e.group.name}</Link>}
              {' · '}{e.paidBy?.name || 'Unknown payer'} paid · {e.category} · {e.date?.slice(0,10)}</p>
          </div>
          <b>{currency.format(e.amount)}</b>
        </article>)}
      </div>
    </>}
  </section>;
}
