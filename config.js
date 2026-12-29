// Onde ficam os dados. Padrão = nuvem da SKL. Para um cliente com servidor próprio (domínio dele ou rede do
// escritório), o instalador dele troca só este arquivo: o resto do programa é igual.
// A chave abaixo é a pública (anon) — segura para ir no programa. NUNCA colocar a service_role aqui.
window.SKL_PROC_CONFIG = {
  nome: "SKL Processos e Gestão",
  visual: "novo", // temas Dia e Noite + ícones (tema/); cliente só recebe se o json dele pedir
  link: "https://sklgeo.github.io/skl-processos/", // endereço do sistema na internet (celular / "Esqueci minha senha")
  // Link de demonstração: a escolha mostra um cartão por sistema, nesta ordem (segmento de cada escritório = config.segmento no banco).
  // A versão própria de um cliente (gerar_cliente.js) não leva isto: abre direto no escritório dele.
  vitrine: [ "agrimensura", "calhas", "planejados", "eventos", "refrigeracao", "impressao3d", "academia" ],
  entrada: {
    texto: "Gestão de processos, equipes, agenda, orçamentos e financeiro, com a marca da sua empresa.",
    lista: [ "Agrimensura e meio ambiente: processos, protocolos e licenças", "Calhas, móveis planejados e eventos: orçamento calculado pelos seus preços",
      "Refrigeração e ar-condicionado: equipamentos, manutenção preventiva e relatório técnico",
      "Impressão 3D: preço por peça, produção, filamentos e produtos com foto",
      "Academias e estúdios: alunos, treinos, aulas, avaliações e app do aluno",
      "Agenda, equipe, avisos e financeiro no mesmo lugar" ],
  },
  supabase_url: "https://xigwlofqkmiibzbongkn.supabase.co",
  supabase_anon_key: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InhpZ3dsb2Zxa21paWJ6Ym9uZ2tuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODg0NzM3NzQsImV4cCI6MjEwNDA0OTc3NH0.USYZqjxQKZxV0Cj5ThaNirNuctJxMfXC6kPqPYK9fgc",
};
