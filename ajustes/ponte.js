// PRYMA: liga o formulário, os e-mails e a agenda ao painel da mentoria.
// Para ligar: escolha a função "ligar" no topo e toque em Executar.
// Para desligar: escolha "desligar" e toque em Executar.
const PAINEL = '{URL}';
const CHAVE = '{CHAVE}'; // chave pública
const PLANILHA = '{PLANILHA}';
const AGENDA = 'MENTORIA'; // nome da agenda; se não existir, usa a principal
const FUSO = 'America/Sao_Paulo';

// Página de agendamento: dias (0 é domingo) e horários oferecidos.
const HORARIOS = { 2: ['15:00', '16:00', '17:00'], 3: ['15:00', '16:00', '17:00'], 4: ['15:00', '16:00', '17:00'] };
const DURACAO = 60;       // minutos
const ANTECEDENCIA = 24;  // horas, no mínimo
const ATE = 60;           // dias, no máximo
// Estas agendas não fecham horário. Qualquer evento "ocupado" nas outras fecha.
const NAO_FECHA = ['LIFE', 'ALIMENTAÇÃO'];

const REGISTRO = 'E-mails';
const ASSUNTO = 'Recebi suas respostas, {nome}';
const TEXTO = [
  'Oi, {nome}.',
  'Recebi o seu diagnóstico da PRYMA. Obrigado pelo tempo e pela sinceridade nas respostas.',
  'Agora é comigo: vou ler tudo com calma e preparar o nosso primeiro encontro em cima do que você contou. Você não precisa preparar nada.',
  'Eu te chamo no WhatsApp para a gente marcar o dia. Se lembrar de algo importante até lá, é só responder este e-mail.',
  'Abner\nPRYMA'
];

function ligar() {
  if (typeof Calendar === 'undefined') throw new Error('Falta um passo: em Serviços, no menu da esquerda, adicione "Google Calendar API".');
  const reg = registro_();
  // Quem respondeu antes de ligar não recebe e-mail automático atrasado.
  respostas_().forEach(r => {
    if (!reg.feitos.has(r.token)) reg.aba.appendRow([agora_(), r.token, r.email, 'Respondeu antes de ligar']);
  });
  agendaId_();
  desligar();
  ScriptApp.newTrigger('verificar').timeBased().everyMinutes(5).create();
  const codigo = String(Math.floor(100000 + Math.random() * 900000));
  if (rpc_('pede_ligacao', { segredo: segredo_(), codigo }) === 'ligado') { verificar(); console.log('Já está ligado.'); return; }
  console.log('Abra o painel e aprove a ligação com o código ' + codigo);
}

function desligar() {
  ScriptApp.getProjectTriggers().forEach(t => ScriptApp.deleteTrigger(t));
}

function verificar() {
  const trava = LockService.getScriptLock();
  if (!trava.tryLock(1000)) return;
  try {
    // Enquanto você não aprova no painel, nada é enviado.
    const lista = rpc_('agenda_ponte', { segredo: segredo_(), feitos: [] });
    if (lista === null) return;
    const erros = [];
    [obrigado_, painel_, () => agenda_(lista), reservas_].forEach(f => { try { f(); } catch (e) { erros.push(e.message); } });
    if (erros.length) throw new Error(erros.join(' | '));
  } finally { trava.releaseLock(); }
}

function obrigado_() {
  const reg = registro_();
  let n = 0;
  for (const r of respostas_()) {
    if (n >= 20) break;
    const chave = r.email.toLowerCase();
    if (!r.completa || reg.feitos.has(r.token) || reg.agradecidos.has(chave)) continue;
    if (!email_(r.email)) continue;
    reg.aba.appendRow([agora_(), r.token, r.email, 'Obrigado']);
    SpreadsheetApp.flush();
    reg.agradecidos.add(chave);
    enviar_(r.email, r.nome);
    n++;
  }
}

// Manda para o painel as respostas novas ou que mudaram.
function painel_() {
  const guarda = PropertiesService.getScriptProperties();
  const quando = registro_().quando;
  const { topo, linhas } = tabela_();
  const t = topo.map(limpa_).indexOf('Token');
  for (const l of linhas) {
    const token = String(l[t] || '').trim();
    if (!token) continue;
    const obrigado = quando[token] || '';
    const marca = l.filter(x => String(x).trim()).length + '|' + obrigado;
    if (guarda.getProperty('r_' + token) === marca) continue;
    if (rpc_('entra_resposta', { segredo: segredo_(), corpo: { token, topo, linha: l, obrigado } }) === null) return;
    guarda.setProperty('r_' + token, marca);
  }
}

