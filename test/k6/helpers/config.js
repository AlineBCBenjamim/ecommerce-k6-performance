// Variáveis de ambiente (__ENV) com valor padrão: se não forem passadas no comando, usa o padrão.
// Ex.: k6 run -e BASE_URL=http://localhost:3000 test/k6/tests/ecommerce.test.js
export const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000';
export const ADMIN_EMAIL = __ENV.ADMIN_EMAIL || 'admin@ecommerce.local';
export const ADMIN_PASSWORD = __ENV.ADMIN_PASSWORD || '123456';

// SLO do enunciado: latência de até 400 ms
export const SLO_LATENCIA_MS = Number(__ENV.SLO_LATENCIA_MS || 400);

export const JSON_HEADERS = { 'Content-Type': 'application/json' };

export function authHeaders(token, extra) {
  return Object.assign({ Authorization: `Bearer ${token}` }, extra || {});
}
