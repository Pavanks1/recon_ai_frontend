import { useEffect, useRef, useState } from 'react'
import './App.css'

const API_BASE = import.meta.env.VITE_API_URL || ''

const DEMO_TRANSACTIONS = [
  { transaction_id: 'demo-1', invoice_name: 'INV-2025-1842.pdf', po_name: 'PO-2025-5501.pdf', status: 'mismatch', confidence: 0.82, mismatch_percentage: 25, created_at: '2026-11-30T07:20:00' },
  { transaction_id: 'demo-2', invoice_name: 'INV-2025-1839.pdf', po_name: 'PO-2025-5498.pdf', status: 'match', confidence: 0.96, mismatch_percentage: 2, created_at: '2026-11-29T14:42:00' },
  { transaction_id: 'demo-3', invoice_name: 'INV-2025-1832.pdf', po_name: 'PO-2025-5488.pdf', status: 'match', confidence: 0.94, mismatch_percentage: 4, created_at: '2026-11-29T11:15:00' },
  { transaction_id: 'demo-4', invoice_name: 'INV-2025-1817.pdf', po_name: 'PO-2025-5472.pdf', status: 'review', confidence: 0.61, mismatch_percentage: 18, created_at: '2026-11-28T16:08:00' },
]

function Icon({ name, size = 18 }) {
  const paths = {
    home: <><path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v10h13V10"/><path d="M9.5 20v-6h5v6"/></>,
    compare: <><path d="M7 7h12l-3-3M17 17H5l3 3"/><path d="m19 7-3 3M5 17l3-3"/></>,
    chart: <><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></>,
    rules: <><path d="M7 3h10l2 2v16H5V5l2-2Z"/><path d="M8 8h8M8 12h8M8 16h5"/></>,
    config: <><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.88l.06.06-1.42 1.42-.06-.06A1.7 1.7 0 0 0 16.44 18a1.7 1.7 0 0 0-1.04 1.55V20h-2v-.45A1.7 1.7 0 0 0 12.36 18a1.7 1.7 0 0 0-1.88.34l-.06.06-1.42-1.42.06-.06A1.7 1.7 0 0 0 9.4 15a1.7 1.7 0 0 0-1.55-1.04H7.4v-2h.45A1.7 1.7 0 0 0 9.4 10.92a1.7 1.7 0 0 0-.34-1.88l-.06-.06 1.42-1.42.06.06A1.7 1.7 0 0 0 12.36 8a1.7 1.7 0 0 0 1.04-1.55V6h2v.45A1.7 1.7 0 0 0 16.44 8a1.7 1.7 0 0 0 1.88-.34l.06-.06 1.42 1.42-.06.06A1.7 1.7 0 0 0 19.4 10.96 1.7 1.7 0 0 0 20.95 12h.45v2h-.45A1.7 1.7 0 0 0 19.4 15Z"/></>,
    user: <><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></>,
    upload: <><path d="M12 16V4M7.5 8.5 12 4l4.5 4.5"/><path d="M5 15v4h14v-4"/></>,
    file: <><path d="M14 2H6a2 2 0 0 0-2 2v16h16V8Z"/><path d="M14 2v6h6M8 13h8M8 17h6"/></>,
    clock: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
    search: <><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></>,
  }
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>
}

function StatusBadge({ status }) {
  return <span className={`status status-${status || 'review'}`}>{status || 'review'}</span>
}