// Leva os encontros do painel para a agenda e traz de volta o que mudou nela.
function agenda_(lista) {
  const cal = agendaId_(), feitos = [];
  for (const e of lista) {
    const ag = e.ag || {}, id = 'e' + hash_(e.id);
    try {
      if (e.apagado || e.status === 'Cancelado') {
        if (ag.evento) apagaEvento_(ag.cal || cal, ag.evento);
        if (e.apagado) feitos.push({ id: e.id, apagado: true });
        else if (ag.evento) feitos.push({ id: e.id, sig: 'cancelado' });
        continue;
      }
      if (!/^\d\d:\d\d$/.test(e.hora)) continue;
      const min = Number(e.duracao) || 60;
      const ini = new Date(e.data + 'T' + e.hora + ':00-03:00'), fim = new Date(ini.getTime() + min * 6e4);
      if (fim < new Date()) continue;
      const sig = d => JSON.stringify([d.data, d.hora, Number(d.duracao) || 60, e.tipo, e.local, e.convidar, e.nome, e.email]);
      const ev = ag.evento ? pega_(ag.cal || cal, ag.evento) : null;
      if (ag.sig === sig(e) || (ag.reserva && !ag.sig)) {
        if (!ev || ev.status === 'cancelled') { feitos.push({ id: e.id, sig: 'cancelado', novo: { status: 'Cancelado' } }); continue; }
        const resposta = resposta_(ev, e.email);
        let novo;
        if (ev.start.dateTime) {
          const a = new Date(ev.start.dateTime), b = new Date(ev.end.dateTime);
          if (+a !== +ini || +b !== +fim) novo = { data: Utilities.formatDate(a, FUSO, 'yyyy-MM-dd'), hora: Utilities.formatDate(a, FUSO, 'HH:mm'), duracao: Math.round((b - a) / 6e4) };
        }
        if (novo || !ag.sig || resposta !== (ag.resposta || '') || (ev.hangoutLink || '') !== (ag.meet || ''))
          feitos.push(Object.assign({}, ag, { id: e.id, resposta, meet: ev.hangoutLink || '', data: novo ? novo.data : e.data, hora: novo ? novo.hora : e.hora, sig: sig(novo || e) }, novo ? { novo } : {}));
        continue;
      }
      const link = /^https?:\/\//.test(e.local), online = !e.local && e.tipo !== 'Presencial';
      const corpo = {
        summary: 'Encontro PRYMA: Abner e ' + e.nome, status: 'confirmed', location: e.local,
        description: 'Encontro da mentoria PRYMA.' + (link ? '\n' + e.local : ''),
        start: { dateTime: ini.toISOString(), timeZone: FUSO }, end: { dateTime: fim.toISOString(), timeZone: FUSO },
        attendees: e.convidar === 'Sim' && email_(e.email) ? [{ email: e.email }] : [],
        reminders: { useDefault: false, overrides: [{ method: 'popup', minutes: 60 }, { method: 'popup', minutes: 1440 }] }
      };
      const meet = { createRequest: { requestId: id, conferenceSolutionKey: { type: 'hangoutsMeet' } } };
      const op = { sendUpdates: 'all', conferenceDataVersion: 1 };
      const atual = ev || pega_(cal, id);
      let r;
      if (atual) {
        if (!online) corpo.conferenceData = null;
        else if (!atual.hangoutLink) corpo.conferenceData = meet;
        r = Calendar.Events.patch(corpo, ag.cal || cal, atual.id, op);
      } else {
        if (online) corpo.conferenceData = meet;
        r = Calendar.Events.insert(Object.assign({ id }, corpo), cal, op);
      }
      feitos.push({ id: e.id, evento: r.id, cal: ag.cal || cal, link: r.htmlLink, meet: r.hangoutLink || '', resposta: resposta_(r, e.email), data: e.data, hora: e.hora, sig: sig(e) });
    } catch (x) {
      feitos.push(Object.assign({}, ag, { id: e.id, erro: String(x.message).slice(0, 200) }));
    }
  }
  if (feitos.length) rpc_('agenda_ponte', { segredo: segredo_(), feitos });
}

// Página de agendamento: devolve os horários livres.
function doGet() {
  try { return json_({ duracao: DURACAO, livres: livres_() }); } catch (e) { console.error(e); return json_({ erro: 'falha' }); }
}

