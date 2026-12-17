import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { StatusBadge, PriorityBadge } from '../components/Badges';

const STATUSES = ['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'];
const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'];

export default function TicketDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();

  const isStaff = user.role !== 'EMPLOYEE';
  const isAdmin = user.role === 'ADMIN';

  const [ticket, setTicket] = useState(null);
  const [categories, setCategories] = useState([]);
  const [assignees, setAssignees] = useState([]);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [comment, setComment] = useState('');
  const [posting, setPosting] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editForm, setEditForm] = useState({});

  const loadTicket = useCallback(async () => {
    try {
      const res = await api.get(`/tickets/${id}`);
      setTicket(res.data);
      setError('');
    } catch (err) {
      setError(err.response?.data?.message || 'Could not load the ticket.');
    }
  }, [id]);

  useEffect(() => {
    loadTicket();
  }, [loadTicket]);

  useEffect(() => {
    api.get('/categories').then((res) => setCategories(res.data)).catch(() => {});
    if (isAdmin) {
      api.get('/users/assignees').then((res) => setAssignees(res.data)).catch(() => {});
    }
  }, [isAdmin]);

  // Runs an API call, shows any error, and refreshes the ticket on success
  const act = async (request) => {
    setActionError('');
    try {
      await request();
      await loadTicket();
      return true;
    } catch (err) {
      setActionError(err.response?.data?.message || 'Something went wrong.');
      return false;
    }
  };

  const changeStatus = (status) => act(() => api.patch(`/tickets/${id}/status`, { status }));
  const assignTo = (assignedToId) => act(() => api.patch(`/tickets/${id}/assign`, { assignedToId }));

  const postComment = async (e) => {
    e.preventDefault();
    if (!comment.trim()) return;
    setPosting(true);
    const ok = await act(() => api.post(`/tickets/${id}/comments`, { content: comment }));
    if (ok) setComment('');
    setPosting(false);
  };

  const startEdit = () => {
    setEditForm({
      title: ticket.title,
      description: ticket.description,
      priority: ticket.priority,
      categoryId: ticket.categoryId,
    });
    setEditing(true);
  };

  const saveEdit = async (e) => {
    e.preventDefault();
    const ok = await act(() =>
      api.patch(`/tickets/${id}`, { ...editForm, categoryId: Number(editForm.categoryId) })
    );
    if (ok) setEditing(false);
  };

  const deleteTicket = async () => {
    if (!window.confirm('Delete this ticket permanently?')) return;
    setActionError('');
    try {
      await api.delete(`/tickets/${id}`);
      navigate('/tickets');
    } catch (err) {
      setActionError(err.response?.data?.message || 'Could not delete the ticket.');
    }
  };

  if (error) {
    return (
      <div className="container narrow">
        <Link to="/tickets" className="back-link">← Back to tickets</Link>
        <div className="alert">{error}</div>
      </div>
    );
  }
  if (!ticket) return <p className="center-text">Loading...</p>;

  const isOwner = ticket.createdById === user.id;
  const canEdit = isStaff || (isOwner && ticket.status === 'OPEN');
  const canEmployeeClose = !isStaff && isOwner && ticket.status !== 'CLOSED';
  const isClosed = ticket.status === 'CLOSED';

  return (
    <div className="container narrow">
      <Link to="/tickets" className="back-link">← Back to tickets</Link>
      {actionError && <div className="alert">{actionError}</div>}

      <div className="card padded">
        {editing ? (
          <form onSubmit={saveEdit}>
            <label>Title</label>
            <input
              value={editForm.title}
              maxLength={200}
              onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
              required
            />
            <label>Description</label>
            <textarea
              rows={6}
              value={editForm.description}
              onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
              required
            />
            <div className="row">
              <div>
                <label>Category</label>
                <select
                  value={editForm.categoryId}
                  onChange={(e) => setEditForm({ ...editForm, categoryId: e.target.value })}
                >
                  {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div>
                <label>Priority</label>
                <select
                  value={editForm.priority}
                  onChange={(e) => setEditForm({ ...editForm, priority: e.target.value })}
                >
                  {PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
                </select>
              </div>
            </div>
            <div className="actions">
              <button className="btn btn-auto">Save</button>
              <button type="button" className="btn btn-secondary btn-auto" onClick={() => setEditing(false)}>
                Cancel
              </button>
            </div>
          </form>
        ) : (
          <>
            <div className="detail-top">
              <h2>#{ticket.id} {ticket.title}</h2>
              <div className="pills">
                <StatusBadge status={ticket.status} />
                <PriorityBadge priority={ticket.priority} />
              </div>
            </div>
            <p className="description">{ticket.description}</p>
            <div className="meta">
              <div><span className="muted">Category</span><br />{ticket.category.name}</div>
              <div><span className="muted">Created by</span><br />{ticket.createdBy.name}</div>
              <div><span className="muted">Assigned to</span><br />{ticket.assignedTo ? ticket.assignedTo.name : 'Unassigned'}</div>
              <div><span className="muted">Created</span><br />{new Date(ticket.createdAt).toLocaleString()}</div>
            </div>
          </>
        )}
      </div>

      {!editing && (
        <div className="card padded">
          <h3>Actions</h3>
          <div className="actions">
            {canEdit && (
              <button className="btn btn-secondary btn-auto" onClick={startEdit}>Edit ticket</button>
            )}

            {canEmployeeClose && (
              <button className="btn btn-auto" onClick={() => changeStatus('CLOSED')}>Close ticket</button>
            )}

            {isStaff && (
              <div className="inline-field">
                <label>Status</label>
                <select value={ticket.status} onChange={(e) => changeStatus(e.target.value)}>
                  {STATUSES.map((s) => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
                </select>
              </div>
            )}

            {user.role === 'AGENT' && ticket.assignedToId !== user.id && (
              <button className="btn btn-auto" onClick={() => assignTo(user.id)}>Assign to me</button>
            )}

            {isAdmin && (
              <div className="inline-field">
                <label>Assign to</label>
                <select
                  value={ticket.assignedToId ?? ''}
                  onChange={(e) => assignTo(e.target.value === '' ? null : Number(e.target.value))}
                >
                  <option value="">Unassigned</option>
                  {assignees.map((a) => (
                    <option key={a.id} value={a.id}>{a.name} ({a.role})</option>
                  ))}
                </select>
              </div>
            )}

            {isAdmin && (
              <button className="btn btn-danger btn-auto" onClick={deleteTicket}>Delete</button>
            )}
          </div>
        </div>
      )}

      <div className="card padded">
        <h3>Comments ({ticket.comments.length})</h3>

        {ticket.comments.length === 0 && <p className="muted">No comments yet.</p>}
        {ticket.comments.map((c) => (
          <div key={c.id} className="comment">
            <div className="comment-head">
              <strong>{c.user.name}</strong>
              <span className="badge badge-dark">{c.user.role}</span>
              <span className="muted">{new Date(c.createdAt).toLocaleString()}</span>
            </div>
            <p>{c.content}</p>
          </div>
        ))}

        {isClosed ? (
          <p className="muted">This ticket is closed, so new comments are disabled.</p>
        ) : (
          <form onSubmit={postComment}>
            <textarea
              rows={3}
              placeholder="Write a comment..."
              value={comment}
              onChange={(e) => setComment(e.target.value)}
            />
            <button className="btn btn-auto" disabled={posting || !comment.trim()}>
              {posting ? 'Posting...' : 'Add comment'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}