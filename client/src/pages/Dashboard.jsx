import { useEffect, useState } from 'react';
import AutoAssignToggle from '../components/AutoAssignToggle';
import {
  Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import api from '../api/axios';

import SatisfactionPanel from '../components/SatisfactionPanel';

const STATUS_COLORS = {
  OPEN: '#0e7c86', IN_PROGRESS: '#e0a02b', RESOLVED: '#2e9e6b', CLOSED: '#9aa8b1',
};
const PRIORITY_COLORS = {
  LOW: '#7d8d97', MEDIUM: '#3e78c9', HIGH: '#e07b24', URGENT: '#c8352f',
};

const pretty = (rows) => rows.map((r) => ({ ...r, label: r.name.replace('_', ' ') }));

function StatCard({ label, value }) {
  return (
    <div className="card stat-card">
      <div className="stat-value">{value}</div>
      <div className="muted">{label}</div>
    </div>
  );
}

function ChartCard({ title, children }) {
  return (
    <div className="card padded">
      <h3>{title}</h3>
      {children}
    </div>
  );
}

function BarBlock({ data, colorMap }) {
  return (
    <ResponsiveContainer width="100%" height={260}>
      <BarChart data={data}>
        <CartesianGrid strokeDasharray="3 3" vertical={false} />
        <XAxis dataKey="label" tick={{ fontSize: 12 }} />
        <YAxis allowDecimals={false} />
        <Tooltip />
        <Bar dataKey="value" name="Tickets" fill="#2563eb" radius={[4, 4, 0, 0]}>
          {colorMap && data.map((d) => <Cell key={d.name} fill={colorMap[d.name]} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/admin/stats')
      .then((res) => setStats(res.data))
      .catch((err) => setError(err.response?.data?.message || 'Could not load the dashboard.'));
  }, []);

  if (error) return <div className="container"><div className="alert">{error}</div></div>;
  if (!stats) return <p className="center-text">Loading...</p>;

  const { totals } = stats;
  const status = pretty(stats.byStatus);
  const priority = pretty(stats.byPriority);
  const category = pretty(stats.byCategory);
  const workload = pretty(stats.workload);

  return (
    
    <div className="container">

      <h2>Dashboard</h2>
<AutoAssignToggle />
      <h2>Dashboard</h2>

      <div className="stats-grid">
        <StatCard label="Total tickets" value={totals.total} />
        <StatCard label="Open" value={totals.open} />
        <StatCard label="In progress" value={totals.inProgress} />
        <StatCard label="Unassigned (not closed)" value={totals.unassigned} />
      </div>

      {totals.total === 0 ? (
        <div className="card padded"><p className="muted">No tickets yet, so there is nothing to chart.</p></div>
      ) : (
        <div className="charts-grid">
          <ChartCard title="Tickets by status">
            <ResponsiveContainer width="100%" height={260}>
              <PieChart>
                <Pie data={status} dataKey="value" nameKey="label" innerRadius={55} outerRadius={90} paddingAngle={2}>
                  {status.map((s) => <Cell key={s.name} fill={STATUS_COLORS[s.name]} />)}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </ChartCard>

          <ChartCard title="Tickets by priority">
            <BarBlock data={priority} colorMap={PRIORITY_COLORS} />
          </ChartCard>

          <ChartCard title="Tickets by category">
            <BarBlock data={category} />
          </ChartCard>

          <ChartCard title="Active tickets per staff member">
            {workload.length === 0 ? <p className="muted">No agents yet.</p> : <BarBlock data={workload} />}
          </ChartCard>
        </div>
      )}
      <SatisfactionPanel />
    </div>
    
  );
}