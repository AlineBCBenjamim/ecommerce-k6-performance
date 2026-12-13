import http from 'k6/http';
import { BASE_URL, JSON_HEADERS } from '../config.js';
import { m } from '../metrics.js';

// POST /auth/register -> 201 quando cria
export function registrarUsuario(usuario) {
  const res = http.post(`${BASE_URL}/auth/register`, JSON.stringify(usuario), {
    headers: JSON_HEADERS,
    tags: { name: 'POST /auth/register' },
  });
  m.register.registrar(res);
  return res;
}

// POST /auth/login -> 200 com { token, user }
export function realizarLogin(email, password) {
  const res = http.post(`${BASE_URL}/auth/login`, JSON.stringify({ email, password }), {
    headers: JSON_HEADERS,
    tags: { name: 'POST /auth/login' },
  });
  m.login.registrar(res);
  return res;
}
