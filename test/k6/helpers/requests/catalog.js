import http from 'k6/http';
import { BASE_URL } from '../config.js';
import { m } from '../metrics.js';

// GET /products (paginação e filtro por categoria)
export function listarProdutos(categoria, pagina = 1, limite = 20) {
  const res = http.get(
    `${BASE_URL}/products?category=${encodeURIComponent(categoria)}&page=${pagina}&limit=${limite}`,
    { tags: { name: 'GET /products' } }
  );
  m.products.registrar(res);
  return res;
}

// GET /search/products?q=...
export function buscarProdutos(termo, pagina = 1, limite = 20) {
  const res = http.get(
    `${BASE_URL}/search/products?q=${encodeURIComponent(termo)}&page=${pagina}&limit=${limite}`,
    { tags: { name: 'GET /search/products' } }
  );
  m.search.registrar(res);
  return res;
}

// GET /products/{id}/stock
export function consultarEstoque(productId) {
  const res = http.get(`${BASE_URL}/products/${productId}/stock`, {
    tags: { name: 'GET /products/:id/stock' },
  });
  m.stock.registrar(res);
  return res;
}
