# Desafio de Testes de Performance com k6 — API de eCommerce

Projeto de testes de carga com **k6** para a API
[`ecommerce_performance_lab_api`](https://github.com/tiagotaq/ecommerce_performance_lab_api).
O teste cobre um fluxo de compra (cadastro → login → catálogo → carrinho → pedido) com **dois modelos de carga**:
**fechado** (por usuários virtuais) e **aberto** (por throughput).

> O SLO adotado é o do enunciado: **latência de até 400 ms** (p95) e **até 1% de erros**, por endpoint.

---

## 1. Como executar

### Pré-requisitos
- [Node.js](https://nodejs.org/) 18+ (para subir a API)
- [k6](https://grafana.com/docs/k6/latest/set-up/install-k6/) (testado com a v2.4.0)

### Subir a API (porta 3000)
```bash
git clone https://github.com/tiagotaq/ecommerce_performance_lab_api.git
cd ecommerce_performance_lab_api
npm install
npm start
```
Os dados da API ficam em memória (reiniciar a API volta aos dados iniciais).
Swagger: `http://localhost:3000/api-docs`.

### Rodar o teste (na raiz deste projeto)
```bash
# Smoke test (versão curta, menos de 1 minuto), para validar o script
k6 run -e PERFIL=smoke test/k6/tests/ecommerce.test.js

# Teste completo (cerca de 2 min 30 s: modelo fechado e, depois, modelo aberto)
k6 run test/k6/tests/ecommerce.test.js
```

### Variáveis de ambiente (todas opcionais)
| Variável | Padrão | Uso |
|---|---|---|
| `BASE_URL` | `http://localhost:3000` | URL da API |
| `ADMIN_EMAIL` | `admin@ecommerce.local` | usuário do `setup` |
| `ADMIN_PASSWORD` | `123456` | senha do `setup` |
| `SLO_LATENCIA_MS` | `400` | limite de latência dos thresholds |
| `PERFIL` | (vazio) | `smoke` usa a versão curta do teste |

Exemplo: `k6 run -e BASE_URL=http://localhost:3000 -e PERFIL=smoke test/k6/tests/ecommerce.test.js`

### Gerar o relatório HTML (Web Dashboard)
Git Bash / Linux / macOS:
```bash
K6_WEB_DASHBOARD=true K6_WEB_DASHBOARD_EXPORT=test/k6/reports/relatorio-dashboard.html K6_WEB_DASHBOARD_PERIOD=2s k6 run test/k6/tests/ecommerce.test.js
```
PowerShell:
```powershell
$env:K6_WEB_DASHBOARD="true"; $env:K6_WEB_DASHBOARD_EXPORT="test/k6/reports/relatorio-dashboard.html"; $env:K6_WEB_DASHBOARD_PERIOD="2s"; k6 run test/k6/tests/ecommerce.test.js
```

> **Atenção:** nesta API alguns thresholds são violados (veja a seção 4). O k6 termina com código de saída
> diferente de zero quando um threshold é violado; isso é esperado.

---

## 2. Estrutura do projeto

```
test/k6/
├── tests/
│   └── ecommerce.test.js          # script principal: options (cenários, stages, thresholds), setup e fluxos
├── helpers/
│   ├── config.js                  # variáveis de ambiente (__ENV) e headers
│   ├── data.js                    # SharedArray com a massa de dados
│   ├── unique.js                  # geração de dados únicos
│   ├── metrics.js                 # métricas customizadas e thresholds por endpoint
│   └── requests/                  # uma função por request (módulos reutilizáveis)
│       ├── auth.js                # POST /auth/register, POST /auth/login
│       ├── catalog.js             # GET /products, GET /search/products, GET /products/:id/stock
│       ├── cart.js                # POST /cart/items
│       └── orders.js              # POST /orders, GET /orders
├── fixtures/
│   └── massa-de-dados.json        # termos de busca, categorias e produtos (productId/quantity)
└── reports/
    ├── relatorio-dashboard.html   # relatório HTML do Web Dashboard (execução completa)
    └── evidencias/                # prints usados na seção 4 deste README
```

---

## 3. Onde cada conceito foi aplicado

| Conceito | Onde está no código | Como foi aplicado |
|---|---|---|
| **Rampup e Rampdown (stages)** | `tests/ecommerce.test.js` → `options.scenarios.modelo_fechado.stages` (a partir da linha 25) e `modelo_aberto.stages` (a partir da linha 49) | No modelo fechado, os stages sobem de 0 a 10 VUs em 15 s (ramp up), mantêm 10 VUs por 30 s e descem a 0 em 10 s (ramp down). No modelo aberto, os stages fazem a mesma rampa sobre o **throughput** (1 → 20 → 1 iterações/s). |
| **Think Time (sleep)** | `tests/ecommerce.test.js` → função `pensar()` (linha 87), chamada entre as requests de `fluxoModeloFechado` | `pensar(0.5, 1.5)` faz `sleep` de 0,5 a 1,5 s para simular o tempo de pensamento do usuário. **Não** é usado no modelo aberto, onde o objetivo é manter a taxa. |
| **Checks** | `tests/ecommerce.test.js` → chamadas a `check()` em `setup`, `fluxoModeloFechado` e `fluxoModeloAberto` | Cada request valida o status esperado (ex.: `POST /auth/register retornou 201`, `GET /products retornou 200`). São validações mínimas, sem regra de negócio. |
| **Thresholds** | `tests/ecommerce.test.js` → `options.thresholds` (linha 64), montado por `thresholdsPorEndpoint()` em `helpers/metrics.js` (linha 39) | Para cada endpoint: `p(95) < 400` ms na métrica `*_duration` e `rate < 0.01` na métrica `*_failed` (SLO do enunciado). |
| **Geração dinâmica de dados únicos** | `helpers/unique.js` → `sufixoUnico()` e `gerarUsuario()`; usado em `fluxoModeloFechado` (linha 94) | O e-mail e o nome do usuário cadastrado combinam `exec.vu.idInTest` + `exec.vu.iterationInInstance` + `Date.now()`, então nunca se repetem entre VUs, iterações ou execuções. |
| **Reaproveitamento de dados de outra request** | `tests/ecommerce.test.js` → `const token = resLogin.json('token')` (linha 103) e `data.tokenAdmin` (linha 143) | O token devolvido pelo `POST /auth/login` é enviado no header `Authorization` do carrinho e dos pedidos. No modelo aberto, usa-se o token obtido no `setup`. |
| **Variáveis de ambiente** | `helpers/config.js` (`BASE_URL`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `SLO_LATENCIA_MS`) e `PERFIL` em `tests/ecommerce.test.js` (linha 13) | Lidas com `__ENV.NOME \|\| valorPadrao`: se a variável não for passada (`-e NOME=valor`), usa o padrão. |
| **Massa de dados externa com SharedArray (Data Driven)** | `fixtures/massa-de-dados.json` lido em `helpers/data.js` (`new SharedArray(...)`); consumido por `itemAleatorio()` nos fluxos | O JSON (termos de busca, categorias, produtos com `productId` e `quantity`) é lido uma única vez e compartilhado entre os VUs. Cada iteração sorteia uma posição com `Math.floor(Math.random() * length)`. |
| **Função `setup`** | `tests/ecommerce.test.js` → `export function setup()` (linha 77) | Executa **uma vez** antes da carga: faz login do admin, valida com `check` e retorna `{ tokenAdmin }`, recebido como parâmetro (`data`) pelo `fluxoModeloAberto`. |
| **Métricas customizadas** | `helpers/metrics.js` → classe `MetricasEndpoint` (linha 10) e objeto `m` (linha 27); alimentadas por `m.<endpoint>.registrar(res)` em `helpers/requests/*.js` | Para cada endpoint são criadas as quatro métricas vistas em aula: **Trend** (`*_duration`), **Counter** (`*_reqs`), **Rate** (`*_failed`) e **Gauge** (`*_last_body_length`). Aparecem no bloco CUSTOM do resumo e permitem comparar endpoint a endpoint. |
| **Modelo fechado** | `tests/ecommerce.test.js` → cenário `modelo_fechado` (linha 21), executor `ramping-vus`, função `fluxoModeloFechado` | Carga definida por **quantidade de usuários virtuais** (até 10). Cada VU espera a resposta antes da próxima request e usa think time. |
| **Modelo aberto** | `tests/ecommerce.test.js` → cenário `modelo_aberto` (linha 41), executor `ramping-arrival-rate`, função `fluxoModeloAberto` | Carga definida por **throughput** (iterações por segundo, até 20/s), independente do tempo de resposta e sem think time. `preAllocatedVUs: 40` e `maxVUs: 100` reservam os VUs necessários para sustentar a taxa. `startTime: '80s'` faz o cenário começar depois do fechado, para não misturar as cargas. |
| **Modularização** | `helpers/` e `helpers/requests/` | Cada request da API é uma função em um módulo próprio (`auth.js`, `catalog.js`, `cart.js`, `orders.js`), importada pelo teste. Configuração, dados, dados únicos e métricas também são módulos separados. |

---

## 4. Bônus: endpoints com lentidão ou erros acima do esperado

SLO do enunciado: **latência de até 400 ms** (p95) e **até 1% de erros**. No teste completo (cerca de 2 min 15 s), quatro
endpoints ficaram **fora do SLO**. A carga que expõe os problemas vem do **modelo aberto** (até 20 iterações/s), e a
identificação é feita com as **métricas customizadas por endpoint** (`*_duration` e `*_failed`) e com os **thresholds**.

| Endpoint | Problema | Evidência (métrica customizada) |
|---|---|---|
| `GET /search/products` | **Lentidão** | `get_search_duration`: média 1,45 s e **p95 = 2,01 s** (limite 400 ms) |
| `GET /products` | **Lentidão** | `get_products_duration`: média 625,61 ms e **p95 = 812,32 ms** (limite 400 ms) |
| `POST /orders` | **Erros** (HTTP 503, "Falha temporária ao processar a solicitação") | `post_orders_failed`: **52,30%** (34 de 65) (limite 1%) |
| `GET /orders` | **Erros** (HTTP 503 sob carga) | `get_orders_failed`: **25,19%** (229 de 909) (limite 1%) |

Os thresholds violados aparecem no final da execução:
`thresholds on metrics 'get_orders_failed, get_products_duration, get_search_duration, post_orders_failed' have been crossed`.

Endpoints **dentro do SLO**: `POST /auth/register` (p95 de 41,99 ms), `POST /auth/login` (49,19 ms),
`POST /cart/items` (5,03 ms) e `GET /products/:id/stock` (2,52 ms), todos com 0% de erros.

Resumo geral da execução: 3.897 requisições, 909 iterações, `http_req_failed` de 6,74% (263 de 3.897) e checks de
93,25% de sucesso (as falhas são os checks de `POST /orders` e `GET /orders`). O k6 registrou 18 `dropped_iterations`,
o que indica a API saturada durante o modelo aberto.

### Evidências

**Terminal: thresholds violados**

![Thresholds (1/3): get_orders_failed e get_products_duration](test/k6/reports/evidencias/Bloco_thresholds1.png)

![Thresholds (2/3): get_search_duration](test/k6/reports/evidencias/Bloco_thresholds2.png)

![Thresholds (3/3): post_orders_failed e início do TOTAL RESULTS](test/k6/reports/evidencias/Bloco_thresholds3.png)

**Terminal: métricas customizadas por endpoint (bloco CUSTOM)**

![Bloco CUSTOM com as métricas por endpoint](test/k6/reports/evidencias/Bloco_custom.png)

**Terminal: resumo da execução e mensagem final**

![Execução e mensagem final de thresholds violados](test/k6/reports/evidencias/Mensagem_final_de_erro.png)

**Relatório HTML (Web Dashboard)** em `test/k6/reports/relatorio-dashboard.html`

![Dashboard: HTTP, execução e rede](test/k6/reports/evidencias/http-execution-network.png)

### Observações
- Os valores variam com a máquina; o padrão (quais endpoints violam o SLO) se repete.
- Em `GET /products` e `GET /search/products` a lentidão aparece com concorrência: com poucos usuários a latência fica
  baixa (por isso o smoke test passa nos thresholds) e sobe quando a carga aumenta. Os erros 503 de `POST /orders` e
  `GET /orders` aparecem sob carga e, no caso de `POST /orders`, também em uso isolado.
- O k6 termina com código de saída diferente de zero por causa dos thresholds violados; isso é esperado neste cenário.
