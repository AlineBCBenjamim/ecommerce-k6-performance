import { SharedArray } from 'k6/data';

// Massa de dados externa (data driven test), lida em um SharedArray: o arquivo é lido e
// interpretado UMA vez (dentro da função) e o resultado é compartilhado entre os VUs,
// economizando memória. O caminho de open() é relativo a este arquivo (helpers/).
const ARQUIVO = '../fixtures/massa-de-dados.json';

export const termosBusca = new SharedArray('termosBusca', () => JSON.parse(open(ARQUIVO)).termosBusca);
export const categorias = new SharedArray('categorias', () => JSON.parse(open(ARQUIVO)).categorias);
export const produtos = new SharedArray('produtos', () => JSON.parse(open(ARQUIVO)).produtos);

// Escolhe uma posição aleatória do array (mesma lógica vista em aula: Math.floor(Math.random() * length))
export function itemAleatorio(lista) {
  return lista[Math.floor(Math.random() * lista.length)];
}
