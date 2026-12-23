import { useState } from 'react';
import api from '../api/axios';

const LABELS = ['', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent'];
const STARS = [1, 2, 3, 4, 5];

export default function RatingCard({ ticket, user, onDone }) {
  const [score, setScore] = useState(0);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const isOwner = ticket.createdById === user.id;
  const finished = ticket.status === 'RESOLVED' || ticket.status === 'CLOSED';

  // Already rated: show the result, read-only
  if (ticket.rating) {
    return (
      <div className="card padded">
        <h3>{isOwner ? 'Your rating' : 'Employee feedback'}</h3>
        <div className="stars" role="img" aria-label={`${ticket.rating.score} out of 5 stars`}>
          {STARS.map((n) => (
            <span key={n} className={`star${n <= ticket.rating.score ? ' on' : ''}`}>★</span>
          ))}
          <span className="muted">{LABELS[ticket.rating.score]}</span>
        </div>
        {ticket.rating.comment && <p className="description">{ticket.rating.comment}</p>}
      </div>
    );
  }

  if (!isOwner || !finished) return null;

  const shown = hover || score;

  const submit = async (e) => {
    e.preventDefault();
    if (!score) {
      setError('Choose a rating from 1 to 5 stars.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await api.post(`/tickets/${ticket.id}/rating`, { score, comment });
      await onDone();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not save your rating.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="card padded">
      <h3>How did we do?</h3>
      <p className="muted">Rate the support you received. Your rating is final once submitted.</p>
      {error && <div className="alert">{error}</div>}
      <form onSubmit={submit} className="rating-form">
        <div className="stars input" onMouseLeave={() => setHover(0)}>
          {STARS.map((n) => (
            <button
              type="button"
              key={n}
              className={`star${n <= shown ? ' on' : ''}`}
              onMouseEnter={() => setHover(n)}
              onClick={() => setScore(n)}
              aria-label={`${n} star${n > 1 ? 's' : ''}`}
              aria-pressed={score === n}
            >
              ★
            </button>
          ))}
          <span className="muted">{shown ? LABELS[shown] : 'Choose a rating'}</span>
        </div>
        <textarea
          rows={3}
          maxLength={1000}
          placeholder="Anything we should know? (optional)"
          value={comment}
          onChange={(e) => setComment(e.target.value)}
        />
        <button className="btn btn-auto" disabled={saving}>
          {saving ? 'Saving...' : 'Submit rating'}
        </button>
      </form>
    </div>
  );
}