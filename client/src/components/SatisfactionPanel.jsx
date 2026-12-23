import { useEffect, useState } from 'react';
import api from '../api/axios';

const STARS = [1, 2, 3, 4, 5];

export default function SatisfactionPanel() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/admin/satisfaction')
      .then((res) => setData(res.data))
      .catch(() => setError('Could not load satisfaction data.'));
  }, []);

  if (error) return <div className="alert">{error}</div>;
  if (!data) return null;

  return (
    <div className="card padded">
      <h3>Employee satisfaction</h3>

      {data.total === 0 ? (
        <p className="muted">No ratings yet. Employees can rate a ticket once it is resolved.</p>
      ) : (
        <div className="csat">
          <div className="csat-score">
            <div className="csat-value">{data.average.toFixed(1)}</div>
            <div className="stars" aria-hidden="true">
              {STARS.map((n) => (
                <span key={n} className={`star${n <= Math.round(data.average) ? ' on' : ''}`}>★</span>
              ))}
            </div>
            <p className="muted">
              out of 5, from {data.total} rating{data.total === 1 ? '' : 's'}
            </p>
          </div>

          <div>
            <p className="muted">Average by agent</p>
            {data.byAgent.length === 0 ? (
              <p className="muted">No ratings on assigned tickets yet.</p>
            ) : (
              data.byAgent.map((a) => (
                <div key={a.id} className="agent-row">
                  <span className="agent-name">{a.name}</span>
                  <div className="bar-track" aria-hidden="true">
                    <div className="bar-fill" style={{ width: `${(a.average / 5) * 100}%` }} />
                  </div>
                  <span className="agent-score">
                    {a.average.toFixed(1)} <span className="muted">({a.count})</span>
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}