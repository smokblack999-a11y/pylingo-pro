'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { getSecurityConfig, isAllowedOrigin } = require('./security-config');

test('rejects missing JWT secret', () => {
  assert.throws(() => getSecurityConfig({}), /JWT_SECRET/);
});

test('rejects short or placeholder JWT secrets', () => {
  assert.throws(() => getSecurityConfig({ JWT_SECRET: 'short' }), /JWT_SECRET/);
  assert.throws(() => getSecurityConfig({ JWT_SECRET: 'dev-secret-CHANGE-ME-32chars!!!!' }), /JWT_SECRET/);
});

test('rejects weak admin bootstrap passwords', () => {
  assert.throws(() => getSecurityConfig({ JWT_SECRET: 'a'.repeat(48), ADMIN_PASSWORD: 'weak-pass' }), /ADMIN_PASSWORD/);
});

test('accepts a strong JWT secret and defaults to loopback', () => {
  const config = getSecurityConfig({ JWT_SECRET: 'a'.repeat(48) });
  assert.equal(config.apiHost, '127.0.0.1');
  assert.equal(config.jwtSecret, 'a'.repeat(48));
  assert.equal(config.adminUsername, 'admin');
  assert.equal(config.adminPassword, '');
});

test('parses exact CORS origins', () => {
  const config = getSecurityConfig({
    JWT_SECRET: 'a'.repeat(48),
    CORS_ORIGINS: 'https://example.com, http://localhost:5173',
  });
  assert.equal(config.allowedOrigins.has('https://example.com'), true);
  assert.equal(config.allowedOrigins.has('http://localhost:5173'), true);
  assert.equal(config.allowedOrigins.size, 2);
});

test('rejects wildcard, paths, and non-http CORS origins', () => {
  for (const origin of ['*', 'https://example.com/path', 'javascript://example.com']) {
    assert.throws(() => getSecurityConfig({ JWT_SECRET: 'a'.repeat(48), CORS_ORIGINS: origin }), /CORS_ORIGINS/);
  }
});

test('origin policy allows absent Origin and only configured exact origins', () => {
  const allowed = new Set(['https://example.com']);
  assert.equal(isAllowedOrigin(undefined, allowed), true);
  assert.equal(isAllowedOrigin('https://example.com', allowed), true);
  assert.equal(isAllowedOrigin('https://evil.example', allowed), false);
});
