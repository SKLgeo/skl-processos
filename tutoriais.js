// SKL Processos — Tutoriais (passo a passo de cada tela).
(() => {
  "use strict";
  const P = window.SKLProc; const { esc } = P;
  const T = [
    { t: "Primeiro: o programa só funciona se for alimentado", p: [
      "O sistema é uma ferramenta de gestão e acompanhamento. Ele não faz o processo andar sozinho: mostra o que precisa ser feito, por quem e quando.",
      "Regra de ouro: toda vez que algo acontecer (protocolou, voltou exigência, cliente mandou documento, confrontante assinou), registre no processo. Leva segundos.",
      "O programa não guarda arquivos. Plantas, DWG, matrículas e memoriais continuam nas pastas do seu computador; aqui fica onde cada coisa está.",
    ] },
    { t: "Hoje", p: [
      "É a primeira tela. Mostra o que precisa de atenção nos próximos 7 dias, as exigências abertas, a agenda, licenças vencendo e os processos parados.",
      "Cada pendência mostra QUEM PRECISA AGIR (cliente, cartório, órgão, confrontante…) e QUEM ACOMPANHA no escritório.",
      "Marque \"Só o que eu acompanho\" para ver só as suas. Toque em um item para abrir o processo.",
    ] },
    { t: "Abrir um processo novo", p: [
      "Processos → + Novo processo. Escreva o título, escolha o cliente e o imóvel (ou cadastre na hora pelas opções \"+ Cadastrar…\").",
      "Escolha o modelo do primeiro serviço (ex.: Georreferenciamento rural, CAR, PRAD). As etapas do modelo são copiadas para o serviço e você pode ajustar.",
      "O código (ano-número) é automático. Em \"Pasta do processo\" escreva o nome da pasta onde ficam os arquivos dele.",
      "Um processo pode ter vários serviços (ex.: georreferenciamento + desmembramento + CAR): use \"+ Serviço\" na ficha.",
    ] },
    { t: "Ficha do processo", p: [
      "Serviços e etapas: mude a situação de cada etapa e marque o checklist. Etapa que não faz parte do contrato vira \"Não se aplica\".",
      "Pendências: o que falta, quem age, quem acompanha e quando conferir de novo. \"✓ Resolver\" fecha; \"Adiar\" muda a data de conferir e pode anotar o motivo.",
      "Protocolos e exigências: cada protocolo (cartório, SIGEF, INTERMAT, prefeitura, órgão ambiental) com número, data, validade e as exigências que voltaram.",
      "Confrontantes e assinaturas: quem precisa assinar e a situação (pendente, assinou, recusou, notificar pelo cartório).",
      "Documentos: versões de planta, memorial, ART… Versão protocolada fica travada: para mudar, crie \"nova versão\".",
      "Histórico: tudo que mudou fica registrado sozinho (quem, quando, o quê). Use \"Anotar\" para ligações e conversas.",
    ] },
    { t: "Pasta do processo", p: [
      "Configurações → Este computador → Pasta raiz: escolha a pasta onde ficam as pastas dos processos (ex.: G:\\Meu Drive\\PROCESSOS).",
      "Na ficha, o botão 📁 Pasta do processo abre a pasta no Explorer. Cada computador configura a sua pasta raiz uma vez.",
      "Pelo celular ou navegador o botão não abre pastas (o celular não enxerga o seu computador); o caminho aparece só para consulta.",
    ] },
    { t: "Imóveis e matrículas", p: [
      "Imóveis guardam o que é permanente: matrículas, proprietários, CCIR/CAR/SIGEF (rural) ou inscrição, quadra e lote (urbano).",
      "Origem e destino das áreas: registre de qual matrícula saiu cada área (desmembramento), quais se juntaram (remembramento/unificação) ou a retificação. Sem matrícula nova ainda? Deixe em branco e escreva o nome da área (Área 01, Remanescente).",
      "Quando o cliente voltar anos depois, a ficha do imóvel mostra todos os processos e o histórico.",
    ] },
    { t: "Agenda", p: [
      "Junta compromissos (campo, cartório, reunião) com tudo que tem data: conferir pendência, prazos, exigências, etapas, vencimentos de licença e parcelas.",
      "Itens atrasados aparecem no topo. \"+ Compromisso\" agenda campo ou visita.",
    ] },
    { t: "Financeiro", p: [
      "Parcelas a receber por marco do serviço (entrada, entrega da planta, certificação). \"✓ Recebi\" registra a data, o valor e a conta.",
      "Custas: o que foi pago no processo (prenotação, ART, taxa do órgão, deslocamento). Se o escritório adiantou e vai cobrar do cliente, fica \"a cobrar\" até marcar \"✓ Reembolsado\".",
      "Notas emitidas: só o registro (número, data, valor). A nota continua sendo emitida no sistema da prefeitura ou pelo contador.",
    ] },
    { t: "Busca", p: [ "O campo de busca no topo (ou Ctrl+K) acha processo, imóvel, pessoa, matrícula e protocolo. Ignora acento e aceita erro de digitação." ] },
    { t: "Equipe e acessos", p: [
      "Configurações → Equipe → + Criar acesso. Preencha nome, e-mail, tipo de acesso e uma senha inicial.",
      "Use o e-mail de verdade da pessoa: é com ele que ela entra e é para ele que vai o e-mail do dia (quando o setor não tem e-mail próprio).",
      "Tipos: Administrador (tudo), Técnico (processos, sem financeiro), Financeiro (financeiro e custas), Consulta (só vê).",
      "Quem esquecer a senha usa \"Esqueci minha senha\" na tela de entrada. O administrador também pode usar \"nova senha\" na lista da equipe.",
      "Tudo que um computador altera aparece nos outros na hora (bolinha verde no topo = conectado).",
    ] },
    { t: "Avisos no celular", p: [
      "Ligue os avisos em cada aparelho que você usa: Configurações → Avisos → \"Ativar avisos neste aparelho\" e permita as notificações. Depois toque em \"Enviar um aviso de teste\": em até 1 minuto o alerta aparece.",
      "No iPhone, primeiro adicione o link à tela de início (Safari → Compartilhar → Adicionar à Tela de Início) e abra o sistema por esse ícone.",
      "Ao cadastrar uma pendência, compromisso, exigência, etapa, parcela ou vencimento de licença, use o campo \"Avisar no celular\" para escolher quando ser avisado e o horário.",
      "O alerta vai para quem é responsável pelo item. Os avisos também ficam no sino 🔔 do topo.",
      "Item resolvido ou cancelado não avisa mais. O aviso de vencimento de licença continua valendo mesmo com o serviço concluído.",
    ] },
    { t: "E-mail do dia e setores", p: [
      "Todo dia útil às 7h sai um e-mail por setor com o que cada pessoa tem para o dia: pendências, compromissos, exigências, etapas e vencimentos.",
      "Configurações → Avisos → Setores → + Setor. Dê o nome (ex.: Geo, Ambiental, Financeiro) e marque as pessoas do setor.",
      "Setor com e-mail próprio (ex.: geo@seuescritorio.com.br) recebe uma vez só nesse endereço. Sem e-mail próprio, cada pessoa do setor recebe o resumo no e-mail com que entra no sistema.",
      "Marque \"Financeiro\" no setor que deve receber também as parcelas a receber.",
      "Em \"E-mail para respostas\" coloque o e-mail do escritório: quem responder o resumo fala com ele.",
      "\"Ver o resumo de hoje\" mostra o que vai sair. \"Enviar o resumo de hoje para um e-mail de teste\" manda para o e-mail que você escolher.",
      "Se o primeiro e-mail cair no spam, marque \"Não é spam\" e adicione o remetente aos contatos.",
    ] },
    { t: "Ligar e desligar funções", p: [
      "Configurações → Funções (só o administrador): cada função extra tem uma caixa. Desmarcou, ela some da tela de todo mundo no escritório; marcou de novo, volta com os dados que já tinha.",
      "Funções: portal do cliente, parcelas no portal, documentos do cliente, cobrar pelo WhatsApp, orçamentos, recibo, mapa, renovação de licenças, indicadores, importar planilha, agenda no celular e baixa pelo extrato.",
    ] },
    { t: "Documentos do cliente", p: [
      "Cada modelo de etapas tem a lista do que pedir ao cliente (Configurações → Modelos de etapas → \"Documentos que o cliente envia\", um por linha). Ao abrir o serviço, a lista vem junto.",
      "No serviço, abra \"📎 Documentos do cliente\" e marque o que chegou. \"💬 Pedir os que faltam\" abre o WhatsApp do cliente com a lista pronta.",
    ] },
    { t: "Cobrar pelo WhatsApp", p: [
      "Em uma pendência em que o cliente (ou cartório, confrontante…) precisa agir, toque em \"💬 Cobrar\": a mensagem vem pronta, você ajusta e envia pelo WhatsApp.",
      "A cobrança fica anotada no histórico do processo e a data de conferir pode ser adiada no mesmo passo.",
    ] },
    { t: "Portal do cliente", p: [
      "Na ficha da pessoa, \"🌐 Portal do cliente\" → \"Gerar link do portal\". O cliente abre o link no celular, sem senha, e vê os processos dele: etapas, o que falta enviar, protocolos, vencimentos e (se ligado) as parcelas.",
      "Depois de gerar, \"💬 Mandar pelo WhatsApp\" envia o link. Gerar um link novo cancela o anterior; \"cancelar\" corta o acesso na hora.",
      "O portal só mostra o que é do próprio cliente: nada de valores de outros clientes, anotações internas ou nomes da equipe.",
    ] },
    { t: "Orçamentos", p: [
      "Orçamentos → + Novo orçamento: cliente (cadastrado ou novo), imóvel, serviços (escolha o modelo para puxar as etapas), valores, parcelas, prazo e validade.",
      "\"📄 PDF\" gera a proposta com a marca do escritório. \"💬 Enviar\" manda pelo WhatsApp e marca como enviado.",
      "A mensagem do WhatsApp leva um link: o cliente abre sem senha, vê os itens e aprova, pede ajuste ou recusa. A equipe recebe o aviso e a resposta aparece embaixo do orçamento, com nome, data e hora.",
      "Mudou o orçamento depois que o cliente aprovou? O sistema avisa que a aprovação não vale mais para o valor novo: mande o link de novo.",
      "\"🔗 link\" copia o link para mandar por outro lugar ou cancela todos. Não quer usar? Configurações → Funções → Aprovar orçamento pelo link.",
      "Cliente aceitou? \"✓ Aceito\" cria o cliente (se novo), o processo, os serviços com as etapas e as parcelas a receber, tudo de uma vez.",
    ] },
    { t: "Recibo", p: [ "Financeiro → A receber: na parcela recebida, \"🧾 recibo\" gera o recibo com o valor por extenso e a marca do escritório, pronto para imprimir ou salvar em PDF." ] },
    { t: "Mapa e perímetro (KML)", p: [
      "Na ficha do imóvel, \"📍 Localização e perímetro\": importe o KML ou KMZ (Google Earth, GPS, SIGEF) ou marque o ponto no mapa. A área do arquivo aparece para conferir.",
      "Menu Mapa: todos os imóveis com cor pela situação do processo. Toque no imóvel para abrir a ficha; \"Ir pelo Google Maps\" leva até lá.",
    ] },
    { t: "Renovação de licenças", p: [
      "No serviço com vencimento (licença, outorga, CAR…), em Editar serviço marque \"Abrir sozinho o processo de renovação antes de vencer\" e quantos dias antes. No dia, o sistema cria o processo de renovação e avisa no sino.",
    ] },
    { t: "Indicadores", p: [
      "Quanto cada órgão e cartório demora de verdade (do protocolo até a resposta), tempo por tipo de serviço, etapas que mais atrasam, processos parados, números da equipe e (para quem vê o financeiro) quanto entra por tipo de serviço.",
      "A conta usa o que está registrado: protocolo com data e situação em dia deixa o número certo.",
    ] },
    { t: "Importar planilha", p: [
      "Configurações → Importar planilha: escolha o Excel ou CSV que o escritório já usa (ou baixe o modelo). O sistema reconhece as colunas pelo nome; confira, veja a prévia e importe.",
      "Cliente com o mesmo CPF/CNPJ (ou nome) e imóvel com o mesmo nome no mesmo município não são duplicados.",
    ] },
    { t: "Agenda no celular", p: [
      "Agenda → \"📅 Agenda no celular\": gere o seu link e toque em Google Agenda ou iPhone. Compromissos, dias de conferir pendência, prazos de exigência e vencimentos aparecem na agenda do celular e se atualizam sozinhos.",
      "O link é pessoal. Cancelar o link faz a agenda parar de receber na hora.",
    ] },
    { t: "Baixa pelo extrato do banco", p: [
      "Financeiro → \"🏦 Extrato do banco\": baixe o extrato em OFX ou CSV no internet banking e escolha o arquivo. O arquivo é lido no próprio aparelho.",
      "Cada entrada aparece com a parcela que bate (valor + nome do cliente). Confira, escolha a conta e confirme. A mesma linha nunca é lançada duas vezes.",
    ] },
    { s: ["impressao3d"], t: "Valores e preços (comece por aqui)", p: [
      "Financeiro → Valores e preços: energia, filamento, impressora, mão de obra, imposto, lucro e a taxa de cada canal de venda. São esses números que formam o preço de todas as peças.",
      "Energia: use a conta de luz (total pago ÷ kWh) ou toque em Buscar na ANEEL e some os impostos.",
      "Mudou algum valor? Digite o novo e veja ao lado quanto era e quanto fica cada peça. Só vale depois de Salvar. Orçamento já enviado não muda.",
      "Reajuste rápido: aumenta ou baixa materiais, mão de obra ou preços fixados em uma porcentagem.",
      "Se aparecer o aviso do site, toque em Atualizar o site para levar os preços novos à loja. Ver histórico mostra quem mudou o quê.",
    ] },
    { s: ["impressao3d"], t: "Cadastrar uma peça", p: [
      "Peças 3D → + Peça. Solte o arquivo já fatiado (.3mf ou .gcode): peso, tempo e material entram sozinhos. O STL não serve, porque não tem peso nem tempo.",
      "Diga quantas peças saem daquela impressão. O sistema divide.",
      "Escolha a bobina do estoque para dar baixa sozinho, ou só o material para calcular o preço.",
      "Ao lado aparecem o custo real e o preço em cada canal. Para travar um preço, escreva em 📌 Fixar preço.",
      "Fotos: até 5 por produto. A primeira é a capa. Elas aparecem na loja quando o site estiver ligado.",
      "Para mostrar no site é preciso confirmar a licença: modelo próprio ou licença que permite vender.",
    ] },
    { s: ["impressao3d"], t: "Filamentos", p: [
      "+ Bobina (escolher da lista): marca, material, linha e cor vêm de uma lista pública, com o peso do carretel quando existir. Falta só o preço que você pagou.",
      "Pesar: ponha a bobina na balança com o carretel. O sistema desconta o carretel e corrige quanto resta.",
      "Cada impressão pronta ou com falha tira o filamento gasto. Quando chega ao mínimo, a bobina vai para Hora de comprar.",
    ] },
    { s: ["impressao3d"], t: "Produção", p: [
      "No pedido, aba Impressões: um toque manda todas as peças do orçamento para a fila, já com a data de entrega em dias úteis.",
      "Iniciar escolhe a impressora. Pronta dá baixa no filamento e soma as horas. Falhou registra quanto se perdeu e o motivo.",
      "Errou? Desfazer devolve o filamento e as horas.",
      "Impressoras avisa a manutenção pelas horas de uso. Depois de fazer, toque em ✓ Fiz a manutenção.",
    ] },
    { s: ["calhas","planejados","eventos","refrigeracao"], t: "Preços e orçamento calculado", p: [
      "Preços: cadastre materiais e mão de obra com custo e preço; em Produtos (fórmulas) junte os itens de cada produto (por medida ou fixo).",
      "Orçamentos → + Orçamento: escolha o produto e digite a medida; o sistema soma, mostra custo e lucro (só para a equipe). \"+ Linha\" para outro produto.",
      "Para ajustar uma linha, escreva o valor final dela. Depois: PDF, Enviar e ✓ Aceito (vira pedido/atendimento).",
    ] },
    { s: ["eventos"], t: "Peças de aluguel livres na data", p: [
      "Preços → Peças de aluguel → \"Ver livres em\": escolha a data do evento e veja quantas peças sobram.",
      "Peça em orçamento enviado ainda não está separada: vale o primeiro cliente que aceitar.",
    ] },
    { s: ["eventos"], t: "Ficha do evento e checklist", p: [
      "No evento, aba 🎉 Evento: Editar ficha (data, convidados, locais, contatos e equipe).",
      "Checklist → Aplicar modelo: as tarefas entram com prazo em dias antes do evento. \"Mudar data\" leva os prazos junto.",
      "Painel de eventos: próximos eventos, tarefas atrasadas, eventos sem checklist e o calendário.",
    ] },
    { s: ["eventos"], t: "Roteiro do dia e modo execução", p: [
      "Aba 🕒 Roteiro → Aplicar modelo e ajuste horário, local, responsável, fornecedor e música de cada item. \"Só para a equipe\" não sai na versão dos fornecedores.",
      "🖨️ Imprimir: versão da equipe, dos fornecedores, de um fornecedor ou de uma pessoa.",
      "No dia: ▶ Modo execução mostra agora e próximo; Começar, Concluído, Atrasar (com os seguintes) e Anotar.",
    ] },
    { s: ["refrigeracao"], t: "Equipamentos e manutenção", p: [
      "Equipamentos → + Equipamento: cliente, ambiente, tipo, BTUs, fluido, série, garantia e \"manutenção a cada (meses)\". A próxima data é calculada.",
      "Os números do topo filtram: manutenção vencida, vence em 30 dias, na garantia. \"+ Atendimento\" abre a preventiva com o cliente.",
      "Aparelho trocado ou retirado: Situação \"Removido / trocado\" (o histórico fica).",
    ] },
    { s: ["refrigeracao"], t: "Registrar serviço e relatório técnico", p: [
      "No atendimento, aba ❄️ Equipamentos → 🔧 Registrar serviço: medições, checklist, defeito, solução e peças. A próxima manutenção é recalculada.",
      "🖨️ Relatório técnico: o atendimento com medições e assinaturas. 🖨️ Plano de manutenção: inventário e rotina, de apoio ao PMOC.",
      "O relatório não substitui laudo nem ART/TRT; o PMOC final é do responsável técnico habilitado (Lei 13.589/2018).",
    ] },
  ];
  function render(el) {
    const seg = P.segmentoDe ? P.segmentoDe(P.estado.escritorio) : "";
    const lista = T.filter((x) => !x.s || x.s.includes(seg));
    el.innerHTML = `<div class="cartao"><p class="ajuda">Passo a passo rápido de cada parte do sistema. Suporte: contato@sklgeosolucoes.com.br · (66) 99273-7646.</p></div>
      ${lista.map((x, i) => `<details class="cartao tutorial" ${i === 0 ? "open" : ""}><summary>${esc(x.t)}</summary><ol>${x.p.map((l) => `<li>${esc(l)}</li>`).join("")}</ol></details>`).join("")}`;
  }
  P.pagina("tutoriais", { titulo: "Tutoriais", render });
})();
