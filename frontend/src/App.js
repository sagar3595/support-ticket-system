import React, { useState, useEffect, useCallback, useRef } from 'react';
import { api } from './api';
import './App.css';

// ─── Constants ────────────────────────────────────────────────────────────────
const CATEGORIES = ['billing', 'technical', 'account', 'general'];
const PRIORITIES = ['low', 'medium', 'high', 'critical'];
const STATUSES = ['open', 'in_progress', 'resolved', 'closed'];

const PRIORITY_COLORS = {
  low: '#4ade80',
  medium: '#facc15',
  high: '#f97316',
  critical: '#ef4444',
};

const STATUS_COLORS = {
  open: '#60a5fa',
  in_progress: '#c084fc',
  resolved: '#4ade80',
  closed: '#6b7280',
};

// ─── Helpers ──────────────────────────────────────────────────────────────────
function fmt(str) {
  return str.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
}

function timeAgo(dateStr) {
  const diff = Date.now() - new Date(dateStr);
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

// ─── Badge ────────────────────────────────────────────────────────────────────
function Badge({ type, value }) {
  const colors = type === 'priority' ? PRIORITY_COLORS : STATUS_COLORS;
  const color = colors[value] || '#6b7280';
  return (
    <span className="badge" style={{ '--badge-color': color }}>
      {fmt(value)}
    </span>
  );
}

// ─── Stats Dashboard ──────────────────────────────────────────────────────────
function StatsDashboard({ refreshKey }) {
  const [stats, setStats] = useState(null);

  useEffect(() => {
    api.getStats().then(setStats).catch(console.error);
  }, [refreshKey]);

  if (!stats) return <div className="stats-skeleton">Loading stats...</div>;

  return (
    <div className="stats-dashboard">
      <h2 className="section-title">Dashboard</h2>
      <div className="stats-grid">
        <div className="stat-card stat-card--total">
          <div className="stat-number">{stats.total_tickets}</div>
          <div className="stat-label">Total Tickets</div>
        </div>
        <div className="stat-card stat-card--open">
          <div className="stat-number">{stats.open_tickets}</div>
          <div className="stat-label">Open</div>
        </div>
        <div className="stat-card stat-card--avg">
          <div className="stat-number">{stats.avg_tickets_per_day}</div>
          <div className="stat-label">Avg / Day</div>
        </div>
      </div>

      <div className="breakdown-grid">
        <div className="breakdown-card">
          <h3 className="breakdown-title">By Priority</h3>
          {PRIORITIES.map(p => (
            <div className="breakdown-row" key={p}>
              <span className="breakdown-label" style={{ color: PRIORITY_COLORS[p] }}>{fmt(p)}</span>
              <div className="breakdown-bar-wrap">
                <div
                  className="breakdown-bar"
                  style={{
                    width: stats.total_tickets
                      ? `${(stats.priority_breakdown[p] / stats.total_tickets) * 100}%`
                      : '0%',
                    background: PRIORITY_COLORS[p],
                  }}
                />
              </div>
              <span className="breakdown-count">{stats.priority_breakdown[p]}</span>
            </div>
          ))}
        </div>

        <div className="breakdown-card">
          <h3 className="breakdown-title">By Category</h3>
          {CATEGORIES.map(c => (
            <div className="breakdown-row" key={c}>
              <span className="breakdown-label">{fmt(c)}</span>
              <div className="breakdown-bar-wrap">
                <div
                  className="breakdown-bar"
                  style={{
                    width: stats.total_tickets
                      ? `${(stats.category_breakdown[c] / stats.total_tickets) * 100}%`
                      : '0%',
                    background: '#818cf8',
                  }}
                />
              </div>
              <span className="breakdown-count">{stats.category_breakdown[c]}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ─── Ticket Form ──────────────────────────────────────────────────────────────
function TicketForm({ onSubmitSuccess }) {
  const [form, setForm] = useState({
    title: '', description: '', category: '', priority: '', status: 'open',
  });
  const [classifying, setClassifying] = useState(false);
  const [suggestion, setSuggestion] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const debounceRef = useRef(null);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm(prev => ({ ...prev, [name]: value }));

    if (name === 'description' && value.trim().length > 30) {
      clearTimeout(debounceRef.current);
      debounceRef.current = setTimeout(async () => {
        setClassifying(true);
        try {
          const result = await api.classifyTicket(value);
          setSuggestion(result);
          setForm(prev => ({
            ...prev,
            category: result.suggested_category || prev.category,
            priority: result.suggested_priority || prev.priority,
          }));
        } catch (_) {}
        setClassifying(false);
      }, 800);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title || !form.description || !form.category || !form.priority) {
      setError('All fields are required.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const ticket = await api.createTicket(form);
      onSubmitSuccess(ticket);
      setForm({ title: '', description: '', category: '', priority: '', status: 'open' });
      setSuggestion(null);
    } catch (err) {
      setError('Failed to create ticket. Please try again.');
    }
    setSubmitting(false);
  };

  return (
    <div className="form-card">
      <h2 className="section-title">Submit a Ticket</h2>
      <form onSubmit={handleSubmit} className="ticket-form">
        <div className="field">
          <label>Title</label>
          <input
            name="title"
            value={form.title}
            onChange={handleChange}
            maxLength={200}
            placeholder="Brief summary of the issue"
            required
          />
          <span className="char-count">{form.title.length}/200</span>
        </div>

        <div className="field">
          <label>Description</label>
          <textarea
            name="description"
            value={form.description}
            onChange={handleChange}
            placeholder="Describe your issue in detail... AI will auto-suggest category and priority"
            rows={5}
            required
          />
          {classifying && (
            <div className="ai-indicator">
              <span className="ai-pulse" /> AI classifying...
            </div>
          )}
          {suggestion && !classifying && (
            <div className="ai-suggestion">
              ✦ AI suggested: <strong>{fmt(suggestion.suggested_category || '—')}</strong> · <strong>{fmt(suggestion.suggested_priority || '—')}</strong>
              <span className="ai-note"> (you can override below)</span>
            </div>
          )}
        </div>

        <div className="field-row">
          <div className="field">
            <label>Category</label>
            <select name="category" value={form.category} onChange={handleChange} required>
              <option value="">Select...</option>
              {CATEGORIES.map(c => <option key={c} value={c}>{fmt(c)}</option>)}
            </select>
          </div>
          <div className="field">
            <label>Priority</label>
            <select name="priority" value={form.priority} onChange={handleChange} required>
              <option value="">Select...</option>
              {PRIORITIES.map(p => <option key={p} value={p}>{fmt(p)}</option>)}
            </select>
          </div>
        </div>

        {error && <div className="error-msg">{error}</div>}

        <button type="submit" className="btn-submit" disabled={submitting}>
          {submitting ? 'Submitting...' : 'Submit Ticket'}
        </button>
      </form>
    </div>
  );
}

// ─── Ticket Card ──────────────────────────────────────────────────────────────
function TicketCard({ ticket, onUpdate }) {
  const [expanded, setExpanded] = useState(false);
  const [updating, setUpdating] = useState(false);

  const nextStatus = {
    open: 'in_progress',
    in_progress: 'resolved',
    resolved: 'closed',
    closed: null,
  };

  const handleStatusChange = async (newStatus) => {
    setUpdating(true);
    try {
      const updated = await api.updateTicket(ticket.id, { status: newStatus });
      onUpdate(updated);
    } catch (_) {}
    setUpdating(false);
  };

  const next = nextStatus[ticket.status];

  return (
    <div className={`ticket-card ticket-card--${ticket.priority}`} onClick={() => setExpanded(!expanded)}>
      <div className="ticket-card__header">
        <div className="ticket-card__meta">
          <Badge type="priority" value={ticket.priority} />
          <Badge type="status" value={ticket.status} />
          <span className="ticket-category">{fmt(ticket.category)}</span>
        </div>
        <span className="ticket-time">{timeAgo(ticket.created_at)}</span>
      </div>

      <div className="ticket-card__title">{ticket.title}</div>

      <p className="ticket-card__desc">
        {expanded ? ticket.description : ticket.description.slice(0, 120) + (ticket.description.length > 120 ? '…' : '')}
      </p>

      {expanded && next && (
        <div className="ticket-card__actions" onClick={e => e.stopPropagation()}>
          <button
            className="btn-status"
            onClick={() => handleStatusChange(next)}
            disabled={updating}
          >
            {updating ? '...' : `Mark as ${fmt(next)}`}
          </button>
          {ticket.status !== 'closed' && (
            <button
              className="btn-status btn-status--close"
              onClick={() => handleStatusChange('closed')}
              disabled={updating}
            >
              Close
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Ticket List ──────────────────────────────────────────────────────────────
function TicketList({ tickets, onUpdate }) {
  if (tickets.length === 0) {
    return <div className="empty-state">No tickets found. Submit one above!</div>;
  }
  return (
    <div className="ticket-list">
      {tickets.map(t => (
        <TicketCard key={t.id} ticket={t} onUpdate={onUpdate} />
      ))}
    </div>
  );
}

// ─── Filters ──────────────────────────────────────────────────────────────────
function Filters({ filters, onChange }) {
  return (
    <div className="filters">
      <input
        className="filter-search"
        type="text"
        placeholder="Search tickets..."
        value={filters.search}
        onChange={e => onChange({ ...filters, search: e.target.value })}
      />
      <select value={filters.category} onChange={e => onChange({ ...filters, category: e.target.value })}>
        <option value="">All Categories</option>
        {CATEGORIES.map(c => <option key={c} value={c}>{fmt(c)}</option>)}
      </select>
      <select value={filters.priority} onChange={e => onChange({ ...filters, priority: e.target.value })}>
        <option value="">All Priorities</option>
        {PRIORITIES.map(p => <option key={p} value={p}>{fmt(p)}</option>)}
      </select>
      <select value={filters.status} onChange={e => onChange({ ...filters, status: e.target.value })}>
        <option value="">All Statuses</option>
        {STATUSES.map(s => <option key={s} value={s}>{fmt(s)}</option>)}
      </select>
    </div>
  );
}

// ─── App ──────────────────────────────────────────────────────────────────────
export default function App() {
  const [tickets, setTickets] = useState([]);
  const [filters, setFilters] = useState({ search: '', category: '', priority: '', status: '' });
  const [statsKey, setStatsKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('tickets');

  const fetchTickets = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.getTickets(filters);
      setTickets(data);
    } catch (_) {}
    setLoading(false);
  }, [filters]);

  useEffect(() => {
    fetchTickets();
  }, [fetchTickets]);

  const handleNewTicket = (ticket) => {
    setTickets(prev => [ticket, ...prev]);
    setStatsKey(k => k + 1);
  };

  const handleUpdateTicket = (updated) => {
    setTickets(prev => prev.map(t => t.id === updated.id ? updated : t));
    setStatsKey(k => k + 1);
  };

  return (
    <div className="app">
      <header className="app-header">
        <div className="header-inner">
          <div className="logo">
            <span className="logo-icon">✦</span>
            <span className="logo-text">SupportDesk</span>
          </div>
          <nav className="tab-nav">
            <button
              className={`tab-btn ${activeTab === 'tickets' ? 'tab-btn--active' : ''}`}
              onClick={() => setActiveTab('tickets')}
            >
              Tickets
            </button>
            <button
              className={`tab-btn ${activeTab === 'stats' ? 'tab-btn--active' : ''}`}
              onClick={() => setActiveTab('stats')}
            >
              Dashboard
            </button>
          </nav>
        </div>
      </header>

      <main className="app-main">
        {activeTab === 'tickets' && (
          <>
            <TicketForm onSubmitSuccess={handleNewTicket} />
            <div className="list-section">
              <h2 className="section-title">All Tickets</h2>
              <Filters filters={filters} onChange={setFilters} />
              {loading ? (
                <div className="loading">Loading...</div>
              ) : (
                <TicketList tickets={tickets} onUpdate={handleUpdateTicket} />
              )}
            </div>
          </>
        )}
        {activeTab === 'stats' && <StatsDashboard refreshKey={statsKey} />}
      </main>
    </div>
  );
}
