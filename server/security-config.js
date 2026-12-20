'use strict';

function isAllowedOrigin(origin, allowedOrigins) {
  return !origin || allowedOrigins.has(origin);
}

function getSecurityConfig(env = process.env) {
  const jwtSecret = String(env.JWT_SECRET || '');
  if (jwtSecret.length < 32 || /change[-_ ]?me|dev[-_ ]?secret|admin1234/i.test(jwtSecret)) {
    throw new Error('JWT_SECRET must be a non-placeholder secret of at least 32 characters');
  }

  const adminPassword = String(env.ADMIN_PASSWORD || '');
  if (adminPassword && adminPassword.length < 16) {
    throw new Error('ADMIN_PASSWORD must contain at least 16 characters when bootstrapping an admin');
  }
  const adminUsername = String(env.ADMIN_USERNAME || 'admin');
  if (adminUsername.length < 3 || adminUsername.length > 64) {
    throw new Error('ADMIN_USERNAME must contain 3 to 64 characters');
  }

  const rawOrigins = String(env.CORS_ORIGINS || '');
  const allowedOrigins = new Set();
  for (const value of rawOrigins.split(',').map(x => x.trim()).filter(Boolean)) {
    let parsed;
    try { parsed = new URL(value); } catch { throw new Error('CORS_ORIGINS must contain valid origins'); }
    if (!['http:', 'https:'].includes(parsed.protocol) || parsed.origin !== value) {
      throw new Error('CORS_ORIGINS entries must be exact http(s) origins without paths');
    }
    allowedOrigins.add(parsed.origin);
  }

  return {
    jwtSecret,
    apiHost: String(env.API_HOST || '127.0.0.1'),
    adminUsername,
    adminPassword,
    allowedOrigins,
  };
}

module.exports = { getSecurityConfig, isAllowedOrigin };
