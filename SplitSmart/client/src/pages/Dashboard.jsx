import {JoinGroup} from "../components/Sharing";
import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { CreateGroupModal } from '../components/CreateGroupModal';
import { Plus, Users, ArrowUpRight, Wallet, Receipt, Search } from "lucide-react";
import { LoadingSpinner } from "../components/LoadingSpinner";
import "./dashboard.css";

const format = new Intl.NumberFormat("en-IN", { style:"currency", currency:"INR" });
const money = cents => format.format(cents / 100);
const idOf = entry => entry?._id ?? entry;

export const Dashboard = () => {
  const { user } = useAuth();
  const [groups, setGroups] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [error, setError] = useState('');

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      setError('');
      const [groupsData, expensesData] = await Promise.all([
        api.groups.getAll(),
        api.expenses.getAll()
      ]);
      setGroups(groupsData || []);
      setExpenses(expensesData || []);
    } catch (err) {
      setError(err.message || 'Could not load groups. Ensure backend is running.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const [query, setQuery] = useState('');
  if (loading) return <LoadingSpinner message="Loading your groups…" />;
  if (error) return <div role="alert" className="main-content">
    <p className="alert alert-error">{error}</p>
    <button className="btn btn-outline" onClick={fetchDashboardData}>Retry</button>
  </div>;

  const totals = new Map();
  let total = 0, paid = 0;
  for (const expense of expenses) {
    const id = idOf(expense.group);
    const amount = Math.round(expense.amount * 100);
    total += amount;
    if (idOf(expense.paidBy) === user._id) paid += amount;
    const sum = totals.get(id) || { count: 0, amount: 0 };
    totals.set(id, { count: sum.count + 1, amount: sum.amount + amount });
  }
  const matches = groups.filter(g => g.name.toLowerCase().includes(query.trim().toLowerCase()));
  const stats = [
    [Wallet, 'Total group spend', money(total)],
    [Receipt, 'You paid', money(paid)],
    [Users, 'Groups', groups.length]
  ];

  return <div className="overview">
    <header className="ov-row">
      <div><small>OVERVIEW</small><h1>Hi, {user.name.split(' ')[0]}!</h1></div>
      <button className="btn btn-primary" onClick={() => setIsModalOpen(true)}>
        <Plus size={18}/> Create group
      </button>
    </header>
    <JoinGroup/>
    <section className="ov-stats" aria-label="All-time totals">
      {stats.map(([Icon, label, value]) => <div key={label}>
        <span><Icon size={19}/>{label}</span><strong>{value}</strong>
      </div>)}
    </section>
    <div className="ov-columns">
      <section>
        <div className="ov-row">
          <h2>My groups</h2>
          {groups.length > 0 && <label className="ov-search">
            <Search size={16}/><input type="search" aria-label="Search groups" placeholder="Search groups"
              value={query} onChange={e => setQuery(e.target.value)}/>
          </label>}
        </div>
        {!groups.length ? <p>Create your first group to start sharing expenses.</p> :
          !matches.length && <p>No matching groups. Try a different name.</p>}
        {matches.map(g => {
          const sum = totals.get(g._id);
          return <Link className="ov-group" key={g._id} to={`/groups/${g._id}`}>
            <div className="ov-row">
              <h3>{g.name}</h3><ArrowUpRight size={20}/>
            </div>
            {g.description && <p>{g.description}</p>}
            <div className="ov-row">
              <span>{g.members.length} {g.members.length === 1 ? 'member' : 'members'} · {sum?.count || 0} {sum?.count === 1 ? 'expense' : 'expenses'}</span>
              <b>{money(sum?.amount || 0)}</b>
            </div>
          </Link>;
        })}
      </section>
      <section>
        <div className="ov-row"><h2>Recent expenses</h2><Link to="/expenses" style={{color:"var(--accent)"}}>View all</Link></div>
        {!expenses.length && <p>Expenses will appear here when you add them to a group.</p>}
        {expenses.slice(0,5).map(e => <Link key={e._id} className="ov-entry" to={`/groups/${idOf(e.group)}`}>
          <div><b>{e.description}</b><span>{e.group?.name} · {idOf(e.paidBy) === user._id ? 'You' : e.paidBy?.name || 'Member'} paid</span></div>
          <b>{money(Math.round(e.amount * 100))}</b>
        </Link>)}
      </section>
    </div>
    <CreateGroupModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)}
      onGroupCreated={group => { setQuery(''); setGroups(prev => [group, ...prev]); }}/>
  </div>;
};
