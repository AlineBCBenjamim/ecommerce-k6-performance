import { Trend, Counter, Rate, Gauge } from 'k6/metrics';
import { SLO_LATENCIA_MS } from './config.js';

// Métricas customizadas por endpoint, dos 4 tipos vistos em aula:
//  Trend   -> duração (lista de valores: avg, med, p95...)
//  Counter -> quantidade de requisições
//  Rate    -> percentual de falhas
//  Gauge   -> último valor (tamanho do corpo da última resposta)
// O nome (1º parâmetro) é o que aparece no terminal.
class MetricasEndpoint {
  constructor(nome) {
    this.duracao = new Trend(`${nome}_duration`, true);
    this.requisicoes = new Counter(`${nome}_reqs`);
    this.falhas = new Rate(`${nome}_failed`);
    this.tamanhoCorpo = new Gauge(`${nome}_last_body_length`);
  }

  // Alimenta todas as métricas com UMA chamada, a partir da resposta
  registrar(res) {
    this.duracao.add(res.timings.duration);
    this.requisicoes.add(1);
    this.falhas.add(res.status < 200 || res.status >= 400);
    this.tamanhoCorpo.add(res.body ? res.body.length : 0);
  }
}

export const m = {
  register: new MetricasEndpoint('auth_register'),
  login: new MetricasEndpoint('auth_login'),
  products: new MetricasEndpoint('get_products'),
  search: new MetricasEndpoint('get_search'),
  stock: new MetricasEndpoint('get_stock'),
  cartAdd: new MetricasEndpoint('post_cart_items'),
  orderCreate: new MetricasEndpoint('post_orders'),
  ordersList: new MetricasEndpoint('get_orders'),
};

// Thresholds por endpoint: usam as métricas customizadas acima (SLO de 400 ms e até 1% de erros)
export function thresholdsPorEndpoint(nomes) {
  const t = {};
  nomes.forEach((nome) => {
    t[`${nome}_duration`] = [`p(95)<${SLO_LATENCIA_MS}`];
    t[`${nome}_failed`] = ['rate<0.01'];
  });
  return t;
}