// Página de agendamento: marca o horário, cria o Meet e manda o convite.
function doPost(e) {
  const trava = LockService.getScriptLock();
  let ok = false;
  try {
    const p = JSON.parse(String(e.postData.contents).slice(0, 2000));
    const nome = String(p.nome || '').replace(/\s+/g, ' ').trim(), email = String(p.email || '').trim().toLowerCase();
    if (p.site || !/^[\p{L}\p{M}' .-]{2,60}$/u.test(nome)) return json_({ erro: 'nome' });
    if (!email_(email) || email.length > 120) return json_({ erro: 'email' });
    if (!trava.tryLock(20000)) return json_({ erro: 'falha' });
    ok = true;
    const inicio = String(p.inicio || '');
    if (!livres_().includes(inicio)) return json_({ erro: 'ocupado' });
    const cal = agendaId_(), marcados = marcados_(cal);
    if (marcados.filter(x => dono_(x).email === email).length >= 2) return json_({ erro: 'limite' });
    if (marcados.filter(x => new Date() - new Date(x.created) < 36e5).length >= 10) return json_({ erro: 'falha' });
    const ini = new Date(inicio), fim = new Date(ini.getTime() + DURACAO * 6e4);
    const r = Calendar.Events.insert({
      summary: 'Encontro PRYMA: Abner e ' + nome, description: 'Encontro da mentoria PRYMA.',
      start: { dateTime: ini.toISOString(), timeZone: FUSO }, end: { dateTime: fim.toISOString(), timeZone: FUSO },
      attendees: [{ email, displayName: nome, responseStatus: 'accepted' }],
      conferenceData: { createRequest: { requestId: Utilities.getUuid(), conferenceSolutionKey: { type: 'hangoutsMeet' } } },
      extendedProperties: { private: { pryma: 'reserva', nome, email } },
      reminders: { useDefault: false, overrides: [{ method: 'popup', minutes: 60 }, { method: 'popup', minutes: 1440 }] }
    }, cal, { sendUpdates: 'all', conferenceDataVersion: 1 });
    try { reservas_(); } catch (x) { console.error(x); } // se falhar, entra no painel na próxima verificação
    return json_({ ok: true, inicio, meet: r.hangoutLink || '' });
  } catch (x) {
    console.error(x);
    return json_({ erro: 'falha' });
  } finally { if (ok) trava.releaseLock(); }
}

function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

function livres_() {
  const agora = Date.now(), de = agora + ANTECEDENCIA * 36e5, ate = agora + ATE * 864e5, L = [];
  for (let t = de - 864e5; t <= ate; t += 864e5) {
    const dia = Utilities.formatDate(new Date(t), FUSO, 'yyyy-MM-dd');
    (HORARIOS[new Date(dia + 'T12:00:00Z').getUTCDay()] || []).forEach(h => {
      const i = dia + 'T' + h + ':00-03:00', x = +new Date(i);
      if (x >= de && x <= ate) L.push([i, x, x + DURACAO * 6e4]);
    });
  }
  const items = (Calendar.CalendarList.list({ minAccessRole: 'writer' }).items || [])
    .filter(c => !NAO_FECHA.includes(String(c.summaryOverride || c.summary).trim().toUpperCase())).map(c => ({ id: c.id }));
  const f = Calendar.Freebusy.query({ timeMin: new Date(agora).toISOString(), timeMax: new Date(ate + 864e5).toISOString(), timeZone: FUSO, items }).calendars;
  const cheio = [];
  Object.keys(f).forEach(k => {
    if (f[k].errors) throw new Error('Não consegui ler uma agenda: ' + k);
    (f[k].busy || []).forEach(b => cheio.push([+new Date(b.start), +new Date(b.end)]));
  });
  return L.filter(([, a, b]) => !cheio.some(([c, d]) => a < d && b > c)).map(x => x[0]);
}

function marcados_(cal) {
  return Calendar.Events.list(cal, { privateExtendedProperty: 'pryma=reserva', timeMin: new Date().toISOString(), singleEvents: true, maxResults: 250 }).items || [];
}

function dono_(ev) { return ((ev.extendedProperties || {}).private) || {}; }

// Leva para o painel quem marcou pela página.
function reservas_() {
  const cal = agendaId_();
  const lista = marcados_(cal).filter(x => x.start.dateTime).map(x => {
    const a = new Date(x.start.dateTime), b = new Date(x.end.dateTime), d = dono_(x);
    return { evento: x.id, cal, link: x.htmlLink, meet: x.hangoutLink || '', nome: d.nome || '', email: d.email || '', resposta: resposta_(x, d.email),
      data: Utilities.formatDate(a, FUSO, 'yyyy-MM-dd'), hora: Utilities.formatDate(a, FUSO, 'HH:mm'), duracao: Math.round((b - a) / 6e4) };
  });
  rpc_('reservas_ponte', { segredo: segredo_(), lista });
}

function resposta_(ev, email) {
  const a = (ev.attendees || []).find(x => String(x.email).toLowerCase() === String(email).toLowerCase());
  return a ? { accepted: 'Confirmou', declined: 'Não vai poder', tentative: 'Talvez' }[a.responseStatus] || 'Convidado' : '';
}

function pega_(cal, id) {
  try { return Calendar.Events.get(cal, id); } catch (e) { if (/not found|deleted|404|410/i.test(e.message)) return null; throw e; }
}

function apagaEvento_(cal, id) {
  try { Calendar.Events.remove(cal, id, { sendUpdates: 'all' }); } catch (e) { if (!/not found|deleted|404|410/i.test(e.message)) throw e; }
}

function agendaId_() {
  const l = Calendar.CalendarList.list({ minAccessRole: 'writer' }).items || [];
  const c = l.find(x => String(x.summaryOverride || x.summary).trim().toUpperCase() === AGENDA) || l.find(x => x.primary);
  return c ? c.id : 'primary';
}

function rpc_(nome, corpo) {
  const r = UrlFetchApp.fetch(PAINEL + '/rest/v1/rpc/' + nome, {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { apikey: CHAVE }, payload: JSON.stringify(corpo)
  });
  const c = r.getResponseCode(), t = r.getContentText();
  if (c === 200) return JSON.parse(t);
  if (/segredo invalido/.test(t)) return null; // ainda não aprovado
  throw new Error('O painel não respondeu: ' + t.slice(0, 200));
}

// Segredo criado aqui dentro. Só passa a valer depois que você aprova no painel.
function segredo_() {
  const g = PropertiesService.getScriptProperties();
  let s = g.getProperty('segredo');
  if (!s) { s = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, ''); g.setProperty('segredo', s); }
  return s;
}

function hash_(t) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, t).map(b => ((b + 256) % 256).toString(16).padStart(2, '0')).join('');
}

