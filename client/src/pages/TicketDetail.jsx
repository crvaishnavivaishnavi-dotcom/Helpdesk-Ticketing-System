import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { StatusBadge, PriorityBadge } from '../components/Badges';

import RatingCard from '../components/RatingCard';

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

  // Runs an API call, shows any error, and refreshes the ticket either way
  const act = async (request) => {
    setActionError('');
    try {
      await request();
      await loadTicket();
      return true;
    } catch (err) {
      setActionError(err.response?.data?.message || 'Something went wrong.');
      await loadTicket();
      return false;
    }
  };

  const changeStatus = (status) => {
    if (status === 'CLOSED' && !window.confirm('Close this ticket? A closed ticket can no longer be changed.')) {
      return;
    }
    act(() => api.patch(`/tickets/${id}/status`, { status }));
  };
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
    if (!window.confirm('Delete this ticket permanently? This cannot be undone.')) return;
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
  const isClosed = ticket.status === 'CLOSED';
  const isAssigned = ticket.assignedToId !== null;

  // These mirror the rules the server enforces
  const canEdit = !isClosed && (isStaff || (isOwner && ticket.status === 'OPEN'));
  const canChangeStatus = isStaff && !isClosed;
  const canAssignSelf = user.role === 'AGENT' && !isAssigned && !isClosed;
  const canAssignAny = isAdmin && !isAssigned && !isClosed;
  const canDelete = isAdmin || (user.role === 'EMPLOYEE' && isOwner && !isClosed);
  const hasActions = canEdit || canChangeStatus || canAssignSelf || canAssignAny || canDelete;

  return (
    <div className="container narrow">
      <Link to="/tickets" className="back-link">← Back to tickets</Link>
      {actionError && <div className="alert">{actionError}</div>}
      {isClosed && (
        <div className="closed-banner">This ticket is closed. You can view it, but it can no longer be changed.</div>
      )}

      <div className={`card padded ticket-head prio-${ticket.priority}`}>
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

      {!editing && hasActions && (
        
        <div className="card padded">
          <h3>Actions</h3>
          <div className="actions">
            {canEdit && (
              <button className="btn btn-secondary btn-auto" onClick={startEdit}>Edit ticket</button>
            )}

            {canChangeStatus && (
              <div className="inline-field">
                <label>Status</label>
                <select value={ticket.status} onChange={(e) => changeStatus(e.target.value)}>
                  {STATUSES.map((s) => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
                </select>
              </div>
            )}

            {canAssignSelf && (
              <button className="btn btn-auto" onClick={() => assignTo(user.id)}>Assign to me</button>
            )}

            {canAssignAny && (
              <div className="inline-field">
                <label>Assign to</label>
                <select
                  value=""
                  onChange={(e) => {
                    const target = assignees.find((a) => a.id === Number(e.target.value));
                    if (!target) return;
                    if (window.confirm(`Assign this ticket to ${target.name}? This cannot be changed later.`)) {
                      assignTo(target.id);
                    }
                  }}
                >
                  <option value="">Choose an agent or admin</option>
                  {assignees.map((a) => (
                    <option key={a.id} value={a.id}>{a.name} ({a.role})</option>
                  ))}
                </select>
              </div>
            )}

            {canDelete && (
              <button className="btn btn-danger btn-auto" onClick={deleteTicket}>Delete ticket</button>
            )}
          </div>
          {isStaff && isAssigned && !isClosed && (
            <p className="muted">This ticket is assigned, so the assignment is locked.</p>
          )}
        </div>
      )}
      <RatingCard ticket={ticket} user={user} onDone={loadTicket} />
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