const BASE_URL = process.env.REACT_APP_API_URL || '/api';

export const api = {
  async getTickets(filters = {}) {
    const params = new URLSearchParams();
    if (filters.category) params.append('category', filters.category);
    if (filters.priority) params.append('priority', filters.priority);
    if (filters.status) params.append('status', filters.status);
    if (filters.search) params.append('search', filters.search);
    const res = await fetch(`${BASE_URL}/tickets/?${params}`);
    if (!res.ok) throw new Error('Failed to fetch tickets');
    return res.json();
  },

  async createTicket(data) {
    const res = await fetch(`${BASE_URL}/tickets/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(JSON.stringify(err));
    }
    return res.json();
  },

  async updateTicket(id, data) {
    const res = await fetch(`${BASE_URL}/tickets/${id}/`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error('Failed to update ticket');
    return res.json();
  },

  async getStats() {
    const res = await fetch(`${BASE_URL}/tickets/stats/`);
    if (!res.ok) throw new Error('Failed to fetch stats');
    return res.json();
  },

  async classifyTicket(description) {
    const res = await fetch(`${BASE_URL}/tickets/classify/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ description }),
    });
    if (!res.ok) return { suggested_category: null, suggested_priority: null };
    return res.json();
  },
};
