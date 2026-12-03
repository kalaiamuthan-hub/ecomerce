const { verifySessionToken, parseCookies } = require('../utils/auth');

function requireAdmin(req, res, next) {
  const cookies = parseCookies(req.headers.cookie);
  const token = cookies.vb_admin_session;
  const session = verifySessionToken(token);
  if (!session) {
    return res.status(401).json({ error: 'Unauthorized. Please log in as admin.' });
  }
  req.adminUser = session.u;
  next();
}

module.exports = { requireAdmin };
