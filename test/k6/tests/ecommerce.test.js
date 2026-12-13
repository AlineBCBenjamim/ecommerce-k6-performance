import { check, sleep } from 'k6';
import { BASE_URL, ADMIN_EMAIL, ADMIN_PASSWORD } from '../helpers/config.js';
import { termosBusca, categorias, produtos, itemAleatorio } from '../helpers/data.js';
import { gerarUsuario } from '../helpers/unique.js';
import { thresholdsPorEndpoint } from '../helpers/metrics.js';
import { registrarUsuario, realizarLogin } from '../helpers/requests/auth.js';
import { listarProdutos, buscarProdutos, consultarEstoque } from '../helpers/requests/catalog.js';
import { adicionarItemAoCarrinho } from '../helpers/requests/cart.js';
import { criarPedido, listarPedidos } from '../helpers/requests/orders.js';

// PERFIL=smoke  -> versão curta, só para validar o script
// (padrão)      -> versão completa
const smoke = __ENV.PERFIL === 'smoke';

export const options = {
  summaryTrendStats: ['avg', 'min', 'med', 'max', 'p(90)', 'p(95)', 'p(99)'],

  scenarios: {
    // MODELO FECHADO: carga definida por quantidade de usuários virtuais (VUs), com stages
    // (ramp up, manutenção e ramp down). Cada VU espera a resposta antes da próxima request.
    modelo_fechado: {
      executor: 'ramping-vus',
      exec: 'fluxoModeloFechado',
      startVUs: 0,
      stages: smoke
        ? [
            { duration: '5s', target: 3 }, // ramp up
            { duration: '5s', target: 3 }, // mantém
            { duration: '3s', target: 0 }, // ramp down
          ]
        : [
            { duration: '15s', target: 10 }, // ramp up
            { duration: '30s', target: 10 }, // mantém
            { duration: '10s', target: 0 }, // ramp down
          ],
      gracefulRampDown: '10s',
    },

    // MODELO ABERTO: carga definida por throughput (iterações por segundo), independente do tempo
    // de resposta. Sem think time. Começa depois do modelo fechado (startTime) para não misturar as cargas.
    modelo_aberto: {
      executor: 'ramping-arrival-rate',
      exec: 'fluxoModeloAberto',
      startTime: smoke ? '25s' : '80s',
      startRate: 1,
      timeUnit: '1s',
      preAllocatedVUs: smoke ? 5 : 40,
      maxVUs: smoke ? 10 : 100,
      stages: smoke
        ? [
            { duration: '5s', target: 3 }, // ramp up do throughput
            { duration: '5s', target: 3 }, // mantém
            { duration: '3s', target: 1 }, // ramp down
          ]
        : [
            { duration: '15s', target: 20 }, // ramp up do throughput
            { duration: '30s', target: 20 }, // mantém
            { duration: '10s', target: 1 }, // ramp down
          ],
    },
  },

  // Thresholds: SLO do enunciado (latência até 400 ms) e até 1% de erros, por endpoint
  thresholds: thresholdsPorEndpoint([
    'auth_register',
    'auth_login',
    'get_products',
    'get_search',
    'get_stock',
    'post_cart_items',
    'post_orders',
    'get_orders',
  ]),
};

// Executada UMA vez antes da carga: login do admin; o token é repassado aos fluxos (parâmetro "data")
export function setup() {
  const res = realizarLogin(ADMIN_EMAIL, ADMIN_PASSWORD);
  const ok = check(res, { 'setup: login do admin retornou 200': (r) => r.status === 200 });
  if (!ok) {
    throw new Error(`Falha no login do setup em ${BASE_URL} (status ${res.status}). A API está no ar?`);
  }
  return { tokenAdmin: res.json('token') };
}

// Think time: pausa aleatória entre min e max segundos (simula o tempo de "pensar" do usuário)
function pensar(min, max) {
  sleep(min + Math.random() * (max - min));
}

// ---------- FLUXO DO MODELO FECHADO (com think time) ----------
// cadastro (dados únicos) -> login -> navegação -> carrinho -> pedido -> consulta de pedidos
export function fluxoModeloFechado() {
  const usuario = gerarUsuario();

  const resRegistro = registrarUsuario(usuario);
  check(resRegistro, { 'POST /auth/register retornou 201': (r) => r.status === 201 });
  pensar(0.5, 1.5);

  const resLogin = realizarLogin(usuario.email, usuario.password);
  check(resLogin, { 'POST /auth/login retornou 200': (r) => r.status === 200 });
  // token gerado no login, reaproveitado nas próximas requests
  const token = resLogin.json('token');
  pensar(0.5, 1.5);

  const resProdutos = listarProdutos(itemAleatorio(categorias));
  check(resProdutos, { 'GET /products retornou 200': (r) => r.status === 200 });
  pensar(0.5, 1.5);

  const resBusca = buscarProdutos(itemAleatorio(termosBusca));
  check(resBusca, { 'GET /search/products retornou 200': (r) => r.status === 200 });
  pensar(0.5, 1.5);

  const item = itemAleatorio(produtos); // massa de dados (SharedArray)
  const resEstoque = consultarEstoque(item.productId);
  check(resEstoque, { 'GET /products/:id/stock retornou 200': (r) => r.status === 200 });
  pensar(0.5, 1.5);

  const resCarrinho = adicionarItemAoCarrinho(token, item.productId, item.quantity);
  check(resCarrinho, { 'POST /cart/items retornou 201': (r) => r.status === 201 });
  pensar(0.5, 1.5);

  const resPedido = criarPedido(token);
  check(resPedido, { 'POST /orders retornou 201': (r) => r.status === 201 });
  pensar(0.5, 1.5);

  const resPedidos = listarPedidos(token);
  check(resPedidos, { 'GET /orders retornou 200': (r) => r.status === 200 });
}

// ---------- FLUXO DO MODELO ABERTO (sem think time) ----------
// navegação no catálogo + consulta de pedidos com o token obtido no setup
export function fluxoModeloAberto(data) {
  const resProdutos = listarProdutos(itemAleatorio(categorias));
  check(resProdutos, { 'GET /products retornou 200': (r) => r.status === 200 });

  const resBusca = buscarProdutos(itemAleatorio(termosBusca));
  check(resBusca, { 'GET /search/products retornou 200': (r) => r.status === 200 });

  const resEstoque = consultarEstoque(itemAleatorio(produtos).productId);
  check(resEstoque, { 'GET /products/:id/stock retornou 200': (r) => r.status === 200 });

  const resPedidos = listarPedidos(data.tokenAdmin);
  check(resPedidos, { 'GET /orders retornou 200': (r) => r.status === 200 });
}
