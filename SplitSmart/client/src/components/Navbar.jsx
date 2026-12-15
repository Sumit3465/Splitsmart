import React from 'react';
import { Link, NavLink, useMatch, useNavigate } from 'react-router-dom';
import { Layers, Receipt, ChartColumn, LogOut, CircleUserRound } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import './navigation.css';

const sections = [
  ['/dashboard', 'My groups', Layers],
  ['/expenses', 'Expenses', Receipt],
  ['/analytics', 'Analytics', ChartColumn],
  ['/profile', 'Profile', CircleUserRound]
];

export function Navbar() {
  const {user, logout, loading} = useAuth();
  const navigate = useNavigate();
  const inGroup = useMatch('/groups/:id');
  return <header className="ss-top">
    <div className="ss-top-inner">
      <Link className="brand-link" to="/"><span className="logo-badge">S</span>
        <span className="brand-title">SplitSmart</span>
      </Link>
      {user ? <>
        <nav className="ss-tabs" aria-label="Account navigation">
          {sections.map(([path,label,Icon]) => (
            <NavLink key={path} to={path} aria-label={label==='Profile'?'My profile':label}
              className={({isActive}) => isActive || (inGroup && path==='/dashboard') ? 'current' : ''}>
              <Icon size={18} aria-hidden="true"/>
              {label==='Profile' && <span className="ss-initial">{user.name.charAt(0).toUpperCase()}</span>}
              <span className="ss-caption">{label}</span>
              {label==='Profile' && <span className="ss-username">{user.name}</span>}
            </NavLink>
          ))}
        </nav>
        <button className="btn btn-outline btn-sm" onClick={()=>{logout();navigate('/login',{replace:true});}}>
          <LogOut size={16}/> Logout
        </button>
      </> : !loading && <nav className="ss-public">
        <NavLink to="/login">Log in</NavLink><NavLink to="/register">Sign up</NavLink>
      </nav>}
    </div>
  </header>;
}
