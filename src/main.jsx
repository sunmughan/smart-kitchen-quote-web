import React, {useEffect, useMemo, useRef, useState} from 'react';
import {createRoot} from 'react-dom/client';
import '@astryxdesign/core/reset.css';
import '@astryxdesign/core/astryx.css';
import '@astryxdesign/theme-neutral/theme.css';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {Heading} from '@astryxdesign/core/Heading';
import './style.css';

const API = import.meta.env.VITE_API_URL || 'https://test.codeair.tech/smart-kitchen-api';
// Android Chrome cross site cookie block kar sakta hai, isliye session token
// first party storage me bhi rehta hai aur Bearer header se jaata hai.
// Data local save nahi hota, data sirf backend database me rehta hai.
const TOKEN_KEY = 'sk_session_token';
const getToken = () => { try { return localStorage.getItem(TOKEN_KEY) || ''; } catch { return ''; } };
const setToken = t => { try { t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY); } catch {} };
const apiFetch = (path, opts = {}) => fetch(API + path, {
  ...opts, credentials: 'include',
  headers: {...(opts.headers || {}), ...(getToken() ? {Authorization: 'Bearer ' + getToken()} : {})},
});
const uid = () => Math.random().toString(36).slice(2, 9);
const inr = n => 'Rs ' + Number(n || 0).toLocaleString('en-IN', {maximumFractionDigits: 0});
const today = () => new Date().toISOString().slice(0, 10);

const seed = {
  biz: {name: 'Smart Kitchen Studio', tagline: 'Modular kitchens, designed and built', phone: '', email: '', address: '', gstin: '', colour: '#b54708', logo: '', sign: '', seal: ''},
  pay: {qr: '', upi: '', bank: '', holder: '', ifsc: '', account: ''},
  leads: [], clients: [], docs: [],
};

function totals(doc) {
  const sub = doc.items.reduce((s, i) => s + (+i.qty || 0) * (+i.rate || 0), 0);
  const disc = sub * (+doc.discount || 0) / 100;
  const tax = doc.gst ? (sub - disc) * (+doc.gstRate || 18) / 100 : 0;
  const grand = sub - disc + tax;
  return {sub, disc, tax, grand, balance: grand - (+doc.paid || 0)};
}
function words(n) {
  const a = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  const two = x => x < 20 ? a[x] : b[Math.floor(x / 10)] + (x % 10 ? ' ' + a[x % 10] : '');
  const three = x => (x >= 100 ? a[Math.floor(x / 100)] + ' Hundred' + (x % 100 ? ' ' : '') : '') + (x % 100 ? two(x % 100) : '');
  n = Math.round(n); if (!n) return 'Zero Rupees Only';
  let out = '';
  const cr = Math.floor(n / 1e7), lk = Math.floor(n % 1e7 / 1e5), th = Math.floor(n % 1e5 / 1e3), rest = n % 1000;
  if (cr) out += three(cr) + ' Crore ';
  if (lk) out += two(lk) + ' Lakh ';
  if (th) out += two(th) + ' Thousand ';
  if (rest) out += three(rest);
  return out.trim() + ' Rupees Only';
}

function F({label, ...p}) {
  return <label className="f">{label}<input {...p} /></label>;
}
function Upload({label, value, onChange}) {
  return (
    <div className="col8">
      <span className="muted" style={{fontWeight: 700}}>{label}</span>
      {value ? <img className="thumb" src={value} alt={label} /> : null}
      <input type="file" accept="image/*" onChange={e => {
        const f = e.target.files[0]; if (!f) return;
        const r = new FileReader(); r.onload = () => onChange(r.result); r.readAsDataURL(f);
      }} />
    </div>
  );
}

