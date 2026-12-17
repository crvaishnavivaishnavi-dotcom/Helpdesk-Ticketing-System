import jwt from 'jsonwebtoken';

// Verify whether the user has a valid JWT token
export const authenticate = (req, res, next) => {
  const header = req.headers.authorization;

  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({
      message: 'Access denied. No token provided.',
    });
  }

  try {
    const token = header.split(' ')[1];

    req.user = jwt.verify(token, process.env.JWT_SECRET);

    next();
  } catch (err) {
    return res.status(401).json({
      message: 'Invalid or expired token.',
    });
  }
};

// Check whether the user has permission for the requested action
export const authorize = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return res.status(403).json({
      message: 'You do not have permission to do this.',
    });
  }

  next();
};