import {UpiSettings} from "../components/Sharing";
import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import './profile.css';

function AccountStats({id}) {
  const [stats, setStats] = useState(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    Promise.all([api.groups.getAll(), api.expenses.getAll()]).then(([groups, expenses]) => {
      const mine = expenses.filter(e => e.paidBy?._id === id);
      const total = mine.reduce((sum,e) => sum + Math.round(e.amount * 100), 0);
      if (active) setStats([groups.length, mine.length,
        (total/100).toLocaleString('en-IN', {style:'currency',currency:'INR'})]);
    }).catch(() => { if (active) setStats(false); });
    return () => { active = false; };
  }, [id,attempt]);
  if (stats === null) return <p role="status">Loading totals…</p>;
  if (!stats) return <button className="btn btn-outline" onClick={() => {
    setStats(null); setAttempt(n => n+1);
  }}>Retry loading totals</button>;
  return <div className="ov-stats">
    {['Groups','Expenses you paid','Total you paid'].map((title,i) =>
      <div key={title}><span>{title}</span><strong>{stats[i]}</strong></div>)}
  </div>;
}

function AccountForm({password=false}) {
  const {user,updateProfile,changePassword} = useAuth();
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState('');
  const [error,setError] = useState('');
  function clear() { setMessage(''); setError(''); }
  async function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    clear();
    setBusy(true);
    try {
      if (password) {
        const newPassword = data.get('newPassword');
        if (newPassword !== data.get('confirm')) throw new Error('Passwords do not match.');
        await changePassword({currentPassword:data.get('currentPassword'), newPassword});
        form.reset();
        setMessage('Password updated. Other sessions will need to sign in again.');
      } else {
        const name = data.get('name').trim();
        if (!name) throw new Error('Enter your name.');
        await updateProfile(name);
        form.elements.namedItem('name').value = name;
        setMessage('Name saved.');
      }
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  return <form className="card" onSubmit={submit} onInput={clear}>
    <h2>{password ? 'Change password' : 'Account details'}</h2>
    {password ? <>
      <label>Current password<input className="form-input" type="password" required name="currentPassword" autoComplete="current-password"/></label>
      <label>New password<input className="form-input" type="password" required name="newPassword" minLength={8} autoComplete="new-password" placeholder="At least 8 characters"/></label>
      <label>Confirm new password<input className="form-input" type="password" required name="confirm" autoComplete="new-password"/></label>
    </> : <>
      <label>Full name<input className="form-input" name="name" required maxLength={60} defaultValue={user.name} autoComplete="name"/></label>
      <label>Email address<input className="form-input" value={user.email} readOnly/></label>
      {user.createdAt && <p>Member since {new Date(user.createdAt).toLocaleDateString('en-IN',{dateStyle:'long'})}</p>}
    </>}
    {message && <p role="status" className="alert alert-success">{message}</p>}
    {error && <p role="alert" className="alert alert-error">{error}</p>}
    <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : password ? 'Update password' : 'Save name'}</button>
  </form>;
}

export function Profile() {
  const {user,logout} = useAuth();
  const navigate = useNavigate();
  return <div className="overview profile-page">
    <header className="ov-row">
      <div><small>MY PROFILE</small><h1>{user.name}</h1></div>
      <button className="btn btn-outline" onClick={() => {logout();navigate('/login',{replace:true});}}>Sign out</button>
    </header>
    <AccountStats id={user._id}/>
    <UpiSettings/>
    <div className="account-forms"><AccountForm/><AccountForm password/></div>
  </div>;
}