function printDoc(state, doc) {
  const {biz, pay} = state;
  const client = state.clients.find(c => c.id === doc.clientId) || {};
  const t = totals(doc);
  const title = doc.type === 'invoice' ? (doc.gst ? 'Tax Invoice' : 'Bill of Supply') : 'Quotation';
  const showBank = t.grand > 100000 && pay.account;
  const rows = doc.items.map((i, x) => `<tr><td>${x + 1}</td><td><b>${i.name}</b>${i.spec ? `<div style="color:#667085;font-size:12px">${i.spec}</div>` : ''}</td><td>${i.qty} ${i.unit}</td><td class="r">${inr(i.rate)}</td><td class="r">${inr(i.qty * i.rate)}</td></tr>`).join('');
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>${title} ${doc.number}</title>
<style>body{font-family:Inter,system-ui,sans-serif;color:#101828;margin:0;padding:24px} .head{display:flex;justify-content:space-between;gap:16px;border-bottom:3px solid ${biz.colour};padding-bottom:16px} .logo{width:64px;height:64px;object-fit:contain} h1{margin:0;font-size:22px} .muted{color:#667085;font-size:13px} table{width:100%;border-collapse:collapse;margin:16px 0} th,td{padding:8px;border-bottom:1px solid #eaecf0;text-align:left;font-size:14px} .r{text-align:right} .box{border:1px solid #eaecf0;border-radius:8px;padding:16px} .flex{display:flex;gap:16px;flex-wrap:wrap} .grow{flex:1} .total{font-size:18px;font-weight:800} img.qr{width:140px;height:140px;object-fit:contain} img.sign{height:56px;object-fit:contain} @media print{body{padding:8px}}</style></head><body>
<div class="head"><div class="flex">${biz.logo ? `<img class="logo" src="${biz.logo}">` : ''}<div><h1>${biz.name}</h1><div class="muted">${biz.tagline}<br>${biz.address}<br>${biz.phone} ${biz.email}${biz.gstin ? '<br>GSTIN ' + biz.gstin : ''}</div></div></div>
<div style="text-align:right"><h1 style="color:${biz.colour}">${title}</h1><div class="muted">No ${doc.number}<br>Date ${doc.date}${doc.validity ? '<br>Valid till ' + doc.validity : ''}</div></div></div>
<div class="flex" style="margin-top:16px"><div class="box grow"><b>Client</b><br>${client.name || ''}<br><span class="muted">${client.phone || ''}<br>${client.site || client.address || ''}${client.gstin ? '<br>GSTIN ' + client.gstin : ''}</span></div></div>
<table><tr><th>#</th><th>Item</th><th>Qty</th><th class="r">Rate</th><th class="r">Amount</th></tr>${rows}</table>
<div class="flex"><div class="grow">
${pay.qr ? `<div class="box"><b>Scan to pay</b><br><img class="qr" src="${pay.qr}"><div class="muted">${pay.upi}</div></div>` : ''}
${showBank ? `<div class="box" style="margin-top:16px"><b>Bank details</b><br>${pay.bank}<br>Account holder ${pay.holder}<br>Account number ${pay.account}<br>IFSC ${pay.ifsc}</div>` : ''}
</div><div class="box grow">
<div class="flex" style="justify-content:space-between"><span>Subtotal</span><span>${inr(t.sub)}</span></div>
${t.disc ? `<div class="flex" style="justify-content:space-between"><span>Discount ${doc.discount}%</span><span>− ${inr(t.disc)}</span></div>` : ''}
${doc.gst ? `<div class="flex" style="justify-content:space-between"><span>GST ${doc.gstRate}%</span><span>${inr(t.tax)}</span></div>` : ''}
<div class="flex total" style="justify-content:space-between;border-top:1px solid #eaecf0;padding-top:8px;margin-top:8px"><span>Grand total</span><span>${inr(t.grand)}</span></div>
<div class="muted">${words(t.grand)}</div>
${doc.type === 'invoice' ? `<div class="flex" style="justify-content:space-between"><span>Paid</span><span>${inr(doc.paid)}</span></div><div class="flex" style="justify-content:space-between"><b>Balance due</b><b>${inr(t.balance)}</b></div>` : ''}
${doc.stages ? `<p class="muted"><b>Payment stages</b><br>${doc.stages.replace(/\n/g, '<br>')}</p>` : ''}
</div></div>
${doc.terms ? `<p class="muted" style="margin-top:16px"><b>Terms</b><br>${doc.terms.replace(/\n/g, '<br>')}</p>` : ''}
<div class="flex" style="margin-top:24px;justify-content:space-between"><div>Client signature<br><br>________________</div>
<div style="text-align:right">For ${biz.name}<br>${biz.sign ? `<img class="sign" src="${biz.sign}">` : '<br><br>'}${biz.seal ? `<img class="sign" src="${biz.seal}">` : ''}<br>Authorised signatory</div></div>
<script>window.onload=()=>setTimeout(()=>window.print(),300)<\/script></body></html>`;
  const w = window.open('', '_blank');
  w.document.write(html); w.document.close();
}

function App() {
  const [state, setState] = useState(seed);
  const [tab, setTab] = useState('home');
  const [loaded, setLoaded] = useState(false);
  const [editDoc, setEditDoc] = useState(null);
  const [auth, setAuth] = useState('checking');
  const [user, setUser] = useState(null);
  const [login, setLogin] = useState({username: '', password: ''});
  const [loginError, setLoginError] = useState('');
  const [signingIn, setSigningIn] = useState(false);
  const [setupRequired, setSetupRequired] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState(null);
  const first = useRef(true);

  // Secured auth: login bina app open nahi hota. Session backend database me hai,
  // browser me sirf httpOnly cookie jaati hai. Data bhi backend database se hi aata hai.
  const loadState = async () => {
    const r = await apiFetch('/state');
    if (r.status === 401) { setToken(''); setAuth('out'); return; }
    const d = await r.json().catch(() => ({}));
    if (d && d.state) setState({...seed, ...d.state});
    first.current = true;
    setLoaded(true);
  };
  useEffect(() => {
    let live = true;
    const check = async (tries) => {
      try {
        const r = await apiFetch('/auth/me');
        if (!live) return;
        if (r.status === 401) { setToken(''); setAuth('out'); return; }
        if (!r.ok) throw new Error('me ' + r.status);
        const d = await r.json().catch(() => ({}));
        setUser(d.user || null); setAuth('in'); loadState();
      } catch {
        // Network atke to login screen mat dikhao, session check dobara karo.
        if (live && tries > 0) setTimeout(() => check(tries - 1), 2000);
        else if (live) setAuth('error');
      }
    };
    check(3);
    return () => { live = false; };
  }, []);
  // Logout ya session khatam hone par setup status backend se fresh lo.
  // Admin ban chuka ho to setupRequired false rahega, Create admin login nahi aayega.
  useEffect(() => {
    if (auth !== 'out') return;
    let live = true;
    apiFetch('/auth/setup-status')
      .then(r => r.json()).then(d => { if (live) setSetupRequired(!!d.setupRequired); }).catch(() => {});
    return () => { live = false; };
  }, [auth]);
  useEffect(() => {
    if (auth !== 'in' || !loaded) return;
    if (first.current) { first.current = false; return; }
    const id = setTimeout(() => {
      apiFetch('/state', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({state})})
        .then(r => { if (r.status === 401) { setToken(''); setAuth('out'); setLoaded(false); } })
        .catch(() => {});
    }, 800);
    return () => clearTimeout(id);
  }, [state, loaded, auth]);

  const signIn = async e => {
    e.preventDefault();
    setSigningIn(true); setLoginError('');
    try {
      const r = await apiFetch(setupRequired ? '/auth/setup' : '/auth/login', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(login)});
      const d = await r.json().catch(() => ({}));
      if (!r.ok) { setLoginError(d.error || 'Login nahi hua. Username password check karo.'); return; }
      if (d.token) setToken(d.token);
      setUser(d.user || {username: login.username});
      setSetupRequired(false);
      setLogin({username: '', password: ''});
      setAuth('in'); loadState();
    } catch {
      setLoginError('Backend se connect nahi hua. Dobara try karo.');
    } finally { setSigningIn(false); }
  };
  const signOut = async () => {
    // Logout sirf isi browser ka session khatam karega, phone aur dusra browser safe rahega.
    await apiFetch('/auth/logout', {method: 'POST'}).catch(() => {});
    setToken(''); setMenuOpen(false);
    // Admin maujood hai isliye logout ke turant baad Sign in hi aayega.
    // Upar wala effect backend se setup status fresh confirm bhi kar lega.
    setSetupRequired(false);
    setAuth('out'); setUser(null); setLoaded(false); setState(seed); setTab('home');
  };

  const set = (k, v) => setState(s => ({...s, [k]: typeof v === 'function' ? v(s[k]) : v}));
  // Settings ka Save button: Branding aur Payment dono ek dabane par
  // backend database me save hote hain. Success tabhi dikhta hai jab
  // backend sach me save kar de, fail ho to exact error dikhta hai.
  const saveSettings = async () => {
    setSaving(true); setSaveMsg(null);
    try {
      const r = await apiFetch('/state', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({state})});
      const d = await r.json().catch(() => ({}));
      if (r.status === 401) { setToken(''); setAuth('out'); setLoaded(false); return; }
      if (!r.ok) { setSaveMsg({ok: false, text: 'Save nahi hua: ' + (d.error || ('backend ne ' + r.status + ' diya'))}); return; }
      setSaveMsg({ok: true, text: 'Settings save ho gayi.'});
    } catch {
      setSaveMsg({ok: false, text: 'Save nahi hua: backend se connect nahi hua. Dobara try karo.'});
    } finally { setSaving(false); }
  };
  const setBiz = v => { setSaveMsg(null); set('biz', v); };
  const setPay = v => { setSaveMsg(null); set('pay', v); };
  const pending = useMemo(() => state.docs.filter(d => d.type === 'invoice').reduce((s, d) => s + Math.max(0, totals(d).balance), 0), [state.docs]);
  const quoted = useMemo(() => state.docs.filter(d => d.type === 'quotation').reduce((s, d) => s + totals(d).grand, 0), [state.docs]);

  const newDoc = type => {
    const n = state.docs.filter(d => d.type === type).length + 1;
    const doc = {id: uid(), type, number: (type === 'invoice' ? 'INV' : 'QT') + '-' + new Date().getFullYear() + '-' + String(n).padStart(3, '0'),
      date: today(), validity: '', clientId: state.clients[0]?.id || '', gst: true, gstRate: 18, discount: 0, paid: 0,
      stages: '10% booking\n50% material order\n30% delivery\n10% handover', terms: 'Final billing on actual site measurement.\nScope outside this document needs written approval first.',
      items: [{name: 'Base unit', spec: 'BWP plywood 18mm, laminate shutter, soft close hardware', qty: 10, unit: 'rft', rate: 12000}]};
    set('docs', d => [doc, ...d]); setEditDoc(doc.id); setTab(type);
  };
  const doc = state.docs.find(d => d.id === editDoc);
  const updDoc = patch => set('docs', ds => ds.map(d => d.id === editDoc ? {...d, ...patch} : d));

  if (auth !== 'in') {
    return (
      <div className="login-shell">
        <form className="card login-card" onSubmit={signIn}>
          <div className="brand">
            <div className="logo" style={{background: seed.biz.colour}}>S</div>
            <div><h1>Smart Kitchen Studio</h1><p>Quotation and invoice studio</p></div>
          </div>
          <h2>{setupRequired ? 'Create admin login' : 'Sign in'}</h2>
          {auth === 'checking' ? <p className="muted">Session check ho raha hai.</p> : auth === 'error' ? (
            <>
              <p className="muted">Backend se connect nahi ho raha. Login screen ka matlab ye nahi ki session khatam ho gaya.</p>
              <button className="btn login-btn" type="button" onClick={() => window.location.reload()}>Dobara try karo</button>
            </>
          ) : (
            <>
              {setupRequired ? <p className="muted">Pehli baar setup hai. Apna login email aur password yahi set karo, phir app khulega.</p> : null}
              <label className="f">Email
                <input type="email" autoComplete="username" required value={login.username} onChange={e => setLogin({...login, username: e.target.value})} />
              </label>
              <label className="f">Password
                <input type="password" autoComplete={setupRequired ? 'new-password' : 'current-password'} required value={login.password} onChange={e => setLogin({...login, password: e.target.value})} />
              </label>
              {loginError ? <p className="login-error">{loginError}</p> : null}
              <button className="btn login-btn" type="submit" disabled={signingIn}>{signingIn ? 'Please wait' : (setupRequired ? 'Create admin and open app' : 'Sign in')}</button>
            </>
          )}
        </form>
      </div>
    );
  }

  return (
    <div className="shell">
      <header className="topbar">
        <button className="brand brand-btn" type="button" aria-label="Home dashboard kholo" onClick={() => { setTab('home'); setMenuOpen(false); }}>
          <div className="logo" style={{background: state.biz.colour}}>{state.biz.logo ? <img src={state.biz.logo} alt="" /> : (state.biz.name || 'S')[0]}</div>
          <div><h1>{state.biz.name}</h1><p>Smart Kitchen Studio</p></div>
        </button>
        <button className="btn" onClick={() => newDoc('quotation')}>+ New quotation</button>
        <button className="burger" type="button" aria-label="Menu kholo" onClick={() => setMenuOpen(true)}>☰</button>
      </header>

      <div className="layout">
      {menuOpen ? <div className="drawer-overlay" onClick={() => setMenuOpen(false)} /> : null}
      <nav className={'menu' + (menuOpen ? ' open' : '')} aria-label="Main menu">
        <div className="menu-head">
          <div className="menu-title">Menu</div>
          <button className="drawer-close" type="button" aria-label="Menu band karo" onClick={() => setMenuOpen(false)}>✕</button>
        </div>
        {[['home', '⌂', 'Home'], ['leads', '◎', 'Leads'], ['clients', '◉', 'Clients'], ['quotation', '▤', 'Quotation'], ['invoice', '▦', 'Invoice'], ['settings', '⚙', 'Settings']].map(([k, icon, label]) =>
          <button key={k} className={'menu-item' + (tab === k ? ' on' : '')} onClick={() => { setTab(k); setMenuOpen(false); }}><span className="mi">{icon}</span>{label}</button>)}
        <div className="menu-spacer" />
        {user ? <div className="menu-user">{user.username}</div> : null}
        <button className="menu-item" onClick={signOut}><span className="mi">⏻</span>Logout</button>
      </nav>
      <main>

      {tab === 'home' && (
        <div className="col">
          <div className="page-head">
            <div><h2>Home</h2><p>Leads, clients, quotations aur invoices ka saaf hisaab.</p></div>
            <div className="row home-actions">
              <button className="btn" onClick={() => newDoc('quotation')}>New quotation</button>
              <button className="btn ghost" onClick={() => newDoc('invoice')}>New invoice</button>
              <button className="btn ghost" onClick={() => setTab('leads')}>Add lead</button>
            </div>
          </div>
          <div className="grid">
            <div className="card"><p className="kpi-label">Leads</p><p className="stat">{state.leads.length}</p></div>
            <div className="card"><p className="kpi-label">Clients</p><p className="stat">{state.clients.length}</p></div>
            <div className="card"><p className="kpi-label">Quoted value</p><p className="stat">{inr(quoted)}</p></div>
            <div className="card"><p className="kpi-label">Balance pending</p><p className="stat">{inr(pending)}</p></div>
          </div>
          <div className="card flush">
            <div className="card-head"><h2>Recent documents</h2><span className="muted">Amount Rs 1,00,000 se upar bank details PDF me auto aayegi, neeche sirf QR.</span></div>
            {state.docs.length === 0 ? <div className="empty">Abhi koi document nahi hai. New quotation se shuru karo.</div> : (
              <div className="table-wrap"><table>
                <thead><tr><th>Number</th><th>Client</th><th>Date</th><th>Type</th><th className="right">Amount</th><th className="right">Balance</th><th className="right">Action</th></tr></thead>
                <tbody>{state.docs.slice(0, 8).map(d => (
                  <tr key={d.id}>
                    <td><b>{d.number}</b></td>
                    <td>{state.clients.find(c => c.id === d.clientId)?.name || 'No client'}</td>
                    <td>{d.date}</td>
                    <td><span className="muted">{d.type === 'invoice' ? (d.gst ? 'Tax Invoice' : 'Bill of Supply') : 'Quotation'}</span></td>
                    <td className="right"><b>{inr(totals(d).grand)}</b></td>
                    <td className="right">{inr(Math.max(0, totals(d).balance))}</td>
                    <td className="right"><div className="row" style={{justifyContent: 'flex-end'}}>
                      <button className="btn ghost sm" onClick={() => {setEditDoc(d.id); setTab(d.type);}}>Open</button>
                      <button className="btn ghost sm" onClick={() => printDoc(state, d)}>PDF</button>
                    </div></td>
                  </tr>))}</tbody>
              </table></div>)}
          </div>
        </div>
      )}

      {tab === 'leads' && <People title="Leads" items={state.leads} fields={['name', 'phone', 'address', 'requirement']}
        statusField="status" statuses={['New', 'Contacted', 'Quoted', 'Negotiation', 'Won', 'Lost']}
        onChange={v => set('leads', v)}
        extra={lead => <button className="btn sm" onClick={() => {
          set('clients', c => [{id: uid(), name: lead.name, phone: lead.phone, address: lead.address, site: lead.address, gstin: '', stage: 'Not Started'}, ...c]);
          set('leads', ls => ls.map(l => l.id === lead.id ? {...l, status: 'Won'} : l));
        }}>Convert to client</button>} />}

      {tab === 'clients' && <People title="Clients" items={state.clients} fields={['name', 'phone', 'address', 'site', 'gstin']}
        statusField="stage" statuses={['Not Started', 'Design', 'Production', 'Delivery', 'Installation', 'Completed']}
        onChange={v => set('clients', v)}
        extra={client => {
          const inv = state.docs.filter(d => d.clientId === client.id && d.type === 'invoice');
          const paid = inv.reduce((s, d) => s + (+d.paid || 0), 0);
          const bal = inv.reduce((s, d) => s + Math.max(0, totals(d).balance), 0);
          return <span className="muted">Received {inr(paid)} · Balance {inr(bal)}</span>;
        }} />}

      {(tab === 'quotation' || tab === 'invoice') && (
        <div className="col">
          <div className="page-head">
            <div><h2>{tab === 'invoice' ? 'Invoice' : 'Quotation'}</h2><p>{tab === 'invoice' ? 'Tax Invoice aur Bill of Supply, paid aur balance ke saath.' : 'Client ko bhejne wali quotation, validity ke saath.'}</p></div>
            <button className="btn" onClick={() => newDoc(tab)}>New {tab}</button>
          </div>
          <div className="card flush">
            <div className="card-head"><h2>{tab === 'invoice' ? 'Invoices' : 'Quotations'} ({state.docs.filter(d => d.type === tab).length})</h2></div>
            {state.docs.filter(d => d.type === tab).length === 0 ? <div className="empty">Koi {tab} nahi hai. New {tab} se shuru karo.</div> : (
              <div className="table-wrap"><table>
                <thead><tr><th>Number</th><th>Client</th><th>Date</th><th>Type</th><th className="right">Amount</th><th className="right">Balance</th><th className="right">Action</th></tr></thead>
                <tbody>{state.docs.filter(d => d.type === tab).map(d => (
                  <tr key={d.id}>
                    <td><b>{d.number}</b></td>
                    <td>{state.clients.find(c => c.id === d.clientId)?.name || 'No client'}</td>
                    <td>{d.date}</td>
                    <td><span className="muted">{d.type === 'invoice' ? (d.gst ? 'Tax Invoice' : 'Bill of Supply') : 'Quotation'}</span></td>
                    <td className="right"><b>{inr(totals(d).grand)}</b></td>
                    <td className="right">{inr(Math.max(0, totals(d).balance))}</td>
                    <td className="right"><div className="row" style={{justifyContent: 'flex-end'}}>
                      <button className="btn ghost sm" onClick={() => setEditDoc(d.id)}>Edit</button>
                      {d.type === 'quotation' && <button className="btn ghost sm" onClick={() => {
                        const inv = {...d, id: uid(), type: 'invoice', number: 'INV-' + new Date().getFullYear() + '-' + String(state.docs.filter(x => x.type === 'invoice').length + 1).padStart(3, '0'), date: today()};
                        set('docs', ds => [inv, ...ds]); setEditDoc(inv.id); setTab('invoice');
                      }}>Make invoice</button>}
                      <button className="btn sm" onClick={() => printDoc(state, d)}>Preview PDF</button>
                    </div></td>
                  </tr>))}</tbody>
              </table></div>)}
          </div>

          {doc && (
            <div className="card col">
              <div className="row" style={{justifyContent: 'space-between'}}>
                <Heading level={2}>{doc.number}</Heading>
                <span className="muted">{totals(doc).grand > 100000 ? 'Bank details PDF me aayegi' : 'Sirf QR PDF me aayega'}</span>
              </div>
              <div className="grid2">
                <label className="f">Client
                  <select value={doc.clientId} onChange={e => updDoc({clientId: e.target.value})}>
                    <option value="">Select client</option>
                    {state.clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select></label>
                <F label="Number" value={doc.number} onChange={e => updDoc({number: e.target.value})} />
                <F label="Date" type="date" value={doc.date} onChange={e => updDoc({date: e.target.value})} />
                <F label="Valid till" type="date" value={doc.validity} onChange={e => updDoc({validity: e.target.value})} />
                <label className="f">GST
                  <select value={doc.gst ? 'yes' : 'no'} onChange={e => updDoc({gst: e.target.value === 'yes'})}>
                    <option value="yes">GST, Tax Invoice</option><option value="no">Non GST, Bill of Supply</option>
                  </select></label>
                <F label="GST percent" type="number" value={doc.gstRate} onChange={e => updDoc({gstRate: e.target.value})} />
                <F label="Discount percent" type="number" value={doc.discount} onChange={e => updDoc({discount: e.target.value})} />
                <F label="Paid amount" type="number" value={doc.paid} onChange={e => updDoc({paid: e.target.value})} />
              </div>
              <div style={{overflowX: 'auto'}}>
                <table>
                  <thead><tr><th>Item</th><th>Specification</th><th>Qty</th><th>Unit</th><th>Rate</th><th className="right">Amount</th><th></th></tr></thead>
                  <tbody>
                    {doc.items.map((i, x) => (
                      <tr key={x}>
                        <td><input value={i.name} onChange={e => updDoc({items: doc.items.map((y, z) => z === x ? {...y, name: e.target.value} : y)})} /></td>
                        <td><input value={i.spec} onChange={e => updDoc({items: doc.items.map((y, z) => z === x ? {...y, spec: e.target.value} : y)})} /></td>
                        <td><input type="number" value={i.qty} onChange={e => updDoc({items: doc.items.map((y, z) => z === x ? {...y, qty: e.target.value} : y)})} /></td>
                        <td><select value={i.unit} onChange={e => updDoc({items: doc.items.map((y, z) => z === x ? {...y, unit: e.target.value} : y)})}>
                          {['rft', 'sq ft', 'pcs', 'set', 'lot'].map(u => <option key={u}>{u}</option>)}</select></td>
                        <td><input type="number" value={i.rate} onChange={e => updDoc({items: doc.items.map((y, z) => z === x ? {...y, rate: e.target.value} : y)})} /></td>
                        <td className="right"><b>{inr(i.qty * i.rate)}</b></td>
                        <td><button className="btn ghost sm" onClick={() => updDoc({items: doc.items.filter((_, z) => z !== x)})}>Remove</button></td>
                      </tr>))}
                  </tbody>
                </table>
              </div>
              <div className="row">
                <button className="btn ghost" onClick={() => updDoc({items: [...doc.items, {name: '', spec: '', qty: 1, unit: 'pcs', rate: 0}]})}>Add item</button>
                {['Wall unit', 'Tall unit', 'Loft', 'Countertop', 'Accessories', 'Installation'].map(n =>
                  <button key={n} className="btn ghost sm" onClick={() => updDoc({items: [...doc.items, {name: n, spec: '', qty: 1, unit: 'rft', rate: 0}]})}>+ {n}</button>)}
              </div>
              <div className="grid2">
                <label className="f">Payment stages<textarea value={doc.stages} onChange={e => updDoc({stages: e.target.value})} /></label>
                <label className="f">Terms<textarea value={doc.terms} onChange={e => updDoc({terms: e.target.value})} /></label>
              </div>
              <div className="row" style={{justifyContent: 'space-between'}}>
                <div>
                  <div className="muted">Subtotal {inr(totals(doc).sub)} · Discount {inr(totals(doc).disc)} · GST {inr(totals(doc).tax)}</div>
                  <div className="stat">{inr(totals(doc).grand)}</div>
                  <div className="muted">{words(totals(doc).grand)} · Balance {inr(Math.max(0, totals(doc).balance))}</div>
                </div>
                <div className="row">
                  <button className="btn brand" onClick={() => printDoc(state, doc)}>Preview and Share PDF</button>
                  <button className="btn ghost" onClick={() => {set('docs', ds => ds.filter(d => d.id !== doc.id)); setEditDoc(null);}}>Delete</button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'settings' && (
        <div className="col">
          <div className="page-head"><div><h2>Settings</h2><p>Branding aur payment details yahi se badlo, phir Save dabao.</p></div>
            <button className="btn save-btn" type="button" onClick={saveSettings} disabled={saving}>{saving ? 'Saving' : 'Save settings'}</button></div>
        <div className="grid2">
          <div className="card col">
            <h2>Branding</h2>
            {['name', 'tagline', 'phone', 'email', 'address', 'gstin'].map(k =>
              <F key={k} label={k[0].toUpperCase() + k.slice(1)} value={state.biz[k]} onChange={e => setBiz({...state.biz, [k]: e.target.value})} />)}
            <F label="Brand colour" type="color" value={state.biz.colour} onChange={e => setBiz({...state.biz, colour: e.target.value})} />
            <Upload label="Logo" value={state.biz.logo} onChange={v => setBiz({...state.biz, logo: v})} />
            <Upload label="Signature" value={state.biz.sign} onChange={v => setBiz({...state.biz, sign: v})} />
            <Upload label="Seal, white background" value={state.biz.seal} onChange={v => setBiz({...state.biz, seal: v})} />
          </div>
          <div className="card col">
            <h2>Payment</h2>
            <Upload label="Payment QR, scan to pay" value={state.pay.qr} onChange={v => setPay({...state.pay, qr: v})} />
            {[['upi', 'UPI id'], ['bank', 'Bank name'], ['holder', 'Account holder'], ['ifsc', 'IFSC'], ['account', 'Account number']].map(([k, label]) =>
              <F key={k} label={label} value={state.pay[k]} onChange={e => setPay({...state.pay, [k]: e.target.value})} />)}
            <p className="muted">Amount Rs 1,00,000 se upar hoga to bank details PDF me auto aayegi, neeche sirf QR.</p>
          </div>
        </div>
          <div className="save-bar">
            {saveMsg ? <p className={'save-msg ' + (saveMsg.ok ? 'ok' : 'err')} role="status">{saveMsg.text}</p> : <p className="muted">Badlaav ke baad Save dabao, data database me save hoga.</p>}
            <button className="btn save-btn" type="button" onClick={saveSettings} disabled={saving}>{saving ? 'Saving' : 'Save settings'}</button>
          </div>
        </div>
      )}
      </main>
      </div>
    </div>
  );
}

function People({title, items, fields, statusField, statuses, onChange, extra}) {
  const blank = Object.fromEntries([...fields, statusField].map(f => [f, f === statusField ? statuses[0] : '']));
  const [form, setForm] = useState(blank);
  return (
    <div className="col">
      <div className="page-head"><div><h2>{title}</h2><p>{title === 'Leads' ? 'Naye enquiry yaha rakho, phir client banao.' : 'Client record, work stage aur balance yaha hai.'}</p></div></div>
      <div className="card col">
        <h2>Add {title.slice(0, -1).toLowerCase()}</h2>
        <div className="grid2">
          {fields.map(f => <F key={f} label={f[0].toUpperCase() + f.slice(1)} value={form[f]} onChange={e => setForm({...form, [f]: e.target.value})} />)}
          <label className="f">{statusField[0].toUpperCase() + statusField.slice(1)}
            <select value={form[statusField]} onChange={e => setForm({...form, [statusField]: e.target.value})}>
              {statuses.map(s => <option key={s}>{s}</option>)}
            </select></label>
        </div>
        <div><button className="btn" onClick={() => {
          if (!form.name.trim()) return;
          onChange([{id: uid(), ...form}, ...items]); setForm(blank);
        }}>Add {title.slice(0, -1).toLowerCase()}</button></div>
      </div>
      <div className="card flush">
        <div className="card-head"><h2>{title} ({items.length})</h2></div>
        {items.length === 0 ? <div className="empty">Abhi koi record nahi hai.</div> : (
          <div className="table-wrap"><table>
            <thead><tr><th>Name</th><th>Details</th><th>{statusField[0].toUpperCase() + statusField.slice(1)}</th><th className="right">Action</th></tr></thead>
            <tbody>{items.map(p => (
              <tr key={p.id}>
                <td><b>{p.name}</b></td>
                <td className="muted">{fields.slice(1).map(f => p[f]).filter(Boolean).join(' · ') || '—'}</td>
                <td><span className="muted">{p[statusField]}</span></td>
                <td className="right"><div className="row" style={{justifyContent: 'flex-end'}}>
                  {extra && extra(p)}
                  <select style={{width: 'auto'}} value={p[statusField]} onChange={e => onChange(items.map(x => x.id === p.id ? {...x, [statusField]: e.target.value} : x))}>
                    {statuses.map(s2 => <option key={s2}>{s2}</option>)}
                  </select>
                  <button className="btn ghost sm" onClick={() => onChange(items.filter(x => x.id !== p.id))}>Delete</button>
                </div></td>
              </tr>))}</tbody>
          </table></div>)}
      </div>
    </div>
  );
}

createRoot(document.getElementById('root')).render(<App />);