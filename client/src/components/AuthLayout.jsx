const stubs = [
  { title: 'VPN drops every hour', category: 'IT Support', status: 'IN_PROGRESS', label: 'In progress', priority: 'URGENT' },
  { title: 'Meeting room 4 projector', category: 'Facilities', status: 'OPEN', label: 'Open', priority: 'MEDIUM' },
  { title: 'Update my bank details', category: 'Finance', status: 'RESOLVED', label: 'Resolved', priority: 'LOW' },
];

export default function AuthLayout({ title, subtitle, children }) {
  return (
    <div className="auth-shell">
      <section className="auth-brand">
        <div className="wordmark">
          <span className="mark" />
          Helpdesk
        </div>

        <div className="auth-copy">
          <h1>Get help without chasing anyone.</h1>
          <p>Raise a request, follow its progress, and hear back in one place.</p>
        </div>

        <div className="stub-stack" aria-hidden="true">
          {stubs.map((s) => (
            <div key={s.title} className={`stub prio-${s.priority}`}>
              <div className="stub-main">
                <strong>{s.title}</strong>
                <span>{s.category}</span>
              </div>
              <div className="stub-side">
                <span className={`pill status-${s.status}`}>{s.label}</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="auth-panel">
        <div className="auth-form">
          <h2>{title}</h2>
          <p className="muted">{subtitle}</p>
          {children}
        </div>
      </section>
    </div>
  );
}