/**
 * Instituto Diney Moura – Inscrições com taxa (Pix pelo Mercado Pago)
 *
 * Este script fica dentro da planilha "Inscrições pagas" da conta
 * institutodineymoura@gmail.com (separada das outras) e faz quatro coisas:
 *   1. Recebe a inscrição feita no site e cria uma cobrança Pix no Mercado Pago.
 *   2. Diz ao site quando o Pix foi pago (o site só confirma a inscrição depois disso).
 *   3. Guarda tudo na aba "Inscrições", com a situação do pagamento.
 *   4. Manda um e-mail ao Instituto a cada inscrição paga.
 *
 * A chave secreta do Mercado Pago (Access Token) NÃO fica neste código:
 * ela é guardada em Configurações do projeto → Propriedades do script, com o nome MP_ACCESS_TOKEN.
 *
 * Passo a passo: veja o arquivo COMO-CONFIGURAR.md.
 */

// ===== Ajustes =====
const FUSO = 'America/Sao_Paulo';
const EMAIL_AVISO = 'institutodineymoura@gmail.com';
const MINUTOS_PARA_PAGAR = 30;
// Serviços com inscrição paga: nome -> valor (R$)
const SERVICOS = {
  'Atendimento psicológico adulto': 10
};

// ===== Abas e colunas =====
const ABA = 'Inscrições';
const COL = ['Criado em', 'Serviço', 'Nome completo', 'Telefone', 'E-mail', 'Nascimento', 'Observações da pessoa',
             'Valor (R$)', 'Pagamento', 'Pago em', 'ID Mercado Pago', 'Situação', 'Anotações da equipe'];
const C = { criado: 1, servico: 2, nome: 3, tel: 4, email: 5, nasc: 6, obs: 7, valor: 8, pag: 9, pagoEm: 10, mpId: 11, sit: 12 };
const PAG = { aguardando: 'Aguardando pagamento', pago: 'Pago', expirou: 'Expirado', cancelado: 'Cancelado' };
const SITUACOES = ['Na fila', 'Chamado', 'Em atendimento', 'Desistiu', 'Encerrado'];

// =====================================================================
// Menu
// =====================================================================
function onOpen() {
  SpreadsheetApp.getUi().createMenu('Inscrições')
    .addItem('Atualizar pagamentos agora', 'verificarPendentes')
    .addSeparator()
    .addItem('Configurar planilha (1ª vez)', 'configurar')
    .addToUi();
}

function configurar() {
  const ss = SpreadsheetApp.getActive();
  ss.setSpreadsheetTimeZone(FUSO);
  const sh = ss.getSheetByName(ABA) || ss.insertSheet(ABA, 0);
  sh.getRange(1, 1, 1, COL.length).setValues([COL]).setFontWeight('bold').setBackground('#fde4e3');
  sh.setFrozenRows(1);
  sh.getRange('A2:A').setNumberFormat('dd/MM/yyyy HH:mm');
  sh.getRange('D2:D').setNumberFormat('@');
  sh.getRange('F2:F').setNumberFormat('dd/MM/yyyy');
  sh.getRange('H2:H').setNumberFormat('"R$" #,##0.00');
  sh.getRange('J2:J').setNumberFormat('dd/MM/yyyy HH:mm');
  sh.getRange('K2:K').setNumberFormat('@');
  sh.getRange('L2:L').setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(SITUACOES, true).build());
  sh.setColumnWidths(1, COL.length, 130);
  sh.setColumnWidth(3, 220); sh.setColumnWidth(7, 260);

  // Linhas "Pago" em verde e "Expirado"/"Cancelado" em cinza
  const area = sh.getRange('A2:M');
  sh.setConditionalFormatRules([
    SpreadsheetApp.newConditionalFormatRule().whenFormulaSatisfied('=$I2="' + PAG.pago + '"').setBackground('#e3f5ef').setRanges([area]).build(),
    SpreadsheetApp.newConditionalFormatRule().whenFormulaSatisfied('=OR($I2="' + PAG.expirou + '";$I2="' + PAG.cancelado + '")').setFontColor('#9a9a9a').setRanges([area]).build()
  ]);

  const padrao = ss.getSheetByName('Página1') || ss.getSheetByName('Sheet1');
  if (padrao && ss.getSheets().length > 1 && padrao.getLastRow() === 0) ss.deleteSheet(padrao);

  // Verificação automática dos Pix pendentes a cada 10 minutos
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'verificarPendentes').forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('verificarPendentes').timeBased().everyMinutes(10).create();

  const tem = !!PropertiesService.getScriptProperties().getProperty('MP_ACCESS_TOKEN');
  avisar_('Pronto! Planilha configurada.' + (tem ? '' : '\n\nFalta colocar a chave do Mercado Pago (MP_ACCESS_TOKEN) nas Propriedades do script.'));
}

