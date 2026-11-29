// Configuração do servidor de avisos (opcional). Com PUSH_API vazio o app funciona 100% sem avisos.
// Depois do deploy do worker, preencha:
//   PUSH_API:         endereço do worker, ex. 'https://ttrack-avisos.SEU-USUARIO.workers.dev'
//   VAPID_PUBLIC_KEY: a chave pública gerada por worker/scripts/gerar-chaves-vapid.mjs
window.TTRACK_CONFIG = {
  PUSH_API: 'https://ttrack-avisos.ttrack-app.workers.dev',
  VAPID_PUBLIC_KEY: 'BIit_7Le4hg_Iu-fTzzMqSRaphZ8LSiLgQempIKKLT2Go3anScgdcoGH-ApX1ASTVicIu6RymI9jmbLZh3j4Yw8',
};