function App() {
  const [activePage, setActivePage] = useState('Compare')
  const [transactions, setTransactions] = useState(DEMO_TRANSACTIONS)
  const [rulesets, setRulesets] = useState([])
  const [selectedRuleset, setSelectedRuleset] = useState('')
  const [invoice, setInvoice] = useState(null)
  const [po, setPo] = useState(null)
  const [compareResult, setCompareResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [config, setConfig] = useState({ active_ocr: 'built_in', active_llm: 'rules', active_model: '', mismatch_threshold: 0.6 })
  const [dashboard, setDashboard] = useState(null)
  const invoiceRef = useRef(null)
  const poRef = useRef(null)

  useEffect(() => {
    Promise.allSettled([
      fetch(`${API_BASE}/api/v1/transactions?limit=50`).then(r => r.ok ? r.json() : Promise.reject()),
      fetch(`${API_BASE}/api/v1/rulesets`).then(r => r.ok ? r.json() : Promise.reject()),
      fetch(`${API_BASE}/api/v1/config`).then(r => r.ok ? r.json() : Promise.reject()),
      fetch(`${API_BASE}/api/v1/dashboard/summary?days=30`).then(r => r.ok ? r.json() : Promise.reject()),
    ]).then(([tx, rules, cfg, dash]) => {
      if (tx.status === 'fulfilled' && tx.value.length) setTransactions(tx.value)
      if (rules.status === 'fulfilled') setRulesets(rules.value)
      if (cfg.status === 'fulfilled') setConfig(cfg.value)
      if (dash.status === 'fulfilled') setDashboard(dash.value)
    })
  }, [])

  async function handleCompare() {
    if (!invoice || !po) {
      setError('Please upload both an invoice and a purchase order.')
      return
    }
    setError('')
    setLoading(true)
    const form = new FormData()
    form.append('upload_invoice', invoice)
    form.append('upload_po', po)
    if (selectedRuleset) form.append('ruleset_id', selectedRuleset)
    try {
      const response = await fetch(`${API_BASE}/api/v1/compare`, { method: 'POST', body: form })
      const data = await response.json()
      if (!response.ok) throw new Error(data.detail || 'Comparison failed.')
      setCompareResult(data)
      setTransactions(prev => [{
        transaction_id: data.transaction_id,
        invoice_name: data.invoice_name,
        po_name: data.po_name,
        status: data.status,
        confidence: data.confidence,
        mismatch_percentage: data.mismatch_percentage,
        created_at: data.created_at,
      }, ...prev])
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  async function openTransaction(item) {
    if (item.transaction_id?.startsWith('demo-')) {
      setCompareResult({
        ...item,
        match_percentage: item.status === 'match' ? 96 : item.status === 'review' ? 82 : 75,
        field_comparisons: [
          { field: 'Supplier', invoice_value: 'Acme Corporation', po_value: 'Acme Corporation', status: 'match' },
          { field: 'PO number', invoice_value: 'PO-2025-5501', po_value: 'PO-2025-5501', status: 'match' },
          { field: 'Currency', invoice_value: 'USD', po_value: 'USD', status: 'match' },
          { field: 'Subtotal', invoice_value: '$12,480.00', po_value: '$12,480.00', status: 'match' },
          { field: 'Tax', invoice_value: '$998.40', po_value: '$998.40', status: 'match' },
          { field: 'Total', invoice_value: '$13,478.40', po_value: '$13,478.40', status: 'mismatch' },
        ],
        mismatches: [{ field: 'Total', invoice_value: '$13,478.40', po_value: '$13,478.40', reason: 'Invoice total differs from the purchase order.' }],
      })
      setActivePage('Compare')
      return
    }
    try {
      const response = await fetch(`${API_BASE}/api/v1/transactions/${item.transaction_id}`)
      if (!response.ok) throw new Error('Could not load transaction.')
      const data = await response.json()
      setCompareResult(data.result ? { ...data.result, ...data } : data)
      setActivePage('Compare')
    } catch (err) {
      setError(err.message)
    }
  }

  async function saveConfig(event) {
    event.preventDefault()
    setError('')
    try {
      const response = await fetch(`${API_BASE}/api/v1/config`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(config),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.detail || 'Could not save configuration.')
      setConfig(data)
    } catch (err) {
      setError(err.message)
    }
  }

  const filteredTransactions = transactions.filter(item =>
    `${item.invoice_name} ${item.po_name} ${item.status}`.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">R</div>
          <div>
            <strong>ReconAI</strong>
            <span>Reconciliation</span>
          </div>
        </div>
        <div className="history-heading">
          <span>Transaction history</span>
          <button type="button" aria-label="Search transactions" onClick={() => document.querySelector('.history-search input')?.focus()}>
            <Icon name="search" size={16} />
          </button>
        </div>
        <div className="history-search">
          <Icon name="search" size={15} />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search transactions" />
        </div>
        <div className="history-list">
          {filteredTransactions.map(item => (
            <button type="button" className="history-item" key={item.transaction_id} onClick={() => openTransaction(item)}>
              <div className="history-top">
                <StatusBadge status={item.status} />
                <span className="history-time">{item.created_at ? new Date(item.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}</span>
              </div>
              <strong>{item.invoice_name || 'Invoice'}</strong>
              <span>{item.po_name || 'Purchase order'}</span>
            </button>
          ))}
        </div>
        <div className="sidebar-footer">
          <div className="avatar">PK</div>
          <div><strong>Pavan Kumar</strong><span>Administrator</span></div>
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <nav>
            {['Home', 'Compare', 'Dashboard', 'Rule set', 'Config'].map(page => (
              <button type="button" key={page} className={activePage === page ? 'active' : ''} onClick={() => setActivePage(page)}>
                <Icon name={{ Home: 'home', Compare: 'compare', Dashboard: 'chart', 'Rule set': 'rules', Config: 'config' }[page]} size={17} />
                {page}
              </button>
            ))}
          </nav>
          <button type="button" className="login-button" onClick={() => setActivePage('Login')}>
            <Icon name="user" size={17} />
            Login
          </button>
        </header>

        {activePage === 'Compare' && (
          <ComparePage
            invoice={invoice} po={po} invoiceRef={invoiceRef} poRef={poRef}
            setInvoice={setInvoice} setPo={setPo} rulesets={rulesets}
            selectedRuleset={selectedRuleset} setSelectedRuleset={setSelectedRuleset}
            handleCompare={handleCompare} loading={loading} error={error}
            compareResult={compareResult}
          />
        )}
        {activePage === 'Dashboard' && <DashboardPage dashboard={dashboard} transactions={transactions} />}
        {activePage === 'Rule set' && <RulesPage rulesets={rulesets} setRulesets={setRulesets} API_BASE={API_BASE} />}
        {activePage === 'Config' && <ConfigPage config={config} setConfig={setConfig} saveConfig={saveConfig} error={error} />}
        {activePage === 'Home' && <HomePage setActivePage={setActivePage} transactions={transactions} />}
        {activePage === 'Login' && <LoginPage setActivePage={setActivePage} />}
      </main>
    </div>
  )
}

function UploadCard({ type, file, inputRef, setFile }) {
  return (
    <div className={`upload-card ${file ? 'has-file' : ''}`}>
      <div className="upload-card-header">
        <div className="document-icon"><Icon name="file" size={20} /></div>
        <div><strong>{type}</strong><span>PDF, DOCX, TXT or Image</span></div>
        {file && <button type="button" className="remove-file" onClick={() => setFile(null)}>Remove</button>}
      </div>
      <button type="button" className="dropzone" onClick={() => inputRef.current?.click()}>
        <input ref={inputRef} type="file" accept=".pdf,.doc,.docx,.txt,.png,.jpg,.jpeg" onChange={e => setFile(e.target.files?.[0] || null)} />
        {file ? (
          <><div className="file-check">✓</div><strong>{file.name}</strong><span>{(file.size / 1024).toFixed(1)} KB</span></>
        ) : (
          <><div className="upload-icon"><Icon name="upload" size={24} /></div><strong>Drop your {type.toLowerCase()} here</strong><span>or <b>browse files</b></span></>
        )}
      </button>
    </div>
  )
}

function ComparePage({ invoice, po, invoiceRef, poRef, setInvoice, setPo, rulesets, selectedRuleset, setSelectedRuleset, handleCompare, loading, error, compareResult }) {
  return (
    <div className="page compare-page">
      <div className="page-heading">
        <div><span className="eyebrow">DOCUMENT RECONCILIATION</span><h1>Compare documents</h1></div>
        <button type="button" className="secondary-button" onClick={() => { setInvoice(null); setPo(null) }}>Clear all</button>
      </div>
      <div className="comparison-layout">
        <section className="upload-section">
          <div className="upload-grid">
            <UploadCard type="Invoice" file={invoice} inputRef={invoiceRef} setFile={setInvoice} />
            <UploadCard type="Purchase order" file={po} inputRef={poRef} setFile={setPo} />
          </div>
          <div className="compare-controls">
            <label>
              <span>Rule set</span>
              <select value={selectedRuleset} onChange={e => setSelectedRuleset(e.target.value)}>
                <option value="">Default reconciliation</option>
                {rulesets.map(rule => <option value={rule.ruleset_id} key={rule.ruleset_id}>{rule.ruleset_name}</option>)}
              </select>
            </label>
            <button type="button" className="primary-button" onClick={handleCompare} disabled={loading}>
              {loading ? <><span className="spinner" /> Comparing...</> : <><Icon name="compare" /> Compare documents</>}
            </button>
          </div>
          {error && <div className="alert error-alert">{error}</div>}
        </section>
        {compareResult && <ResultPanel result={compareResult} />}
      </div>
    </div>
  )
}

function ResultPanel({ result }) {
  const fields = result.field_comparisons || result.fieldComparisons || []
  const mismatchCount = result.mismatches?.length || 0
  const matchPercentage = result.match_percentage ?? (100 - (result.mismatch_percentage || 0))
  return (
    <section className="result-panel">
      <div className="result-header">
        <div>
          <span className="eyebrow">COMPARISON RESULT</span>
          <h2>{result.invoice_name ? 'Latest comparison' : 'Reconciliation summary'}</h2>
        </div>
        <StatusBadge status={result.status} />
      </div>
      <div className="result-metrics">
        <div><span>Match rate</span><strong>{Math.round(matchPercentage)}%</strong></div>
        <div><span>Confidence</span><strong>{Math.round((result.confidence || 0) * 100)}%</strong></div>
        <div><span>Mismatches</span><strong>{mismatchCount}</strong></div>
      </div>
      {fields.length > 0 && (
        <div className="field-table">
          <div className="field-table-head"><span>Field</span><span>Invoice</span><span>Purchase order</span><span>Status</span></div>
          {fields.map((field, index) => (
            <div className="field-row" key={`${field.field}-${index}`}>
              <strong>{field.field}</strong>
              <span>{field.invoice_value ?? '—'}</span>
              <span>{field.po_value ?? '—'}</span>
              <span className={`field-status ${field.status}`}>{field.status === 'match' ? '✓ Match' : 'Mismatch'}</span>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}

function DashboardPage({ dashboard, transactions }) {
  const matchCount = dashboard?.match ?? transactions.filter(t => t.status === 'match').length
  const mismatchCount = dashboard?.mismatch ?? transactions.filter(t => t.status === 'mismatch').length
  const reviewCount = dashboard?.review ?? transactions.filter(t => t.status === 'review').length
  return (
    <div className="page">
      <div className="page-heading"><div><span className="eyebrow">ANALYTICS</span><h1>Dashboard</h1></div></div>
      <div className="metric-grid">
        <div className="metric-card"><span>Total comparisons</span><strong>{transactions.length}</strong><small>Last 30 days</small></div>
        <div className="metric-card success"><span>Matched</span><strong>{matchCount}</strong><small>Passed reconciliation</small></div>
        <div className="metric-card danger"><span>Mismatches</span><strong>{mismatchCount}</strong><small>Needs review</small></div>
        <div className="metric-card warning"><span>Under review</span><strong>{reviewCount}</strong><small>Manual check</small></div>
      </div>
      <div className="dashboard-card">
        <h2>Reconciliation activity</h2>
        <div className="bar-chart">
          {[68, 82, 55, 74, 92, 78, 88, 64, 96, 84, 71, 90].map((height, i) => <div key={i} style={{ height: `${height}%` }} />)}
        </div>
        <div className="chart-labels"><span>Nov 1</span><span>Nov 8</span><span>Nov 15</span><span>Nov 22</span><span>Nov 30</span></div>
      </div>
    </div>
  )
}

function RulesPage({ rulesets, setRulesets, API_BASE }) {
  const [name, setName] = useState('')
  const [rules, setRules] = useState('')
  const [message, setMessage] = useState('')
  async function createRuleSet(event) {
    event.preventDefault()
    if (!name.trim()) return
    try {
      const response = await fetch(`${API_BASE}/api/v1/rulesets`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ruleset_name: name, rules }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.detail || 'Could not create rule set.')
      setRulesets(prev => [data, ...prev])
      setName('')
      setRules('')
      setMessage('Rule set created successfully.')
    } catch (err) { setMessage(err.message) }
  }
  return (
    <div className="page">
      <div className="page-heading"><div><span className="eyebrow">CONFIGURATION</span><h1>Rule sets</h1></div></div>
      <div className="rules-layout">
        <form className="settings-card" onSubmit={createRuleSet}>
          <h2>Create rule set</h2>
          <label><span>Name</span><input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Standard AP review" /></label>
          <label><span>Instructions</span><textarea value={rules} onChange={e => setRules(e.target.value)} placeholder="Describe custom comparison rules..." /></label>
          {message && <div className="inline-message">{message}</div>}
          <button type="submit" className="primary-button">Create rule set</button>
        </form>
        <div className="rules-list">
          <h2>Available rule sets</h2>
          {rulesets.length ? rulesets.map(rule => (
            <div className="rule-item" key={rule.ruleset_id}><div className="rule-icon"><Icon name="rules" /></div><div><strong>{rule.ruleset_name}</strong><span>{rule.rules || 'Default reconciliation rules'}</span></div></div>
          )) : (
            <div className="empty-state"><Icon name="rules" size={28} /><strong>No custom rule sets</strong><span>Create a rule set to apply tailored checks.</span></div>
          )}
        </div>
      </div>
    </div>
  )
}

function ConfigPage({ config, setConfig, saveConfig, error }) {
  return (
    <div className="page">
      <div className="page-heading"><div><span className="eyebrow">SYSTEM SETTINGS</span><h1>Configuration</h1></div></div>
      <form className="config-layout" onSubmit={saveConfig}>
        <div className="settings-card">
          <h2>Document processing</h2>
          <label><span>OCR provider</span><select value={config.active_ocr || 'built_in'} onChange={e => setConfig({ ...config, active_ocr: e.target.value })}><option value="built_in">Built-in</option><option value="tesseract">Tesseract</option></select></label>
          <label><span>LLM provider</span><select value={config.active_llm || 'rules'} onChange={e => setConfig({ ...config, active_llm: e.target.value })}><option value="rules">Rules engine</option><option value="ollama">Ollama</option><option value="openai_compatible">OpenAI compatible</option></select></label>
          <label><span>Model</span><input value={config.active_model || ''} onChange={e => setConfig({ ...config, active_model: e.target.value })} placeholder="llama3.2" /></label>
        </div>
        <div className="settings-card">
          <h2>Reconciliation threshold</h2>
          <label><span>Mismatch threshold: {Math.round((config.mismatch_threshold ?? 0.6) * 100)}%</span><input type="range" min="0" max="1" step="0.05" value={config.mismatch_threshold ?? 0.6} onChange={e => setConfig({ ...config, mismatch_threshold: Number(e.target.value) })} /></label>
          <p className="form-help">Comparisons above this mismatch ratio will be marked for review or mismatch.</p>
          {error && <div className="alert error-alert">{error}</div>}
          <button type="submit" className="primary-button">Save configuration</button>
        </div>
      </form>
    </div>
  )
}

function HomePage({ setActivePage, transactions }) {
  return (
    <div className="page home-page">
      <div className="home-hero">
        <span className="eyebrow">WELCOME TO RECONAI</span>
        <h1>Automate invoice and PO reconciliation.</h1>
        <p>Upload documents, apply your rules, and identify mismatches with confidence.</p>
        <button type="button" className="primary-button" onClick={() => setActivePage('Compare')}>Start comparison <span>→</span></button>
      </div>
      <div className="home-stats">
        <div><span>Recent comparisons</span><strong>{transactions.length}</strong></div>
        <div><span>Matched</span><strong>{transactions.filter(t => t.status === 'match').length}</strong></div>
        <div><span>Needs attention</span><strong>{transactions.filter(t => t.status !== 'match').length}</strong></div>
      </div>
    </div>
  )
}

function LoginPage({ setActivePage }) {
  return (
    <div className="login-page">
      <form className="login-card" onSubmit={e => { e.preventDefault(); setActivePage('Compare') }}>
        <div className="brand-mark">R</div>
        <h1>Welcome back</h1>
        <p>Sign in to your ReconAI workspace.</p>
        <label><span>Email address</span><input type="email" placeholder="name@company.com" /></label>
        <label><span>Password</span><input type="password" placeholder="Enter your password" /></label>
        <button type="submit" className="primary-button">Sign in</button>
      </form>
    </div>
  )
}

export default App
