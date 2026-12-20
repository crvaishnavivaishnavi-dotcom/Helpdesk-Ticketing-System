import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { StatusBadge, PriorityBadge } from '../components/Badges';



const STATUSES = ['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'];
const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'];
const PAGE_SIZE = 10;

export default function Tickets() {
  const { user } = useAuth();
  const isStaff = user.role !== 'EMPLOYEE';

  const [tickets, setTickets] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [categories, setCategories] = useState([]);
  const [filters, setFilters] = useState({ status: '', priority: '', categoryId: '', assignedTo: '' });
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const showGroups = !filters.status;

  useEffect(() => {
    api.get('/categories').then((res) => setCategories(res.data)).catch(() => {});
  }, []);

  // Wait 400ms after the user stops typing before searching
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 400);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');

    const params = { page, limit: PAGE_SIZE };
    Object.entries(filters).forEach(([key, value]) => {
      if (value) params[key] = value;
    });
    if (search) params.search = search;

    api
      .get('/tickets', { params })
      .then((res) => {
        if (cancelled) return;
        setTickets(res.data.data);
        setPagination(res.data.pagination);
      })
      .catch((err) => {
        if (!cancelled) setError(err.response?.data?.message || 'Could not load tickets.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [page, filters, search]);

  const handleFilter = (e) => {
    setFilters({ ...filters, [e.target.name]: e.target.value });
    setPage(1);
  };

  const clearFilters = () => {
    setFilters({ status: '', priority: '', categoryId: '', assignedTo: '' });
    setSearchInput('');
    setSearch('');
    setPage(1);
  };

  return (
    <div className="container">
      <div className="page-header">
        <h2>{isStaff ? 'All tickets' : 'My tickets'}</h2>
        <Link to="/tickets/new" className="btn btn-auto">+ New ticket</Link>
      </div>

      <div className="filters">
        <input
          type="search"
          placeholder="Search title or description..."
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
        />
        <select name="status" value={filters.status} onChange={handleFilter}>
          <option value="">All statuses</option>
          {STATUSES.map((s) => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
        </select>
        <select name="priority" value={filters.priority} onChange={handleFilter}>
          <option value="">All priorities</option>
          {PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
        </select>
        <select name="categoryId" value={filters.categoryId} onChange={handleFilter}>
          <option value="">All categories</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        {isStaff && (
          <select name="assignedTo" value={filters.assignedTo} onChange={handleFilter}>
            <option value="">Any assignee</option>
            <option value="me">Assigned to me</option>
            <option value="unassigned">Unassigned</option>
          </select>
        )}
        <button className="btn btn-secondary btn-auto" onClick={clearFilters}>Clear</button>
      </div>

      {error && <div className="alert">{error}</div>}

      <div className="card table-wrap">
        <table>
          <thead>
            <tr>
              <th>#</th>
              <th>Title</th>
              <th>Category</th>
              <th>Priority</th>
              <th>Status</th>
              {isStaff && <th>Created by</th>}
              <th>Assigned to</th>
              <th>Created</th>
            </tr>
          </thead>
          <tbody>
  {loading ? (
    <tr><td colSpan={isStaff ? 8 : 7} className="empty">Loading...</td></tr>
  ) : tickets.length === 0 ? (
    <tr><td colSpan={isStaff ? 8 : 7} className="empty">No tickets found.</td></tr>
  ) : (
    tickets.flatMap((t, i) => {
      const rows = [];
      if (showGroups && (i === 0 || tickets[i - 1].status !== t.status)) {
        rows.push(
          <tr key={`group-${t.status}-${t.id}`} className="group-row">
            <td colSpan={isStaff ? 8 : 7}><StatusBadge status={t.status} /></td>
          </tr>
        );
      }
      rows.push(
        <tr key={t.id} className={`prio-${t.priority}`}>
          <td>{t.id}</td>
          <td><Link to={`/tickets/${t.id}`} className="title-link">{t.title}</Link></td>
          <td>{t.category.name}</td>
          <td><PriorityBadge priority={t.priority} /></td>
          <td><StatusBadge status={t.status} /></td>
          {isStaff && <td>{t.createdBy.name}</td>}
          <td>{t.assignedTo ? t.assignedTo.name : <span className="muted">Unassigned</span>}</td>
          <td>{new Date(t.createdAt).toLocaleDateString()}</td>
        </tr>
      );
      return rows;
    })
  )}
</tbody>
        </table>
      </div>

      <div className="pagination">
        <button className="btn btn-secondary btn-auto" disabled={page <= 1} onClick={() => setPage(page - 1)}>
          Previous
        </button>
        <span>
          Page {pagination.page} of {Math.max(pagination.totalPages, 1)} ({pagination.total} tickets)
        </span>
        <button
          className="btn btn-secondary btn-auto"
          disabled={page >= pagination.totalPages}
          onClick={() => setPage(page + 1)}
        >
          Next
        </button>
      </div>
    </div>
  );
}