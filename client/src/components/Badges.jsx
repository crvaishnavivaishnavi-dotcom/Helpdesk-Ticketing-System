const pretty = (value) => value.replace('_', ' ');

export function StatusBadge({ status }) {
  return <span className={`pill status-${status}`}>{pretty(status)}</span>;
}

export function PriorityBadge({ priority }) {
  return <span className={`pill priority-${priority}`}>{pretty(priority)}</span>;
}