// =====================================================================
// Site
// =====================================================================
/** GET ?id=... : o site pergunta se o Pix já foi pago. */
function doGet(e) {
  const id = String((e && e.parameter && e.parameter.id) || '').replace(/\D/g, '');
  if (!id) return json_({ ok: true, servicos: SERVICOS });
  const st = atualizarPagamento_(id);
  return json_({ ok: true, status: st });
}

/** POST: o site envia a inscrição; devolvemos o Pix para pagar. */
function doPost(e) {
  let d = {};
  try { d = JSON.parse(e.postData.contents || '{}'); } catch (err) { return json_({ ok: false, erro: 'formato' }); }
  if (d.site) return json_({ ok: true });

  const servico = String(d.servico || '');
  const valor = SERVICOS[servico];
  const nome = String(d.nome || '').trim().replace(/\s+/g, ' ').slice(0, 120);
  const tel = String(d.telefone || '').replace(/\D/g, '');
  const email = String(d.email || '').trim().toLowerCase().slice(0, 120);
  const nasc = paraData_(d.nascimento);
  const obs = String(d.obs || '').trim().slice(0, 1000);

  if (!valor) return json_({ ok: false, erro: 'servico' });
  if (nome.split(' ').length < 2 || nome.length < 5) return json_({ ok: false, erro: 'nome' });
  if (tel.length < 10 || tel.length > 13) return json_({ ok: false, erro: 'telefone' });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json_({ ok: false, erro: 'email' });
  if (!nasc || nasc > new Date() || nasc.getFullYear() < 1900) return json_({ ok: false, erro: 'nascimento' });
  if (d.ciente !== true) return json_({ ok: false, erro: 'ciente' });

  const token = PropertiesService.getScriptProperties().getProperty('MP_ACCESS_TOKEN');
  if (!token) return json_({ ok: false, erro: 'config' });

  const ref = Utilities.getUuid();
  const expira = new Date(Date.now() + MINUTOS_PARA_PAGAR * 60000);
  const partes = nome.split(' ');
  const corpo = {
    transaction_amount: valor,
    description: 'Inscrição – ' + servico + ' – Instituto Diney Moura',
    payment_method_id: 'pix',
    external_reference: ref,
    date_of_expiration: Utilities.formatDate(expira, FUSO, "yyyy-MM-dd'T'HH:mm:ss.SSSXXX"),
    payer: { email: email, first_name: partes[0], last_name: partes.slice(1).join(' ') }
  };
  const r = UrlFetchApp.fetch('https://api.mercadopago.com/v1/payments', {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + token, 'X-Idempotency-Key': ref },
    payload: JSON.stringify(corpo)
  });
  let p = {};
  try { p = JSON.parse(r.getContentText()); } catch (err) {}
  const td = p.point_of_interaction && p.point_of_interaction.transaction_data;
  if (r.getResponseCode() >= 300 || !p.id || !td || !td.qr_code) {
    console.log('Mercado Pago ' + r.getResponseCode() + ': ' + r.getContentText().slice(0, 500));
    return json_({ ok: false, erro: 'pagamento' });
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = SpreadsheetApp.getActive().getSheetByName(ABA);
    const lin = proximaLinha_(sh);
    sh.getRange(lin, C.tel).setNumberFormat('@');
    sh.getRange(lin, C.mpId).setNumberFormat('@');
    sh.getRange(lin, 1, 1, COL.length).setValues([[new Date(), servico, nome, formatarTel_(tel), email, nasc, obs,
      valor, PAG.aguardando, '', String(p.id), '', '']]);
  } finally { lock.releaseLock(); }

  return json_({ ok: true, id: String(p.id), valor: valor, qr: td.qr_code, qrImg: td.qr_code_base64 || '',
    link: td.ticket_url || '', expira: expira.toISOString() });
}

