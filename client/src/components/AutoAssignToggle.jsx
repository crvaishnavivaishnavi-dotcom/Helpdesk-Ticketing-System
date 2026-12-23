import { useEffect, useState } from 'react';
import api from '../api/axios';

export default function AutoAssignToggle() {
  const [enabled, setEnabled] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/admin/settings')
      .then((res) => setEnabled(res.data.autoAssign))
      .catch(() => setError('Could not load the auto-assign setting.'));
  }, []);

  const toggle = async () => {
    setSaving(true);
    setError('');
    try {
      const res = await api.patch('/admin/settings', { autoAssign: !enabled });
      setEnabled(res.data.autoAssign);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not save the setting.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="card padded setting-card">
      <div>
        <h3>Auto-assign new tickets</h3>
        <p className="muted">
          New tickets go to the agent with the fewest active tickets. The assignment is permanent,
          so the agent cannot be changed afterwards.
        </p>
        {error && <div className="alert">{error}</div>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={!!enabled}
        aria-label="Auto-assign new tickets"
        className={`toggle${enabled ? ' on' : ''}`}
        onClick={toggle}
        disabled={saving || enabled === null}
      >
        <span />
      </button>
    </div>
  );
}