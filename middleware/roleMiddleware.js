/**
 * Middleware to restrict access to specific roles
 * @param  {...string} allowedRoles - Roles allowed to access the route
 */
export const requireRole = (...allowedRoles) => {
  return (req, res, next) => {
    // req.user is set by authMiddleware (protect)
    if (!req.user) {
      return res.status(401).json({ message: 'Not authenticated.' });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        message: `Access denied. Required: ${allowedRoles.join(' or ')}.`
      });
    }

    next();
  };
};