// =====================================================================
// Pagamentos
// =====================================================================
/** Consulta o Mercado Pago e atualiza a linha. Devolve 'pago', 'aguardando', 'expirado' ou 'desconhecido'. */
function atualizarPagamento_(id) {
  const sh = SpreadsheetApp.getActive().getSheetByName(ABA);
  const n = sh.getLastRow();
  if (n < 2) return 'desconhecido';
  const ids = sh.getRange(2, C.mpId, n - 1, 1).getValues().map(x => String(x[0]));
  const i = ids.lastIndexOf(String(id));
  if (i < 0) return 'desconhecido';              // só consulta pagamentos criados por esta planilha
  const lin = i + 2;
  const atual = String(sh.getRange(lin, C.pag).getValue());
  if (atual === PAG.pago) return 'pago';
  if (atual === PAG.expirou || atual === PAG.cancelado) return 'expirado';

  const token = PropertiesService.getScriptProperties().getProperty('MP_ACCESS_TOKEN');
  const r = UrlFetchApp.fetch('https://api.mercadopago.com/v1/payments/' + id, {
    headers: { Authorization: 'Bearer ' + token }, muteHttpExceptions: true
  });
  if (r.getResponseCode() !== 200) return 'aguardando';
  const p = JSON.parse(r.getContentText());

  if (p.status === 'approved') {
    const lock = LockService.getScriptLock();
    lock.waitLock(20000);
    try {
      if (String(sh.getRange(lin, C.pag).getValue()) !== PAG.pago) {
        sh.getRange(lin, C.pag, 1, 2).setValues([[PAG.pago, p.date_approved ? new Date(p.date_approved) : new Date()]]);
        sh.getRange(lin, C.sit).setValue('Na fila');
        SpreadsheetApp.flush();
        try { emailPago_(sh.getRange(lin, 1, 1, COL.length).getValues()[0]); } catch (err) { console.log('e-mail: ' + err); }
      }
    } finally { lock.releaseLock(); }
    return 'pago';
  }
  if (['cancelled', 'rejected', 'expired'].indexOf(p.status) >= 0) {
    sh.getRange(lin, C.pag).setValue(PAG.expirou);
    return 'expirado';
  }
  return 'aguardando';
}

/** Roda a cada 10 minutos: confere Pix pendentes (caso a pessoa tenha fechado a página). */
function verificarPendentes() {
  const sh = SpreadsheetApp.getActive().getSheetByName(ABA);
  const n = sh.getLastRow();
  if (n < 2) return;
  const v = sh.getRange(2, 1, n - 1, COL.length).getValues();
  const limite = Date.now() - 2 * 24 * 3600000;
  v.forEach(l => {
    if (String(l[C.pag - 1]) !== PAG.aguardando) return;
    if (l[0] instanceof Date && l[0].getTime() < limite) return;
    try { atualizarPagamento_(String(l[C.mpId - 1])); } catch (err) { console.log(err); }
  });
}

function emailPago_(l) {
  if (!EMAIL_AVISO) return;
  const tel = String(l[C.tel - 1]).replace(/\D/g, '');
  const zap = 'https://wa.me/55' + tel + '?text=' + encodeURIComponent(
    'Olá, ' + String(l[C.nome - 1]).split(' ')[0] + '! Aqui é do Instituto Diney Moura. Recebemos sua inscrição para o ' +
    String(l[C.servico - 1]).toLowerCase() + '.');
  MailApp.sendEmail({
    to: EMAIL_AVISO, name: 'Site do Instituto',
    subject: 'Nova inscrição paga: ' + l[C.servico - 1] + ' – ' + l[C.nome - 1],
    htmlBody: '<p><strong>Inscrição paga pelo site</strong> (R$ ' + Number(l[C.valor - 1]).toFixed(2).replace('.', ',') + ' via Pix)</p>' +
      '<table style="border-collapse:collapse;font-size:15px">' +
      linha_('Serviço', l[C.servico - 1]) + linha_('Nome', l[C.nome - 1]) + linha_('Telefone', l[C.tel - 1]) +
      linha_('E-mail', l[C.email - 1]) +
      linha_('Nascimento', l[C.nasc - 1] instanceof Date ? Utilities.formatDate(l[C.nasc - 1], FUSO, 'dd/MM/yyyy') : l[C.nasc - 1]) +
      linha_('Observações', l[C.obs - 1] || '—') + linha_('ID Mercado Pago', l[C.mpId - 1]) + '</table>' +
      '<p><a href="' + zap + '">Falar com a pessoa pelo WhatsApp</a></p>'
  });
}

// =====================================================================
// Utilidades
// =====================================================================
function proximaLinha_(sh) {
  const n = sh.getLastRow();
  if (n < 2) return 2;
  const v = sh.getRange(2, 1, n - 1, 3).getValues();
  for (let i = v.length - 1; i >= 0; i--) if (v[i].some(x => String(x).trim() !== '')) return i + 3;
  return 2;
}

function paraData_(s) {
  if (s instanceof Date) return s;
  s = String(s || '').trim();
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12);
  m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (m) return new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]), 12);
  return null;
}

function formatarTel_(t) {
  t = t.replace(/^55(?=\d{10,11}$)/, '');
  if (t.length === 11) return '(' + t.slice(0, 2) + ') ' + t.slice(2, 7) + '-' + t.slice(7);
  if (t.length === 10) return '(' + t.slice(0, 2) + ') ' + t.slice(2, 6) + '-' + t.slice(6);
  return t;
}

function linha_(k, v) {
  return '<tr><td style="padding:4px 14px 4px 0;color:#666">' + k + '</td><td style="padding:4px 0"><strong>' +
    String(v).replace(/[<>&]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c])) + '</strong></td></tr>';
}

function avisar_(msg) { try { SpreadsheetApp.getUi().alert(msg); } catch (e) { console.log(msg); } }

function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
