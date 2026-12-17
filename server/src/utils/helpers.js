// Returns a positive integer, or null if the value is not valid
export const parseId = (value) => {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : null;
};

export const isText = (value) =>
  typeof value === 'string' && value.trim().length > 0;

// Employees can only touch their own tickets. Agents and admins can touch all.
export const canAccess = (user, ticket) =>
  user.role !== 'EMPLOYEE' || ticket.createdById === user.id;