function livro_() { return SpreadsheetApp.openById(PLANILHA); }
function agora_() { return Utilities.formatDate(new Date(), FUSO, 'dd/MM/yyyy HH:mm:ss'); }
function email_(t) { return /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(String(t || '')); }

function tabela_() {
  const aba = livro_().getSheets().find(s => {
    const c = s.getLastColumn();
    return c && s.getRange(1, 1, 1, c).getValues()[0].map(limpa_).includes('E-mail de contato');
  });
  if (!aba) throw new Error('Não achei a aba com as respostas do Typeform.');
  const [topo, ...linhas] = aba.getDataRange().getDisplayValues();
  return { topo, linhas };
}

function respostas_() {
  const { topo, linhas } = tabela_();
  const col = nome => topo.map(limpa_).indexOf(nome);
  const ler = (l, nome) => col(nome) < 0 ? '' : String(l[col(nome)]).trim();
  return linhas.map(l => ({
    token: ler(l, 'Token'),
    email: ler(l, 'E-mail de contato'),
    nome: ler(l, 'Como prefere ser chamado(a)?') || ler(l, 'Nome completo').split(/\s+/)[0],
    completa: !!ler(l, 'O que espera alcançar com a PRYMA?')
  })).filter(r => r.token && r.email);
}

function registro_() {
  const p = livro_();
  let aba = p.getSheetByName(REGISTRO);
  if (!aba) {
    aba = p.insertSheet(REGISTRO, p.getSheets().length);
    aba.getRange('A:A').setNumberFormat('@');
    aba.appendRow(['Quando', 'Token', 'E-mail', 'Tipo']);
  }
  const l = aba.getDataRange().getDisplayValues().slice(1);
  return {
    aba,
    quando: Object.fromEntries(l.filter(x => x[3] === 'Obrigado').map(x => [x[1], x[0]])),
    feitos: new Set(l.map(x => x[1])),
    agradecidos: new Set(l.filter(x => x[3] === 'Obrigado').map(x => x[2].toLowerCase()))
  };
}

function enviar_(para, nome) {
  nome = String(nome).trim();
  if (!/^[\p{L}' .-]{1,30}$/u.test(nome)) nome = ''; // nome estranho fica de fora
  const por = t => nome ? t.replace('{nome}', nome) : t.replace(', {nome}', '');
  const p = TEXTO.map(por);
  const html = '<div style="background:#F2DDA4;padding:32px 16px"><div style="max-width:560px;margin:0 auto;background:#F7F3EA;padding:40px 32px;font-family:Georgia,serif;font-size:17px;line-height:1.6;color:#26130B">'
    + '<div style="font-family:Arial,Helvetica,sans-serif;font-weight:900;font-size:24px;letter-spacing:-1px;margin-bottom:28px">PRYMA</div>'
    + p.map(t => '<p style="margin:0 0 18px">' + t.replace(/\n/g, '<br>') + '</p>').join('') + '</div></div>';
  MailApp.sendEmail(para, por(ASSUNTO), p.join('\n\n'), { name: 'Abner, PRYMA', htmlBody: html });
}

function limpa_(t) { return String(t).replace(/[*_]/g, '').replace(/\s+/g, ' ').trim(); }
