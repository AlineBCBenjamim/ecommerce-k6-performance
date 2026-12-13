import exec from 'k6/execution';

// Dados únicos: id do VU + iteração + timestamp (mesma abordagem da aula).
// Garante que e-mails/nomes não se repitam entre VUs, iterações e execuções.
export function sufixoUnico() {
  return `${exec.vu.idInTest}_${exec.vu.iterationInInstance}_${Date.now()}`;
}

export function gerarUsuario() {
  const sufixo = sufixoUnico();
  return {
    name: `Usuario ${sufixo}`,
    email: `usuario_${sufixo}@teste.local`,
    password: '123456',
  };
}
