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
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// Customer naam document par khud likha ja sakta hai. Saved client chuna ho
// to uski detail aati hai, lekin likha hua naam hamesha upar rahega.
// Purane document me ye field nahi hain, wahan saved client hi chalega.
function customerOf(state, doc) {
  const c = state.clients.find(x => x.id === doc.clientId) || {};
  return {
    name: (doc.customerName || '').trim() || c.name || '',
    phone: (doc.customerPhone || '').trim() || c.phone || '',
    address: (doc.customerAddress || '').trim() || c.site || c.address || '',
    gstin: (doc.customerGstin || '').trim() || c.gstin || '',
  };
}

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
// Box hamesha poore content jitna bada rahega, kuch kata nahi dikhega.
function AutoTextarea({value, onChange}) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    el.style.height = 'auto';
    el.style.height = el.scrollHeight + 2 + 'px';
  }, [value]);
  return <textarea ref={ref} className="auto-text" value={value} onChange={onChange} />;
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
  const client = customerOf(state, doc);
  const t = totals(doc);
  const title = doc.type === 'invoice' ? (doc.gst ? 'Tax Invoice' : 'Bill of Supply') : 'Quotation';
  const colour = /^#[0-9a-fA-F]{3,8}$/.test(biz.colour || '') ? biz.colour : '#b54708';
  const fmtDate = v => { const d = new Date((v || today()) + 'T00:00:00'); return isNaN(d) ? esc(v) : d.toLocaleDateString('en-IN', {day: '2-digit', month: 'short', year: 'numeric'}); };
  const blank = '<span class="blank"></span>';
  const val = v => (v || '').toString().trim() ? esc(v) : blank;
  const rows = doc.items.map((i, x) => `<tr>
    <td class="c">${x + 1}</td>
    <td><b>${esc(i.name)}</b>${i.spec ? `<div class="spec">${esc(i.spec)}</div>` : ''}</td>
    <td class="c">${esc(i.qty)}</td><td class="c">${esc(i.unit)}</td>
    <td class="r">${inr(i.rate)}</td><td class="r"><b>${inr((+i.qty || 0) * (+i.rate || 0))}</b></td></tr>`).join('');
  const totalRows = `
    <tr><td>Subtotal</td><td class="r">${inr(t.sub)}</td></tr>
    ${t.disc ? `<tr><td>Discount ${esc(doc.discount)}%</td><td class="r">- ${inr(t.disc)}</td></tr>` : ''}
    ${doc.gst ? `<tr><td>GST ${esc(doc.gstRate)}%</td><td class="r">${inr(t.tax)}</td></tr>` : `<tr><td>GST</td><td class="r">Not applied</td></tr>`}
    <tr class="grand"><td>Grand total</td><td class="r">${inr(t.grand)}</td></tr>
    ${doc.type === 'invoice' ? `<tr><td>Paid</td><td class="r">${inr(doc.paid)}</td></tr>
    <tr class="balance"><td>Balance due</td><td class="r">${inr(t.balance)}</td></tr>` : ''}`;
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)} ${esc(doc.number)}</title>
<style>
@page{size:A4;margin:12mm}
*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{font-family:Inter,"Segoe UI",system-ui,sans-serif;color:#101828;margin:0;background:#f4f5f8}
.sheet{max-width:820px;margin:0 auto;background:#fff;border:1px solid #d4d7dc}
.band{height:10px;background:${colour}}
.pad{padding:28px 32px 32px}
.head{display:flex;justify-content:space-between;gap:24px;align-items:flex-start;padding-bottom:18px;border-bottom:2px solid ${colour}}
.biz{display:flex;gap:14px;align-items:flex-start}
.logo{width:68px;height:68px;object-fit:contain;border:1px solid #eaecf0;border-radius:8px;padding:4px}
h1{margin:0;font-size:24px;line-height:1.15}
.tag{color:${colour};font-weight:700;font-size:13px;margin-top:3px}
.muted{color:#667085;font-size:12.5px;line-height:1.55}
.docbox{text-align:right;flex:none}
.doctitle{display:inline-block;background:${colour};color:#fff;font-size:19px;font-weight:800;letter-spacing:.02em;padding:8px 16px;border-radius:0;text-transform:uppercase}
.docmeta{margin-top:10px;font-size:13px;line-height:1.7}
.docmeta b{color:#101828}
.parties{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin:18px 0}
.party{border:1px solid #d4d7dc;border-radius:8px;padding:14px 16px;background:#fcfcfd}
.party h3{margin:0 0 8px;font-size:11px;letter-spacing:.1em;text-transform:uppercase;color:${colour}}
.party .name{font-size:16px;font-weight:800;margin-bottom:4px}
table.items{width:100%;border-collapse:collapse;border:1px solid #d4d7dc;font-size:13.5px}
table.items th{background:${colour};color:#fff;padding:10px;text-align:left;font-size:12px;letter-spacing:.05em;text-transform:uppercase;border:1px solid ${colour}}
table.items td{padding:10px;border:1px solid #e3e5e8;vertical-align:top}
table.items tbody tr:nth-child(even){background:#f9fafb}
.spec{color:#667085;font-size:12px;margin-top:3px;line-height:1.45}
.c{text-align:center}.r{text-align:right;white-space:nowrap}
.lower{display:grid;grid-template-columns:1fr 262px;gap:20px;margin-top:18px;align-items:start}
.paybox{border:1px solid #d4d7dc;border-radius:8px;padding:14px 16px;margin-bottom:14px}
.paybox h3{margin:0 0 8px;font-size:11px;letter-spacing:.1em;text-transform:uppercase;color:${colour}}
img.qr{width:126px;height:126px;object-fit:contain;display:block}
.paygrid{display:grid;grid-template-columns:158px 1fr;gap:12px}
.paygrid .paybox{margin-bottom:0}
.qr-empty{width:126px;height:126px;border:2px dashed #98a2b3;border-radius:8px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;color:#667085;font-size:12px;text-align:center;padding:10px}
.qr-empty b{font-size:14px;color:#101828}
.bankrow{display:flex;gap:8px;font-size:12.5px;line-height:1.9;color:#101828}
.bankrow span:first-child{color:#667085;min-width:96px}
.blank{display:inline-block;min-width:90px;border-bottom:1px dotted #98a2b3;height:1em;vertical-align:bottom}
.mob{font-weight:700;color:#101828}.paybox .muted{word-break:break-all}
table.totals{width:100%;border-collapse:collapse;border:1px solid #d4d7dc;font-size:13.5px}
table.totals td{padding:9px 12px;border-bottom:1px solid #eaecf0}
table.totals tr.grand td{background:${colour};color:#fff;font-size:16px;font-weight:800;border-bottom:0}
table.totals tr.balance td{font-weight:800;background:#fff7ed}
.words{margin-top:8px;font-size:12.5px;color:#475467}
.notes{margin-top:18px;border-top:1px solid #eaecf0;padding-top:14px;display:grid;grid-template-columns:1fr 1fr;gap:20px}
.notes h3{margin:0 0 6px;font-size:11px;letter-spacing:.1em;text-transform:uppercase;color:${colour}}
.signs{display:flex;justify-content:space-between;gap:24px;margin-top:34px;align-items:flex-end}
.signline{border-top:1px solid #98a2b3;padding-top:6px;font-size:12.5px;color:#475467;min-width:180px}
.for{text-align:right}
img.sign{height:54px;max-width:170px;object-fit:contain}
.foot{margin-top:24px;padding-top:10px;border-top:1px solid #eaecf0;text-align:center;color:#98a2b3;font-size:11.5px}
@media(max-width:640px){.pad{padding:18px}.head,.parties,.lower,.notes,.paygrid{grid-template-columns:1fr;display:grid}.docbox{text-align:left}.signs{flex-direction:column;align-items:flex-start}.for{text-align:left}}
@media print{body{background:#fff}.sheet{border:0;max-width:none}.pad{padding:18px 0 0}}
</style></head><body><div class="sheet"><div class="band"></div><div class="pad">
<div class="head">
  <div class="biz">${biz.logo ? `<img class="logo" src="${esc(biz.logo)}">` : ''}<div>
    <h1>${esc(biz.name)}</h1>${biz.tagline ? `<div class="tag">${esc(biz.tagline)}</div>` : ''}
    <div class="muted">${esc(biz.address)}${biz.address ? '<br>' : ''}<span class="mob">Mobile: ${val(biz.phone)}</span>${biz.email ? '<br>' + esc(biz.email) : ''}${biz.gstin ? '<br>GSTIN ' + esc(biz.gstin) : ''}</div>
  </div></div>
  <div class="docbox"><span class="doctitle">${esc(title)}</span>
    <div class="docmeta">Number <b>${esc(doc.number)}</b><br>Date <b>${fmtDate(doc.date)}</b>${doc.validity ? '<br>Valid till <b>' + fmtDate(doc.validity) + '</b>' : ''}</div>
  </div>
</div>
<div class="parties">
  <div class="party"><h3>${doc.type === 'invoice' ? 'Billed to' : 'Quotation for'}</h3>
    <div class="name">${esc(client.name) || 'Customer'}</div>
    <div class="muted"><span class="mob">Mobile: ${val(client.phone)}</span>${client.address ? '<br>' + esc(client.address) : ''}${client.gstin ? '<br>GSTIN ' + esc(client.gstin) : ''}</div></div>
  <div class="party"><h3>From</h3>
    <div class="name">${esc(biz.name)}</div>
    <div class="muted">${esc(biz.address)}${biz.address ? '<br>' : ''}<span class="mob">Mobile: ${val(biz.phone)}</span>${biz.email ? '<br>' + esc(biz.email) : ''}${biz.gstin ? '<br>GSTIN ' + esc(biz.gstin) : ''}</div></div>
</div>
<table class="items"><thead><tr><th class="c">S.No</th><th>Item</th><th class="c">Qty</th><th class="c">Unit</th><th class="r">Rate</th><th class="r">Amount</th></tr></thead>
<tbody>${rows}</tbody></table>
<div class="lower">
  <div class="paygrid">
    <div class="paybox"><h3>Scan to pay</h3>
      ${pay.qr ? `<img class="qr" src="${esc(pay.qr)}" alt="Payment QR code">` : '<div class="qr-empty"><b>QR code</b><span>Add QR in Settings</span></div>'}
      <div class="muted" style="margin-top:8px">UPI: ${val(pay.upi)}</div></div>
    <div class="paybox"><h3>Bank details</h3>
      <div class="bankrow"><span>Bank name</span><b>${val(pay.bank)}</b></div>
      <div class="bankrow"><span>Account holder</span><b>${val(pay.holder)}</b></div>
      <div class="bankrow"><span>Account number</span><b>${val(pay.account)}</b></div>
      <div class="bankrow"><span>IFSC</span><b>${val(pay.ifsc)}</b></div>
    </div>
  </div>
  <div><table class="totals">${totalRows}</table>
  <div class="words"><b>Amount in words:</b> ${esc(words(t.grand))}</div></div>
</div>
${doc.stages || doc.terms ? `<div class="notes">
  ${doc.stages ? `<div><h3>Payment stages</h3><div class="muted">${esc(doc.stages).replace(/\n/g, '<br>')}</div></div>` : '<div></div>'}
  ${doc.terms ? `<div><h3>Terms</h3><div class="muted">${esc(doc.terms).replace(/\n/g, '<br>')}</div></div>` : ''}
</div>` : ''}
<div class="signs">
  <div class="signline">Customer signature</div>
  <div class="for"><div class="muted">For ${esc(biz.name)}</div>
  ${biz.sign ? `<img class="sign" src="${esc(biz.sign)}">` : '<div style="height:54px"></div>'}
  ${biz.seal ? `<img class="sign" src="${esc(biz.seal)}">` : ''}
  <div class="signline">Authorised signatory</div></div>
</div>
<div class="foot">Thank you for your business.</div>
</div></div>
<script>window.onload=()=>setTimeout(()=>window.print(),300)<\/script></body></html>`;
  const w = window.open('', '_blank');
  if (!w) return;
  w.document.write(html); w.document.close();
}

function App() {
  const [state, setState] = useState(seed);
  const [tab, setTab] = useState('home');
  const [loaded, setLoaded] = useState(false);
  const [draft, setDraft] = useState(null);
  const [draftIsNew, setDraftIsNew] = useState(false);
  const [auth, setAuth] = useState('checking');
  const [user, setUser] = useState(null);
  const [login, setLogin] = useState({username: '', password: ''});
  const [loginError, setLoginError] = useState('');
  const [signingIn, setSigningIn] = useState(false);
  const [setupRequired, setSetupRequired] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [showExisting, setShowExisting] = useState(false);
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
    setAuth('out'); setUser(null); setLoaded(false); setState(seed); setTab('home'); setDraft(null);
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
    // Naya form bilkul khali khulta hai. Purana document duplicate nahi hota
    // aur list me tabhi judta hai jab Save dabaye.
    setDraft({id: uid(), type, number: (type === 'invoice' ? 'INV' : 'QT') + '-' + new Date().getFullYear() + '-' + String(n).padStart(3, '0'),
      date: today(), validity: '', clientId: '', customerName: '', customerPhone: '', customerAddress: '', customerGstin: '', gst: true, gstRate: 18, discount: 0, paid: 0,
      stages: '10% booking\n50% material order\n30% delivery\n10% handover', terms: 'Final billing on actual site measurement.\nScope outside this document needs written approval first.',
      items: [{name: '', spec: '', qty: 1, unit: 'pcs', rate: 0}]});
    setDraftIsNew(true); setShowExisting(false); setTab(type);
  };
  // Form hamesha alag page par khulta hai, list ke neeche kabhi nahi.
  // Edit bhi draft copy par hota hai: Save par list me save, Cancel par
  // bina badlaav list par wapas.
  const openDoc = d => { setDraft(JSON.parse(JSON.stringify(d))); setDraftIsNew(false); setShowExisting(false); setTab(d.type); };
  const saveDraft = () => {
    if (!draft) return;
    set('docs', ds => draftIsNew ? [draft, ...ds] : ds.map(d => d.id === draft.id ? draft : d));
    setDraft(null); setDraftIsNew(false);
  };
  const closeDraft = () => { setDraft(null); setDraftIsNew(false); setShowExisting(false); };
  const doc = draft;
  const updDoc = patch => setDraft(d => ({...d, ...patch}));
  useEffect(() => { if (draft) window.scrollTo(0, 0); }, [draft?.id]);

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
              <button className="btn login-btn" type="button" onClick={() => window.location.reload()}>Retry</button>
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
              <button className="btn login-btn" type="submit" disabled={signingIn}>{signingIn ? 'Please wait' : (setupRequired ? 'Create admin' : 'Sign in')}</button>
            </>
          )}
        </form>
      </div>
    );
  }

  return (
    <div className="shell">
      <header className="topbar">
        <button className="brand brand-btn" type="button" aria-label="Home dashboard kholo" onClick={() => { setTab('home'); setDraft(null); setMenuOpen(false); }}>
          <div className="logo" style={{background: state.biz.colour}}>{state.biz.logo ? <img src={state.biz.logo} alt="" /> : (state.biz.name || 'S')[0]}</div>
          <div><h1>{state.biz.name}</h1><p>Smart Kitchen Studio</p></div>
        </button>
        <button className="btn" onClick={() => newDoc('quotation')}>New quotation</button>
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
          <button key={k} className={'menu-item' + (tab === k ? ' on' : '')} onClick={() => { setTab(k); setDraft(null); setMenuOpen(false); }}><span className="mi">{icon}</span>{label}</button>)}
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
            <div className="card-head"><h2>Recent documents</h2><span className="muted">QR, bank details, date aur mobile number har PDF me dikhega.</span></div>
            {state.docs.length === 0 ? <div className="empty">Abhi koi document nahi hai. New quotation se shuru karo.</div> : (
              <div className="table-wrap"><table className="doc-list">
                <thead><tr><th>Number</th><th>Client</th><th>Date</th><th>Type</th><th className="right">Amount</th><th className="right">Balance</th><th className="right">Action</th></tr></thead>
                <tbody>{state.docs.slice(0, 8).map(d => (
                  <tr key={d.id}>
                    <td data-label="Number"><b>{d.number}</b></td>
                    <td data-label="Client">{customerOf(state, d).name || 'No customer'}</td>
                    <td data-label="Date">{d.date}</td>
                    <td data-label="Type"><span className="muted">{d.type === 'invoice' ? (d.gst ? 'Tax Invoice' : 'Bill of Supply') : 'Quotation'}</span></td>
                    <td data-label="Amount" className="right"><b>{inr(totals(d).grand)}</b></td>
                    <td data-label="Balance" className="right">{inr(Math.max(0, totals(d).balance))}</td>
                    <td data-label="Action" className="right"><div className="row doc-actions" style={{justifyContent: 'flex-end'}}>
                      <button className="btn ghost sm" onClick={() => openDoc(d)}>Open</button>
                      <button className="btn ghost sm" onClick={() => printDoc(state, d)}>View</button>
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
        }}>Convert</button>} />}

      {tab === 'clients' && <People title="Clients" items={state.clients} fields={['name', 'phone', 'address', 'site', 'gstin']}
        statusField="stage" statuses={['Not Started', 'Design', 'Production', 'Delivery', 'Installation', 'Completed']}
        onChange={v => set('clients', v)}
        extra={client => {
          const inv = state.docs.filter(d => d.clientId === client.id && d.type === 'invoice');
          const paid = inv.reduce((s, d) => s + (+d.paid || 0), 0);
          const bal = inv.reduce((s, d) => s + Math.max(0, totals(d).balance), 0);
          return <span className="muted">Received {inr(paid)} · Balance {inr(bal)}</span>;
        }} />}

      {(tab === 'quotation' || tab === 'invoice') && !doc && (
        <div className="col">
          <div className="page-head">
            <div><h2>{tab === 'invoice' ? 'Invoice' : 'Quotation'}</h2><p>{tab === 'invoice' ? 'Tax Invoice aur Bill of Supply, paid aur balance ke saath.' : 'Client ko bhejne wali quotation, validity ke saath.'}</p></div>
            <button className="btn" onClick={() => newDoc(tab)}>New {tab}</button>
          </div>
          <div className="card flush">
            <div className="card-head"><h2>{tab === 'invoice' ? 'Invoices' : 'Quotations'} ({state.docs.filter(d => d.type === tab).length})</h2></div>
            {state.docs.filter(d => d.type === tab).length === 0 ? <div className="empty">Koi {tab} nahi hai. New {tab} se shuru karo.</div> : (
              <div className="table-wrap"><table className="doc-list">
                <thead><tr><th>Number</th><th>Client</th><th>Date</th><th>Type</th><th className="right">Amount</th><th className="right">Balance</th><th className="right">Action</th></tr></thead>
                <tbody>{state.docs.filter(d => d.type === tab).map(d => (
                  <tr key={d.id}>
                    <td data-label="Number"><b>{d.number}</b></td>
                    <td data-label="Client">{customerOf(state, d).name || 'No customer'}</td>
                    <td data-label="Date">{d.date}</td>
                    <td data-label="Type"><span className="muted">{d.type === 'invoice' ? (d.gst ? 'Tax Invoice' : 'Bill of Supply') : 'Quotation'}</span></td>
                    <td data-label="Amount" className="right"><b>{inr(totals(d).grand)}</b></td>
                    <td data-label="Balance" className="right">{inr(Math.max(0, totals(d).balance))}</td>
                    <td data-label="Action" className="right"><div className="row doc-actions" style={{justifyContent: 'flex-end'}}>
                      <button className="btn ghost sm" onClick={() => openDoc(d)}>Edit</button>
                      {d.type === 'quotation' && <button className="btn ghost sm" onClick={() => {
                        const inv = {...JSON.parse(JSON.stringify(d)), id: uid(), type: 'invoice', number: 'INV-' + new Date().getFullYear() + '-' + String(state.docs.filter(x => x.type === 'invoice').length + 1).padStart(3, '0'), date: today()};
                        setDraft(inv); setDraftIsNew(true); setShowExisting(false); setTab('invoice');
                      }}>Make invoice</button>}
                      <button className="btn sm" onClick={() => printDoc(state, d)}>View</button>
                    </div></td>
                  </tr>))}</tbody>
              </table></div>)}
          </div>
        </div>
      )}

      {(tab === 'quotation' || tab === 'invoice') && doc && (
        <div className="col">
          <div className="page-head">
            <div><h2>{draftIsNew ? 'New ' + doc.type : 'Edit ' + doc.type}</h2><p>{doc.number} · QR aur bank details PDF me dikhegi.</p></div>
            <button className="btn ghost" type="button" onClick={closeDraft}>Back</button>
          </div>
            <div className="card col">
              <div className="grid2">
                <div className="cust-wrap">
                  <label className="f">Customer name
                    <span className="cust-row">
                      <input placeholder="Customer ka naam likho" value={doc.customerName ?? customerOf(state, doc).name}
                        onChange={e => updDoc({customerName: e.target.value, clientId: ''})} />
                      <button className="btn ghost" type="button" onClick={() => setShowExisting(v => !v)}>Existing</button>
                    </span>
                  </label>
                  {showExisting ? (
                    <div className="cust-list">
                      {state.clients.length === 0 ? <div className="cust-empty">Saved customer nahi hai. Naam khud likho, phir Save client dabao.</div> :
                        state.clients.map(c => (
                          <div key={c.id} className="cust-item" onClick={() => {
                            updDoc({clientId: c.id, customerName: c.name || '', customerPhone: c.phone || '', customerAddress: c.site || c.address || '', customerGstin: c.gstin || ''});
                            setShowExisting(false);
                          }}>
                            <b>{c.name}</b>
                            <span>{[c.phone, c.site || c.address, c.gstin ? 'GSTIN ' + c.gstin : ''].filter(Boolean).join(' · ')}</span>
                          </div>))}
                    </div>) : null}
                </div>
                <F label="Customer phone" placeholder="Phone number" value={doc.customerPhone ?? customerOf(state, doc).phone}
                  onChange={e => updDoc({customerPhone: e.target.value})} />
                <F label="Customer address" placeholder="Site ya address" value={doc.customerAddress ?? customerOf(state, doc).address}
                  onChange={e => updDoc({customerAddress: e.target.value})} />
                <F label="Customer GSTIN" placeholder="GSTIN, agar hai" value={doc.customerGstin ?? customerOf(state, doc).gstin}
                  onChange={e => updDoc({customerGstin: e.target.value})} />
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
              <div className="row">
                <button className="btn ghost" type="button" disabled={!customerOf(state, doc).name}
                  onClick={() => {
                    const cu = customerOf(state, doc);
                    const found = state.clients.find(c => c.name.trim().toLowerCase() === cu.name.trim().toLowerCase());
                    if (found) { updDoc({clientId: found.id}); return; }
                    const c = {id: uid(), name: cu.name, phone: cu.phone, address: cu.address, site: cu.address, gstin: cu.gstin, stage: 'Not Started'};
                    set('clients', cs => [c, ...cs]); updDoc({clientId: c.id});
                  }}>Save client</button>
                <span className="muted">Naya naam khud likho ya Existing dabakar saved customer chuno, saari detail apne aap bhar jayegi.</span>
              </div>
              <div className="table-wrap">
                <table className="doc-items">
                  <thead><tr><th>S.No</th><th>Item</th><th>Specification</th><th>Qty</th><th>Unit</th><th>Rate</th><th className="right">Amount</th><th></th></tr></thead>
                  <tbody>
                    {doc.items.map((i, x) => (
                      <tr key={x}>
                        <td className="sno">{x + 1}</td>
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
              </div>
              <div className="grid2">
                <label className="f">Payment stages<AutoTextarea value={doc.stages} onChange={e => updDoc({stages: e.target.value})} /></label>
                <label className="f">Terms<AutoTextarea value={doc.terms} onChange={e => updDoc({terms: e.target.value})} /></label>
              </div>
              <div className="row" style={{justifyContent: 'space-between'}}>
                <div className="totals-box">
                  <table className="totals-table"><tbody>
                    <tr><td>Subtotal</td><td className="right">{inr(totals(doc).sub)}</td></tr>
                    <tr><td>Discount</td><td className="right">- {inr(totals(doc).disc)}</td></tr>
                    <tr><td>GST</td><td className="right">{doc.gst ? inr(totals(doc).tax) : 'Not applied'}</td></tr>
                    <tr className="grand"><td>Grand total</td><td className="right">{inr(totals(doc).grand)}</td></tr>
                    <tr><td>Balance due</td><td className="right">{inr(Math.max(0, totals(doc).balance))}</td></tr>
                  </tbody></table>
                  <div className="muted" style={{marginTop: 8}}>{words(totals(doc).grand)}</div>
                </div>
                <div className="row">
                  <button className="btn" onClick={saveDraft}>Save</button>
                  <button className="btn ghost" onClick={closeDraft}>Cancel</button>
                  <button className="btn brand" onClick={() => printDoc(state, doc)}>Share PDF</button>
                  {!draftIsNew ? <button className="btn ghost" onClick={() => {set('docs', ds => ds.filter(d => d.id !== doc.id)); closeDraft();}}>Delete</button> : null}
                </div>
              </div>
            </div>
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
              <F key={k} label={k === 'phone' ? 'Mobile number' : k[0].toUpperCase() + k.slice(1)} value={state.biz[k]} onChange={e => setBiz({...state.biz, [k]: e.target.value})} />)}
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
            <p className="muted">QR aur bank details har quotation aur invoice PDF me dikhegi. Khali chhoda to PDF me khali jagah dikhegi.</p>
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
                <td data-label="Action" className="right"><div className="row doc-actions" style={{justifyContent: 'flex-end'}}>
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