import http from 'k6/http';
import { BASE_URL, authHeaders } from '../config.js';
import { m } from '../metrics.js';

// POST /orders (requer token e carrinho preenchido) -> 201
export function criarPedido(token) {
  const res = http.post(`${BASE_URL}/orders`, null, {
    headers: authHeaders(token),
    tags: { name: 'POST /orders' },
  });
  m.orderCreate.registrar(res);
  return res;
}

// GET /orders (requer token) -> 200
export function listarPedidos(token) {
  const res = http.get(`${BASE_URL}/orders`, {
    headers: authHeaders(token),
    tags: { name: 'GET /orders' },
  });
  m.ordersList.registrar(res);
  return res;
}
