import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../api/axios';

const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'];

export default function NewTicket() {
  const navigate = useNavigate();
  const [categories, setCategories] = useState([]);
  const [form, setForm] = useState({ title: '', description: '', categoryId: '', priority: 'MEDIUM' });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    api.get('/categories').then((res) => setCategories(res.data)).catch(() => {});
  }, []);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await api.post('/tickets', { ...form, categoryId: Number(form.categoryId) });
      navigate(`/tickets/${res.data.id}`);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not create the ticket.');
      setSubmitting(false);
    }
  };

  return (
    <div className="container narrow">
      <Link to="/tickets" className="back-link">← Back to tickets</Link>
      <div className="card padded">
        <h2>Create a ticket</h2>
        {error && <div className="alert">{error}</div>}
        <form onSubmit={handleSubmit}>
          <label>Title</label>
          <input name="title" value={form.title} onChange={handleChange} maxLength={200} required />

          <label>Description</label>
          <textarea name="description" rows={6} value={form.description} onChange={handleChange} required />

          <div className="row">
            <div>
              <label>Category</label>
              <select name="categoryId" value={form.categoryId} onChange={handleChange} required>
                <option value="">Select a category</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label>Priority</label>
              <select name="priority" value={form.priority} onChange={handleChange}>
                {PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
          </div>

          <button className="btn" disabled={submitting}>
            {submitting ? 'Submitting...' : 'Submit ticket'}
          </button>
        </form>
      </div>
    </div>
  );
}