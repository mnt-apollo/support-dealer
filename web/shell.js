// Barra lateral do Dealer. Um arquivo só, copiado igual nos quatro apps (Office, Lucro, Tracking, Financeiro):
// mudou aqui, copie o shell.js e o shell.css para os outros três.
//
// O menu vem do Office (o mesmo para a pessoa em qualquer app): cada app pergunta no endereço de data-eu.
// No Office (data-manual) a página chama DealerSide.render(dados) a cada mudança.
//
// dados = { active, nav: [{ id, name, url, badge, children: [{ id, name, url, badge, pulse, children: [...] }] }],
//           me: { name, email, owner, avatar }, theme: função que troca o tema, profile: função que abre o perfil,
//           acts: [{ name, icon, run }], legacy: { name, open }, slots: { idDoItem: elemento } }
//
// VERSÃO: o sistema inteiro tem uma versão só, a lista VERSOES abaixo. Toda mudança publicada em qualquer um dos
// quatro apps entra aqui no topo, em uma linha curta, e este arquivo é copiado de novo para os quatro.
(function () {
  var tag = document.currentScript;
  var OFFICE = 'https://app.apolloentity.com/';
  var MKT = 'https://marketing.apolloentity.com/';
  var FIN = 'https://financeiro.apolloentity.com/';
  // Usado só se o app não conseguir perguntar ao Office.
  // Uma linha curta por versão: o quê, sem explicar.
  var VERSOES = [
    { v: 'v6.64', date: '28/12/2026', nota: 'Suporte ganha sub-abas: Todas as lojas e Apollo Blades' },
    { v: 'v6.63', date: '24/12/2026', nota: 'Support passa a se chamar Suporte e fica logo abaixo do Operacional na barra lateral' },
    { v: 'v6.62', date: '24/12/2026', nota: 'Nova página Support na barra lateral (support.apolloentity.com)' },
    { v: 'v6.61', date: '24/12/2026', nota: 'Atividades: a data "Desde" fica no lado direito do card' },
    { v: 'v6.60', date: '19/12/2026', nota: 'Versão para celular nas quatro áreas' },
    { v: 'v6.59', date: '18/12/2026', nota: 'Menu da conta igual em todos os apps: Meu perfil, Tema, Notificações e Sair; Configuração só para administradores' },
    { v: 'v6.58', date: '18/12/2026', nota: 'Operacional: toda página nova aparece sozinha nos acessos, aberta só para administradores' },
    { v: 'v6.57', date: '17/12/2026', nota: 'Operacional: página Suporte entra na liberação por página (aberta para administradores)' },
    { v: 'v6.56', date: '17/12/2026', nota: 'Tudo o que for criado nasce aberto para os administradores e fechado para os outros, até ser liberado' },
    { v: 'v6.55', date: '17/12/2026', nota: 'Registro de acessos sai do menu; os acessos de todos os apps passam a ser gravados num registro central, sem tela' },
    { v: 'v6.54', date: '16/12/2026', nota: 'Operacional: cada página precisa da própria liberação, mesmo para quem tem o Operacional' },
    { v: 'v6.53', date: '16/12/2026', nota: 'Operacional: acesso liberado página a página; página sem acesso fica apagada, com cadeado' },
    { v: 'v6.52', date: '16/12/2026', nota: 'Financeiro: Registro de acessos (quem abriu, o quê e quando); testes com uma conta de cada função' },
    { v: 'v6.51', date: '16/12/2026', nota: 'Espaço sem acesso não aparece no menu, nem com cadeado' },
    { v: 'v6.50', date: '16/12/2026', nota: 'Segurança: tarefas e avisos com números do Financeiro, Marketing ou Operacional só para quem abre o espaço' },
    { v: 'v6.49', date: '16/12/2026', nota: 'Segurança: automações só usam números dos espaços que a pessoa abre; rotas de administração do Tracking só para administradores' },
    { v: 'v6.48', date: '16/12/2026', nota: 'Convite manda e-mail para a pessoa convidada' },
    { v: 'v6.47', date: '11/12/2026', nota: 'Automações: passam a ler o Operacional (troca de plano da Shopify e quota da 17TRACK de cada loja)' },
    { v: 'v6.46', date: '06/12/2026', nota: 'Remover e rebaixar administradores' },
    { v: 'v6.45', date: '06/12/2026', nota: 'Canais desativados; menu no estilo Linear' },
    { v: 'v6.44', date: '06/12/2026', nota: 'Configuração simples: Pessoas e Espaços com Compartilhar' },
    { v: 'v6.43', date: '06/12/2026', nota: 'Funções, convite, espaços sigilosos e cadeado; uso de IA por mês' },
    { v: 'v6.42', date: '05/12/2026', nota: 'Operacional em ops.apolloentity.com' },
    { v: 'v6.41', date: '05/12/2026', nota: 'Operacional no menu' },
    { v: 'v6.40', date: '03/12/2026', nota: 'Atividades: as concluídas (privadas e públicas) ficam juntas no fim, abaixo das públicas' },
    { v: 'v6.39', date: '03/12/2026', nota: 'Tracking: visual suave' },
    { v: 'v6.38', date: '02/12/2026', nota: 'Tracking: temperatura do dia (Norway Field)' },
    { v: 'v6.37', date: '30/11/2026', nota: 'Fim da Black Friday: saiu o banner do faturamento ao vivo da barra' },
    { v: 'v6.36', date: '27/11/2026', nota: 'Atividades: seções Privadas e Públicas (sem a etiqueta em cada card) e alça para arrastar as tarefas para cima ou para baixo' },
    { v: 'v6.35', date: '26/11/2026', nota: 'Black Friday: banner no topo da barra com o faturamento de hoje de todas as lojas, ao vivo, só em 27/11 (Brasília); foguetes ao bater a meta de $50 mil' },
    { v: 'v6.34', date: '26/11/2026', nota: 'Atividades: setas ao lado do dia para ir a ontem, amanhã e aos outros dias' },
    { v: 'v6.33', date: '26/11/2026', nota: 'Celular: Início com os cartões um embaixo do outro e os títulos das atividades inteiros' },
    { v: 'v6.32', date: '26/11/2026', nota: 'Celular: janelas das Atividades em tela cheia, por cima das barras, com X sempre visível e campos que cabem na tela' },
    { v: 'v6.31', date: '26/11/2026', nota: 'Notificações no celular: 10 min antes das atividades com horário, atividade pública para você (5 min depois), automações e resumo do dia às 8h' },
    { v: 'v6.30', date: '26/11/2026', nota: 'Atividades: horário opcional (começo e fim) nos cards, para reuniões; vale também nas rotinas' },
    { v: 'v6.29', date: '26/11/2026', nota: 'Atividades: botão Transformar em rotina no card de uma tarefa que já existe' },
    { v: 'v6.28', date: '26/11/2026', nota: 'Rotinas como atividades normais: concluir, abrir, arrastar e excluir em qualquer dia; se não for concluída, só a mais nova fica' },
    { v: 'v6.27', date: '26/11/2026', nota: 'Rotinas: no card de nova tarefa, Criar rotina repete a tarefa semanalmente (nos dias escolhidos) ou mensalmente, até uma data ou para sempre' },
    { v: 'v6.26', date: '26/11/2026', nota: 'Kanban: arraste os cartões para reordenar dentro da coluna (ou soltar num lugar exato de outra)' },
    { v: 'v6.25', date: '26/11/2026', nota: 'Atividades em kanban (A fazer, Fazendo, Feito), com botão para trocar entre lista e kanban' },
    { v: 'v6.24', date: '25/11/2026', nota: 'Atividades públicas em azul-claro, vários responsáveis por tarefa, lojas iguais às do Financeiro e Automações sem os exemplos' },
    { v: 'v6.23', date: '25/11/2026', nota: 'Automações com os números do Marketing (lucro por loja e por produto) e do próprio Office' },
    { v: 'v6.22', date: '25/11/2026', nota: 'Automações com acesso a todos os números do Financeiro (DRE, metas, caixa, Wiio, Flow, estoque, falhas)' },
    { v: 'v6.21', date: '25/11/2026', nota: 'Automações: corrigido o erro da IA ao montar a regra; Financeiro libera a leitura do estoque' },
    { v: 'v6.20', date: '25/11/2026', nota: 'Automações nas Atividades: descreva o que quer e a IA monta a regra (estoque mínimo do Financeiro e horários)' },
    { v: 'v6.19', date: '25/11/2026', nota: 'Agentes de IA traduzem para o idioma da loja de destino ao transferir' },
    { v: 'v6.18', date: '25/11/2026', nota: 'Kayse como loja só de leitura para os Agentes de IA' },
    { v: 'v6.17', date: '24/11/2026', nota: 'Atividades: concluída fica no fim do dia programado e, no dia seguinte, no dia em que foi feita' },
    { v: 'v6.16', date: '24/11/2026', nota: 'Atividades em lista (públicas e privadas) com calendário; versão no pé da barra' },
    { v: 'v6.15', date: '24/11/2026', nota: 'Marketing: loja escolhida pela migalha' },
    { v: 'v6.14', date: '24/11/2026', nota: 'Marketing atualiza sozinho; custo de produto do Financeiro' },
    { v: 'v6.13', date: '24/11/2026', nota: 'Sem DRE mensal; barra igual em todos os apps, também no celular' },
    { v: 'v6.12', date: '17/11/2026', nota: 'The Velso no lugar da Le Norway' },
    { v: 'v6.11', date: '16/11/2026', nota: 'Troca de loja sem recarregar' },
    { v: 'v6.10', date: '16/11/2026', nota: 'Menu começa fechado' },
    { v: 'v6.9', date: '16/11/2026', nota: 'Lojas do DRE diário fechadas' },
    { v: 'v6.8', date: '16/11/2026', nota: 'Lojas do Marketing em nova ordem' },
    { v: 'v6.7', date: '16/11/2026', nota: 'Início com atividades; menu da conta revisto' },
    { v: 'v6.6', date: '16/11/2026', nota: 'Seta nos itens com subníveis; 3D oculto' },
    { v: 'v6.5', date: '16/11/2026', nota: 'Marketing por loja no menu' },
    { v: 'v6.4', date: '16/11/2026', nota: 'Espaços ficam abertos se a pessoa quiser' },
    { v: 'v6.3', date: '16/11/2026', nota: 'Conta no canto superior direito' },
    { v: 'v6.2', date: '16/11/2026', nota: 'Menu: canais e espaços' },
    { v: 'v6.1', date: '16/11/2026', nota: 'Visual único no conteúdo' },
    { v: 'v6.0', date: '16/11/2026', nota: 'Sistema unificado, versão única' }
  ];
  var PADRAO = {
    nav: [
      { id: 'home', name: 'Início', icon: 'home', url: OFFICE },
      { id: 'tasks', name: 'Quadro de atividades', icon: 'board', url: OFFICE + '#tasks' },
      { id: 'loja', name: 'Agentes de IA', icon: 'sparkle', section: 'Espaços', url: OFFICE + '#loja', children: [] },
      { id: 'marketing', name: 'Marketing', icon: 'chart', section: 'Espaços', url: MKT },
      { id: 'financeiro', name: 'Financeiro', icon: 'wallet', section: 'Espaços', url: FIN, children: [
        { id: 'dre', name: 'DRE diário', url: FIN },
        { id: 'fluxo', name: 'Fluxo de caixa', url: FIN + 'fluxo.html' }] }
    ]
  };
  // Ícones: só nas áreas (nível 1) e nos controles do rodapé.
  var IC = {
    home: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z',
    board: 'M4 4h5v16H4zM10 4h5v10h-5zM16 4h4v7h-4z',
    chat: 'M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z',
    sparkle: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z',
    chart: 'M4 20V11M10 20V4M16 20v-6M21 20H3',
    box: 'M3.5 7.5 12 3l8.5 4.5v9L12 21l-8.5-4.5zM3.5 7.5 12 12l8.5-4.5M12 12v9',
    wallet: 'M4 7h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4zM4 7V5h12M16 13.5h1',
    cube: 'M12 2.5 20.5 7v10L12 21.5 3.5 17V7zM3.5 7 12 11.5 20.5 7M12 11.5v10',
    gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.8 1.2V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-2.8-1.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0-1.2-2.8H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.2-2.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 2.8-1.2V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 2.8 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0 1.2 2.8h.1a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
    moon: 'M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z',
    user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 20a8 8 0 0 1 16 0',
    bell: 'M6 16V11a6 6 0 1 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0',
    exit: 'M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10',
    lock: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3'
  };
  function icone(n, t) {
    return '<svg viewBox="0 0 24 24" width="' + t + '" height="' + t + '" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + IC[n] + '"/></svg>';
  }

  // Tema: a escolha (claro, escuro ou automático) fica num cookie do domínio da empresa, lido por todos os apps.
  var midia = window.matchMedia ? matchMedia('(prefers-color-scheme: dark)') : { matches: false };
  var tema = {
    ler: function () { var m = /(?:^|; )dealer_tema=(claro|escuro|auto)/.exec(document.cookie); return m ? m[1] : null; },
    gravar: function (v) { gravarCookie('dealer_tema', v); },
    // true = escuro. null = a pessoa ainda não escolheu.
    escuro: function () { var v = tema.ler(); return v === null ? null : v === 'auto' ? midia.matches : v === 'escuro'; }
  };
  function gravarCookie(nome, valor, sessao) {
    var base = nome + '=' + valor + '; Path=/' + (sessao ? '' : '; Max-Age=31536000') + '; SameSite=Lax';
    document.cookie = base;
    if (/(^|\.)apolloentity\.com$/.test(location.hostname)) document.cookie = base + '; Domain=apolloentity.com; Secure';
  }
  function lerCookie(nome) { var m = new RegExp('(?:^|; )' + nome + '=([^;]*)').exec(document.cookie); return m ? m[1] : null; }
  // Sublistas que só um app conhece (as lojas do DRE diário): o app dono guarda os nomes num cookie do domínio,
  // e todos os apps mostram a mesma lista, sem esperar os números carregarem.
  var subs = {
    ler: function (id) {
      try { var v = lerCookie('dealer_sub_' + id); return v ? JSON.parse(decodeURIComponent(v)) : null; } catch (e) { return null; }
    },
    gravar: function (id, lista) {
      var v = encodeURIComponent(JSON.stringify(lista));
      if (v.length < 3800 && v !== lerCookie('dealer_sub_' + id)) gravarCookie('dealer_sub_' + id, v);
    }
  };
  var api = { hooks: {}, render: render, el: null, tema: tema, versao: VERSOES[0].v,
    // O app entrega a lista de um espaço: [[nome, href, [[nome, href], ...]], ...]
    lista: function (id, l) { subs.gravar(id, l); if (ultimo) render(ultimo); window.dispatchEvent(new Event('dealer-lista')); } };
  window.DealerSide = api;

  function el(t, c, txt) { var e = document.createElement(t); if (c) e.className = c; if (txt != null) e.textContent = txt; return e; }

  var side = el('aside'); side.id = 'dealer-side';
  var brand = el('a', 'sh-brand'); brand.href = OFFICE; brand.title = 'Dealer';
  brand.innerHTML = '<svg viewBox="0 0 40 40" width="28" height="28" aria-hidden="true"><rect x="5" y="9" width="19" height="19" rx="6" fill="none" stroke="currentColor" stroke-width="4.5"/><rect x="16" y="13" width="19" height="19" rx="6" fill="none" stroke="#8ea7e4" stroke-width="4.5"/></svg><b>dealer</b>';
  var nav = el('nav', 'sh-nav');
  // Recolher a barra: o botão fica ao lado da marca; recolhida, sobra só ele. Ao entrar de novo, a barra volta aberta.
  var topo = el('div', 'sh-top'), recolher = el('button', 'sh-toggle');
  recolher.type = 'button';
  recolher.innerHTML = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 7l-5 5 5 5M18 7l-5 5 5 5"/></svg>';
  function fechada(sim) {
    document.body.classList.toggle('sh-off', sim);
    recolher.title = sim ? 'Mostrar o menu' : 'Ocultar o menu';
    recolher.setAttribute('aria-expanded', String(!sim));
    window.dispatchEvent(new Event('resize'));
  }
  recolher.onclick = function () { fechada(!document.body.classList.contains('sh-off')); };
  topo.appendChild(brand); topo.appendChild(recolher);
  side.appendChild(topo); side.appendChild(nav);
  api.el = side;
  brand.onclick = function (ev) { go({ id: 'home', url: OFFICE }, ev); };

  function go(it, ev) { if (api.hooks.go && api.hooks.go(it) === true) ev.preventDefault(); }

  function row(it, nivel, d) {
    var r = el('div', 'sh-row');
    if (it.locked) {
      // Sem acesso: aparece no lugar de sempre, com cadeado, e não abre.
      var t = el('span', 'sh-it sh-l' + nivel + ' sh-trancado');
      t.title = 'Sem acesso';
      if (it.icon && IC[it.icon]) { var ti = el('span', 'sh-ic'); ti.innerHTML = icone(it.icon, 16); t.appendChild(ti); }
      t.appendChild(el('span', 'sh-tx', it.name));
      var tl = el('span', 'sh-cad'); tl.innerHTML = icone('lock', 13); t.appendChild(tl);
      r.appendChild(t);
      return r;
    }
    var a = el(it.url ? 'a' : 'button', 'sh-it sh-l' + nivel + (d.active === it.id || aquiUrl(it) ? ' on' : ''));
    if (it.url) a.href = it.url; else a.type = 'button';
    if (it.title) a.title = it.title;
    if (nivel === 1 && it.icon && IC[it.icon]) { var i = el('span', 'sh-ic'); i.innerHTML = icone(it.icon, 16); a.appendChild(i); }
    a.appendChild(el('span', 'sh-tx', it.name));
    if (it.pulse) a.appendChild(el('i', 'sh-pulse'));
    if (it.badge) a.appendChild(el('span', 'sh-badge', String(it.badge)));
    if (it.recolhe) { var sa = el('span', 'sh-sub' + (contem(it, d.active) ? ' aberta' : '')); sa.innerHTML = SETA_SUB; a.appendChild(sa); }
    a.onclick = function (ev) {
      // Mesma página, só muda a parte depois do #: troca sem recarregar (mesmo se o endereço atual tiver ?...).
      if (it.url && !api.hooks.go) {
        try {
          var u = new URL(it.url, location.href);
          if (u.origin === location.origin && u.pathname === location.pathname && u.hash) {
            ev.preventDefault();
            if (u.hash !== location.hash) location.hash = u.hash;
            return;
          }
        } catch (e) {}
      }
      // Já está nesta página (em app que recarrega a cada clique): não recarrega à toa.
      if (!api.hooks.go && d.active === it.id && it.url) { ev.preventDefault(); return; }
      go(it, ev);
    };
    r.appendChild(a);
    if (it.remove) {
      var x = el('button', 'sh-x', '×'); x.type = 'button'; x.title = 'Apagar';
      x.onclick = function () { it.remove(); };
      r.appendChild(x);
    }
    return r;
  }

  // As listas vivas dos apps nunca saem da página: quando não estão no menu ficam aqui, escondidas
  // (o app continua achando o elemento para atualizar).
  // Versão do sistema sempre à vista no pé da barra; clicar abre o histórico.
  var pe = el('button', 'sh-pe-ver', 'Dealer ' + VERSOES[0].v); pe.type = 'button';
  pe.title = 'Versão ' + VERSOES[0].v + ' · ' + VERSOES[0].date;
  pe.onclick = function () { versoes(legado); };
  side.appendChild(pe);
  var guardados = el('div', ''); guardados.hidden = true;
  side.appendChild(guardados);
  // O item é a página aberta agora? (mesmo endereço, contando a parte depois do #)
  function aquiUrl(it) {
    if (!it.url || !it.exato) return false;
    return it.url === location.origin + location.pathname + location.hash;
  }
  function guardado(it) {
    var lista = subs.ler(it.id);
    if (!lista || !it.url) return null;
    var base = it.url.replace(/[#?].*$/, '');
    function montar(l, pre) {
      return l.map(function (x, n) {
        var o = { id: pre + ':' + n, name: x[0], url: base + x[1], exato: !(x[2] && x[2].length) };
        // Loja com visões dentro: só abre a da página atual.
        if (x[2] && x[2].length) { o.children = montar(x[2], o.id); o.recolhe = true; }
        return o;
      });
    }
    return montar(lista, it.id);
  }

  function kids(lista, nivel, d) {
    var box = el('div', 'sh-kids');
    lista.forEach(function (it) {
      var slot = d.slots && d.slots[it.id];
      var filhos = it.children && it.children.length ? it.children : guardado(it);
      // Lista que vem do app (lojas do DRE diário): fechada, com a seta, até a pessoa estar naquela página.
      if (!(it.children && it.children.length) && ((slot && slot.children.length) || filhos)) it = Object.assign({}, it, { recolhe: true });
      box.appendChild(row(it, nivel, d));
      if (slot && slot.children.length && contem(it, d.active)) { slot.classList.add('sh-slot'); box.appendChild(slot); }
      else if (filhos && (!it.recolhe || contem(it, d.active))) box.appendChild(kids(filhos, nivel + 1, d));
      else if (d.notes && d.notes[it.id]) box.appendChild(el('div', 'sh-kids')).appendChild(el('p', 'sh-note', d.notes[it.id]));
    });
    return box;
  }

  // Conta e configurações ficam no canto superior direito (a barra da esquerda é só trabalho):
  // um botão com o avatar e o nome; ao clicar, o menu com Configuração, tema, versões e sair.
  var faixa = el('div', ''); faixa.id = 'dealer-top'; faixa.hidden = true;
  var conta = el('button', 'sh-conta'); conta.type = 'button'; conta.setAttribute('aria-haspopup', 'menu');
  var menu = el('div', 'sh-menu'); menu.hidden = true;
  faixa.appendChild(conta); faixa.appendChild(menu);
  var legado = null;
  function abrirMenu(sim) { menu.hidden = !sim; conta.setAttribute('aria-expanded', String(sim)); conta.classList.toggle('on', sim); }
  conta.onclick = function (ev) { ev.stopPropagation(); abrirMenu(menu.hidden); };
  document.addEventListener('click', function (ev) { if (!menu.hidden && !menu.contains(ev.target)) abrirMenu(false); });
  document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') abrirMenu(false); });
  function opcao(nome, ic, fazer, url) {
    var b = el(url ? 'a' : 'button', 'sh-op');
    if (url) b.href = url; else b.type = 'button';
    var i = el('span', 'sh-op-ic'); if (ic) i.innerHTML = icone(ic, 16);
    b.appendChild(i); b.appendChild(el('span', '', nome));
    b.onclick = function (ev) { abrirMenu(false); if (fazer) fazer(ev); };
    return b;
  }

  function versoes(leg) {
    var fundo = el('div', 'sh-dlg-back'), caixa = el('div', 'sh-dlg');
    fundo.id = 'dealer-versoes';
    var lista = el('ol', '');
    VERSOES.forEach(function (r) {
      var li = el('li', '');
      li.appendChild(el('b', '', r.v)); li.appendChild(el('span', '', r.nota)); li.appendChild(el('time', '', r.date.slice(0, 5)));
      lista.appendChild(li);
    });
    caixa.appendChild(lista);
    if (leg && leg.open) {
      var antes = el('button', 'sh-dlg-leg', 'Anteriores' + (leg.name ? ' · ' + leg.name : '')); antes.type = 'button';
      antes.onclick = function () { fundo.remove(); leg.open(); };
      caixa.appendChild(antes);
    }
    fundo.appendChild(caixa);
    fundo.onclick = function (ev) { if (ev.target === fundo) fundo.remove(); };
    document.body.appendChild(fundo);
  }

  // Espaços abertos: o da página atual abre sozinho; os que a pessoa abrir ficam abertos (em todas as áreas)
  // até ela fechar. Fechar o da página atual também vale até ela sair dele.
  var espacoDaPagina = null, ultimo = null, fechadoAqui = false;
  function abertos() { var v = lerCookie('dealer_abertos_visita'); return v ? decodeURIComponent(v).split(',').filter(Boolean) : []; }
  // Vale só nesta visita: ao entrar de novo, só o espaço da página atual abre.
  function guardarAbertos(l) { gravarCookie('dealer_abertos_visita', encodeURIComponent(l.join(',')), true); }
  // A versão antiga guardava os espaços abertos por um ano: apaga, para tudo começar fechado.
  if (lerCookie('dealer_abertos') !== null) { document.cookie = 'dealer_abertos=; Path=/; Max-Age=0'; if (/(^|\.)apolloentity\.com$/.test(location.hostname)) document.cookie = 'dealer_abertos=; Path=/; Max-Age=0; Domain=apolloentity.com; Secure'; }
  function contem(it, id) {
    if (it.id === id || aquiUrl(it)) return true;
    return (it.children || []).some(function (c) { return contem(c, id); });
  }
  var SETA_SUB = '<svg viewBox="0 0 24 24" width="9" height="9" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';
  var SETA = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';

  function espaco(it, d) {
    var ativo = contem(it, d.active);
    var fixos = abertos();
    var abre = fixos.indexOf(it.id) >= 0 || (ativo && !fechadoAqui);
    var g = el('div', 'sh-g sh-space' + (abre ? ' open' : '') + (ativo ? ' here' : ''));
    var r = el('div', 'sh-row'), b = el('button', 'sh-it sh-l1');
    b.type = 'button'; b.setAttribute('aria-expanded', String(abre));
    if (it.icon && IC[it.icon]) { var i = el('span', 'sh-ic'); i.innerHTML = icone(it.icon, 16); b.appendChild(i); }
    b.appendChild(el('span', 'sh-tx', it.name));
    var seta = el('span', 'sh-seta'); seta.innerHTML = SETA; b.appendChild(seta);
    b.onclick = function () {
      var l = abertos().filter(function (x) { return x !== it.id; });
      if (!abre) l.push(it.id);
      if (ativo) fechadoAqui = abre;
      guardarAbertos(l);
      render(ultimo);
    };
    r.appendChild(b); g.appendChild(r);
    if (abre) g.appendChild(kids(it.children, 2, d));
    return g;
  }

  function render(d) {
    ultimo = d;
    // Mudou de espaço (clicou num cartão do Início, por exemplo): a barra volta a seguir a página.
    var agora = null;
    (d.nav || []).forEach(function (it) { if (it.children && it.children.length && !it.flat && contem(it, d.active)) agora = it.id; });
    if (agora !== espacoDaPagina) { espacoDaPagina = agora; fechadoAqui = false; }

    var topo = nav.scrollTop, secao = null;
    for (var k in (d.slots || {})) guardados.appendChild(d.slots[k]);
    nav.textContent = '';
    var fechadas = [];
    try { fechadas = JSON.parse(localStorage.getItem('sh-secoes') || '[]'); } catch (e) {}
    (d.nav || []).forEach(function (it) {
      var s = it.section || null;
      if (s && s !== secao) {
        // Seção recolhível, como no Linear ("Espaços ▾"). A escolha fica guardada no navegador.
        var b = el('button', 'sh-sec' + (fechadas.indexOf(s) >= 0 ? ' fechada' : ''));
        b.type = 'button';
        b.appendChild(el('span', '', s));
        var c = el('span', 'sh-caret'); c.innerHTML = '<svg viewBox="0 0 10 10" width="8" height="8" aria-hidden="true"><path d="M1.5 3h7L5 7.5z" fill="currentColor"/></svg>';
        b.appendChild(c);
        b.onclick = (function (nome) { return function () {
          var i = fechadas.indexOf(nome);
          if (i >= 0) fechadas.splice(i, 1); else fechadas.push(nome);
          try { localStorage.setItem('sh-secoes', JSON.stringify(fechadas)); } catch (e) {}
          render(ultimo);
        }; })(s);
        nav.appendChild(b);
      }
      secao = s;
      if (s && fechadas.indexOf(s) >= 0 && !(d.active === it.id || contem(it, d.active))) return;
      if (!it.locked && !(it.children && it.children.length) && !it.flat) {
        var g0 = guardado(it);
        if (g0) it = Object.assign({}, it, { children: g0 });
      }
      var tem = it.children && it.children.length;
      if (it.flat) {
        // Canais: cada canal é uma linha direta, sem a linha do grupo.
        (it.children || []).forEach(function (c) { var r = row(c, 'c', d); r.firstChild.insertBefore(el('span', 'sh-hash', '#'), r.firstChild.firstChild); nav.appendChild(r); });
      } else if (tem) {
        nav.appendChild(espaco(it, d));
      } else {
        var g = el('div', 'sh-g'); g.appendChild(row(it, 1, d)); nav.appendChild(g);
      }
    });
    nav.scrollTop = topo;

    var me = d.me || {};
    faixa.hidden = !me.name;
    if (!me.name) return;
    conta.textContent = '';
    var av = el('span', 'sh-av');
    if (me.avatar) av.appendChild(me.avatar); else av.textContent = me.name.charAt(0).toUpperCase();
    conta.appendChild(av); conta.appendChild(el('span', 'sh-tx', me.name.split(' ')[0]));
    var seta = el('span', 'sh-seta'); seta.innerHTML = SETA; conta.appendChild(seta);

    var aberto2 = !menu.hidden;
    menu.textContent = '';
    var quem = el('div', 'sh-quem'), av2 = av.cloneNode(true), txt = el('div', '');
    txt.appendChild(el('b', '', me.name)); if (me.email) txt.appendChild(el('span', '', me.email));
    quem.appendChild(av2); quem.appendChild(txt); menu.appendChild(quem);
    // Menu da conta (Pedro, 18/12/2026): para todos, Meu perfil, Tema, Notificações e Sair, iguais em todos os apps;
    // Configuração e o histórico de versões só para administradores. Fora do Office, perfil e notificações abrem lá.
    menu.appendChild(d.profile ? opcao('Meu perfil', 'user', d.profile) : opcao('Meu perfil', 'user', null, OFFICE + '#me'));
    if (me.owner) menu.appendChild(opcao('Configuração', 'gear', function (ev) { go({ id: 'admin', url: OFFICE + '#admin' }, ev); }, OFFICE + '#admin'));
    if (d.theme) {
      // Tema: as duas opções lado a lado, com a atual marcada.
      var linhaTema = el('div', 'sh-op sh-op-tema'), i0 = el('span', 'sh-op-ic'); i0.innerHTML = icone('moon', 16);
      linhaTema.appendChild(i0); linhaTema.appendChild(el('span', '', 'Tema'));
      var seg = el('span', 'sh-seg'), escuro = d.isDark ? d.isDark() : document.documentElement.dataset.tema === 'escuro';
      [['Claro', false], ['Escuro', true]].forEach(function (o) {
        var bt = el('button', o[1] === escuro ? 'on' : '', o[0]); bt.type = 'button';
        bt.onclick = function (ev) { ev.stopPropagation(); if (o[1] !== escuro) d.theme(); setTimeout(function () { render(ultimo); }, 30); };
        seg.appendChild(bt);
      });
      linhaTema.appendChild(seg); menu.appendChild(linhaTema);
    }
    var acts = d.acts || [];
    if (!d.profile) menu.appendChild(opcao('Notificações', 'bell', null, OFFICE + '#notificacoes'));
    acts.forEach(function (a) {
      var op = opcao(a.name, a.icon, a.run);
      if (a.state) op.appendChild(el('span', 'sh-estado', a.state));
      menu.appendChild(op);
    });
    menu.appendChild(el('hr', ''));
    menu.appendChild(opcao('Sair', 'exit', null, '/cdn-cgi/access/logout'));
    legado = d.legacy || null;
    if (me.owner) {
      var v = el('button', 'sh-ver', 'Dealer ' + VERSOES[0].v); v.type = 'button';
      v.onclick = function () { abrirMenu(false); versoes(legado); };
      menu.appendChild(v);
    }
    menu.hidden = !aberto2;
  }


  function entrar() {
    document.body.classList.add('sh');
    // Apps que já têm controles no topo (lojas do Lucro, barra do Tracking) usam a própria faixa.
    if (tag.getAttribute('data-faixa') === 'propria') document.body.classList.add('sh-faixa-propria');
    // v6.13: no celular a barra começa fechada (só o botão) e fecha ao escolher um link ou tocar fora dela.
    var celular = window.matchMedia('(max-width: 860px)');
    fechada(celular.matches);
    // v6.60: girar o celular ou estreitar a janela passa de um jeito para o outro sem recarregar.
    if (celular.addEventListener) celular.addEventListener('change', function (ev) { fechada(ev.matches); });
    document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape' && celular.matches) fechada(true); });
    side.addEventListener('click', function (ev) { if (celular.matches && ev.target.closest && ev.target.closest('a[href]')) fechada(true); });
    document.addEventListener('click', function (ev) {
      if (celular.matches && !document.body.classList.contains('sh-off') && !side.contains(ev.target)) fechada(true);
    }, true);
    document.body.insertBefore(side, document.body.firstChild);
    document.body.insertBefore(faixa, side.nextSibling);
    window.addEventListener('hashchange', function () { if (ultimo) render(ultimo); });
    if (tag.hasAttribute('data-manual')) return;
    var aqui = tag.getAttribute('data-area') || '';
    var slots = {}, par = (tag.getAttribute('data-slot') || '').split(':');
    if (par.length === 2 && document.querySelector(par[1])) slots[par[0]] = document.querySelector(par[1]);
    var rotulo = tag.getAttribute('data-rotulo') || '';
    // O histórico de antes da unificação continua no app: o botão antigo de versão (data-versao) abre a lista dele.
    var versao = tag.getAttribute('data-versao');
    var leg = versao ? { name: rotulo, open: function () { var b = document.querySelector(versao); if (b) b.click(); } } : null;
    // Tema: o botão da barra aciona o botão de tema que o app já tem (data-tema) e guarda a escolha para todos.
    var seletor = tag.getAttribute('data-tema');
    function escuroAqui() {
      var h = document.documentElement.dataset;
      // Sem marca no <html>: alguns apps seguem o computador, outros ficam claros (data-tema-padrao="claro").
      return h.tema ? h.tema === 'escuro' : h.theme ? h.theme === 'dark' : tag.getAttribute('data-tema-padrao') === 'claro' ? false : midia.matches;
    }
    // O botão do app pode ainda não estar pronto quando a barra entra: nesse caso a tentativa seguinte resolve.
    function clicarTema() { var b = seletor && document.querySelector(seletor); try { if (b) b.click(); } catch (e) { return false; } return !!b; }
    function trocarTema() { if (clicarTema()) tema.gravar(escuroAqui() ? 'escuro' : 'claro'); }
    // Ao entrar, deixa o app no tema que a pessoa escolheu em qualquer outra área.
    function alinharTema() { var quer = tema.escuro(); if (quer !== null && quer !== escuroAqui()) clicarTema(); }
    function dados(d) {
      return { active: aqui, nav: d.nav, slots: slots, me: { name: d.name, owner: d.owner, email: d.email }, theme: seletor ? trocarTema : null, isDark: escuroAqui, legacy: leg };
    }
    alinharTema();
    document.addEventListener('DOMContentLoaded', alinharTema);
    window.addEventListener('load', alinharTema);
    // O menu da última visita fica guardado neste navegador: a barra já nasce pronta, sem piscar nem mudar depois.
    var guardado0 = null;
    try { guardado0 = JSON.parse(localStorage.getItem('dealer_menu') || 'null'); } catch (e) {}
    var atual = guardado0 && guardado0.nav ? guardado0 : PADRAO, texto = JSON.stringify(atual);
    render(dados(atual));

    // Lista viva do app (as lojas do DRE diário): quando o app a preenche, entra no menu e os nomes ficam
    // guardados para as outras áreas mostrarem a mesma lista.
    Object.keys(slots).forEach(function (id) {
      var slot = slots[id];
      function mudou() {
        var itens = [].slice.call(slot.children).map(function (a) {
          var h = a.getAttribute('href') || '';
          return [a.textContent.trim(), h.charAt(0) === '#' || h.charAt(0) === '?' ? h : ''];
        });
        if (itens.length) subs.gravar(id, itens);
        if (slot.parentNode === guardados) render(dados(atual));
      }
      new MutationObserver(mudou).observe(slot, { childList: true });
      if (slot.children.length) mudou();
    });

    // Páginas do mesmo endereço carregam antes do clique, para a troca ser imediata. "prerender" monta a página
    // inteira (Lucro e Tracking); o padrão só busca o arquivo, sem rodar nada do app (Financeiro).
    function adiantar(d) {
      if (!HTMLScriptElement.supports || !HTMLScriptElement.supports('speculationrules')) return;
      var velho = document.getElementById('dealer-adianta'); if (velho) velho.remove();
      var urls = [];
      function juntar(l) {
        (l || []).forEach(function (c) {
          var u = c.url ? c.url.replace(/#.*$/, '') : '';
          if (u && u.indexOf(location.origin + '/') === 0 && u !== location.origin + location.pathname && urls.indexOf(u) < 0) urls.push(u);
          juntar(c.children);
        });
      }
      (d.nav || []).forEach(function (it) { juntar(it.children && it.children.length ? it.children : guardado(it)); });
      if (!urls.length) return;
      var regra = {}; regra[tag.getAttribute('data-adianta') === 'prerender' ? 'prerender' : 'prefetch'] = [{ urls: urls, eagerness: 'moderate' }];
      var sc = document.createElement('script'); sc.type = 'speculationrules'; sc.id = 'dealer-adianta';
      sc.textContent = JSON.stringify(regra); document.head.appendChild(sc);
    }
    adiantar(atual);
    window.addEventListener('dealer-lista', function () { adiantar(atual); });

    var eu = tag.getAttribute('data-eu');
    if (!eu) return;
    fetch(eu, { credentials: 'same-origin', cache: 'no-store' })
      .then(function (r) { return r.ok && /json/.test(r.headers.get('Content-Type') || '') ? r.json() : null; })
      .then(function (d) {
        if (!d || !d.nav) return;
        var novo = JSON.stringify(d);
        try { localStorage.setItem('dealer_menu', novo); } catch (e) {}
        // Só redesenha se algo mudou desde a última visita.
        if (novo !== texto) { atual = d; texto = novo; render(dados(d)); }
        adiantar(d);
      })
      .catch(function () {});
  }
  if (document.body) entrar(); else document.addEventListener('DOMContentLoaded', entrar);
})();
