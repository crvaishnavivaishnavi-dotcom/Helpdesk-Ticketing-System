const pretty = (value) =>
  value.charAt(0) + value.slice(1).toLowerCase().replace('_', ' ');

export function StatusBadge({ status }) {
  return <span className={`pill status-${status}`}>{pretty(status)}</span>;
}

export function PriorityBadge({ priority }) {
  return <span className={`pill priority-${priority}`}>{pretty(priority)}</span>;
}