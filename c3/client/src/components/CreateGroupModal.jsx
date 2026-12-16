import { FormDialog } from './FormDialog';
import React, {useState, useEffect} from 'react';
import {api} from '../services/api';

export function CreateGroupModal({isOpen, ...props}) {
  return isOpen ? <GroupForm {...props}/> : null;
}

function GroupForm({onClose,onGroupCreated,initial,expenses=[]}) {
  const owner = initial?.createdBy?._id ?? initial?.createdBy;
  const linked = new Set(expenses.flatMap(e => [e.paidBy,...(e.participants || [])]).map(u => u?._id ?? u));
  const title = initial ? "Edit group" : "Create group";
  const [query,setQuery] = useState('');
  const [results,setResults] = useState([]);
  const [members,setMembers] = useState(() => initial?.members.filter(m=>m._id !== owner) || []);
  const [guest,setGuest] = useState('');
  const [guests,setGuests] = useState([]);
  const [error,setError] = useState('');
  const [busy,setBusy] = useState(false);
  const [status,setStatus] = useState('');

  useEffect(() => {
    let active = true;
    setResults([]);
    setStatus('');
    if (query.trim().length < 2) return;
    setStatus('Searching…');
    const timer = setTimeout(async () => {
      try {
        const rows = await api.auth.searchUsers(query.trim());
        if (!active) return;
        const available = rows.filter(r => !members.some(m => m._id === r._id));
        setResults(available);
        setStatus(available.length ? '' : 'No more matches. Try another search or add a guest.');
      } catch (err) {
        if (active) setStatus(err.message);
      }
    }, 300);
    return () => {active = false; clearTimeout(timer);};
  }, [query,members]);

  function addGuest() {
    const name = guest.trim();
    if (!name || guests.some(n => n.toLowerCase() === name.toLowerCase()))
      return setError('Enter a unique guest name.');
    setGuests([...guests,name]);
    setGuest(''); setError('');
  }

  async function submit(event) {
    event.preventDefault();
    if (guest.trim() || query.trim()) return setError('Add or clear the pending member first.');
    const data = new FormData(event.currentTarget);
    const removed = initial?.members.filter(m => m._id !== owner && !members.some(x => x._id === m._id));
    if (removed?.length && !window.confirm("Remove from group: " + removed.map(m => m.name).join(", ") + "?")) return;
    setBusy(true); setError('');
    try {
      const payload = {
        name:data.get('name').trim(), description:data.get('description'),
        members:members.map(m => m._id), guests
      };
      const group = initial
        ? await api.groups.update(initial._id, {...payload, version:initial.__v})
        : await api.groups.create(payload);
      onGroupCreated(group);
      onClose();
    } catch (err) { setError(err.message); setBusy(false); }
  }

  return <FormDialog title={title} busy={busy} onClose={onClose}>
    <form className="modal-card" onSubmit={submit}>
      <fieldset disabled={busy} className="grid gap-3 border-none min-w-0">
        <h2>{title}</h2>
        <input className="form-input" name="name" defaultValue={initial?.name} required placeholder="Group name" aria-label="Group name"/>
        <input className="form-input" name="description" defaultValue={initial?.description} placeholder="Description (optional)" aria-label="Description"/>
        <p>{initial ? "You stay as creator. Members with recorded expenses cannot be removed." : "You’re included automatically."}</p>
        <label>Registered members
          <input className="form-input" placeholder="Search by name or email" value={query} maxLength={100}
            onChange={e => setQuery(e.target.value)} onKeyDown={e => {if(e.key==='Enter') e.preventDefault();}}/>
        </label>
        <small role="status">{status}</small>
        {results.length > 0 && <div className="grid max-h-40 overflow-y-auto">
          {results.map(m => <button type="button" className="btn btn-outline" key={m._id}
            onClick={() => {setMembers([...members,m]); setQuery(''); setError('');}}>
            {m.name} · {m.email}
          </button>)}
        </div>}
        <label>Guest without an account
          <input className="form-input" placeholder="Guest name" maxLength={60} value={guest}
            onChange={e => setGuest(e.target.value)} onKeyDown={e => {if(e.key==='Enter'){e.preventDefault();addGuest();}}}/>
        </label>
        <button type="button" className="btn btn-outline" onClick={addGuest}>+ Add guest</button>
        <div className="flex flex-wrap gap-2">
          {members.map(m => <button type="button" className="btn btn-outline" key={m._id}
            style={{whiteSpace:"normal",overflowWrap:"anywhere",maxWidth:"100%"}}
            disabled={linked.has(m._id)} aria-label={(linked.has(m._id) ? "Locked: " : "Remove ") + m.name}
            onClick={() => setMembers(members.filter(x => x !== m))}>{m.name}{!m.guestGroup && " · " + m.email}{linked.has(m._id) ? " · Locked" : " ×"}</button>)}
          {guests.map(n => <button type="button" className="btn btn-outline" key={n}
            onClick={() => setGuests(guests.filter(x => x !== n))}>{n} (Guest) ×</button>)}
        </div>
        {error && <p role="alert" className="text-red-400">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-outline" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary">{busy ? 'Saving…' : initial ? 'Save changes' : 'Create group'}</button>
        </div>
      </fieldset>
    </form>
  </FormDialog>;
}
