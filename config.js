// Configuração do servidor de avisos (opcional). Com PUSH_API vazio o app funciona 100% sem avisos.
// Depois do deploy do worker, preencha:
//   PUSH_API:         endereço do worker, ex. 'https://ttrack-avisos.SEU-USUARIO.workers.dev'
//   VAPID_PUBLIC_KEY: a chave pública gerada por worker/scripts/gerar-chaves-vapid.mjs
window.TTRACK_CONFIG = {
  PUSH_API: '',
  VAPID_PUBLIC_KEY: '',
};
