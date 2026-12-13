import http from 'k6/http';
import { BASE_URL, JSON_HEADERS, authHeaders } from '../config.js';
import { m } from '../metrics.js';

// POST /cart/items (requer token) -> 201
export function adicionarItemAoCarrinho(token, productId, quantity) {
  const res = http.post(`${BASE_URL}/cart/items`, JSON.stringify({ productId, quantity }), {
    headers: authHeaders(token, JSON_HEADERS),
    tags: { name: 'POST /cart/items' },
  });
  m.cartAdd.registrar(res);
  return res;
}
