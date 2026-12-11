/**
 * Instituto Diney Moura – Agendamento do atendimento jurídico
 *
 * Este script fica dentro da planilha "Agendamentos jurídicos" da conta
 * institutodineymoura@gmail.com (separada da planilha de avisos) e faz três coisas:
 *   1. Entrega ao site os horários de quarta e sábado, dizendo quais estão livres.
 *   2. Recebe os agendamentos feitos pelo site e grava na aba "Agendamentos".
 *   3. Manda um e-mail para o Instituto a cada novo agendamento.
 *
 * Agendamento presencial: é só digitar uma linha na aba "Agendamentos".
 * O horário fica indisponível no site na hora.
 *
 * Passo a passo de instalação: veja o arquivo COMO-CONFIGURAR.md.
 */

// ===== Ajustes =====
const FUSO = 'America/Sao_Paulo';
const EMAIL_AVISO = 'institutodineymoura@gmail.com';   // recebe um e-mail a cada agendamento pelo site
const SEMANAS_A_FRENTE = 3;        // quantas semanas aparecem no site
const ANTECEDENCIA_MIN = 60;       // minutos: um horário some do site quando falta menos que isso
const AREAS = ['Família', 'Trabalhista', 'INSS / Previdência', 'Consumidor', 'Cível / Moradia', 'Criminal', 'Outro'];

// ===== Abas e colunas =====
const ABA_AG = 'Agendamentos';
const COL = ['Cadastrado em', 'Data', 'Dia', 'Horário', 'Nome completo', 'Telefone', 'Nascimento',
             'Área', 'Descrição do caso', 'Origem', 'Situação', 'Observações'];
const ABA_H = 'Horários';
const ABA_B = 'Sem atendimento';
const SITUACOES = ['Agendado', 'Compareceu', 'Faltou', 'Cancelado'];
const ORIGENS = ['Site', 'Presencial', 'WhatsApp', 'Telefone'];
const DIAS_SEMANA = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'];
const HORARIOS_PADRAO = [
  ['Quarta-feira', ['09:00', '09:20', '09:40', '10:00', '10:20', '10:40', '11:00', '11:20', '11:40', '12:00']],
  ['Sábado', ['08:00', '08:20', '08:40', '09:00', '09:20', '09:40', '10:00', '10:20', '10:40', '11:00', '11:20', '11:40', '12:00']]
];

// =====================================================================
// Menu da planilha
// =====================================================================
function onOpen() {
  SpreadsheetApp.getUi().createMenu('Jurídico')
    .addItem('Ver horários livres', 'mostrarLivres')
    .addSeparator()
    .addItem('Configurar planilha (1ª vez)', 'configurar')
    .addToUi();
}

/** Cria as abas, formata e preenche os horários. Pode rodar de novo sem apagar nada. */
function configurar() {
  const ss = SpreadsheetApp.getActive();
  ss.setSpreadsheetTimeZone(FUSO);

  // Agendamentos
  const sh = ss.getSheetByName(ABA_AG) || ss.insertSheet(ABA_AG, 0);
  sh.getRange(1, 1, 1, COL.length).setValues([COL]).setFontWeight('bold').setBackground('#e8f0fb');
  sh.setFrozenRows(1);
  sh.getRange('A2:A').setNumberFormat('dd/MM/yyyy HH:mm');
  sh.getRange('B2:B').setNumberFormat('dd/MM/yyyy')
    .setDataValidation(SpreadsheetApp.newDataValidation().requireDate().setAllowInvalid(false)
      .setHelpText('Digite a data do atendimento, ex.: 06/12/2026').build());
  arrumarLinhas_(sh);
  sh.getRange('C2:C').setFontColor('#666666');
  sh.getRange('D2:D').setNumberFormat('@')
    .setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(todosHorarios_(), true).setAllowInvalid(false).build());
  sh.getRange('F2:F').setNumberFormat('@');
  sh.getRange('G2:G').setNumberFormat('dd/MM/yyyy');
  sh.getRange('H2:H').setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(AREAS, true).build());
  sh.getRange('J2:J').setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(ORIGENS, true).build());
  sh.getRange('K2:K').setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(SITUACOES, true).build());
  sh.setColumnWidths(1, COL.length, 130);
  sh.setColumnWidth(5, 220);
  sh.setColumnWidth(9, 320);

  // Horários (a equipe pode editar)
  let shH = ss.getSheetByName(ABA_H);
  if (!shH) {
    shH = ss.insertSheet(ABA_H);
    shH.getRange(1, 1, 1, 2).setValues([['Dia da semana', 'Horário']]).setFontWeight('bold').setBackground('#e8f0fb');
    const linhas = [];
    HORARIOS_PADRAO.forEach(([dia, hs]) => hs.forEach(h => linhas.push([dia, h])));
    shH.getRange(2, 2, linhas.length, 1).setNumberFormat('@');
    shH.getRange(2, 1, linhas.length, 2).setValues(linhas);
    shH.setFrozenRows(1);
  }
  shH.getRange('A2:A').setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(DIAS_SEMANA, true).build());
  shH.getRange('B2:B').setNumberFormat('@');

  // Dias sem atendimento (feriados, recesso)
  let shB = ss.getSheetByName(ABA_B);
  if (!shB) {
    shB = ss.insertSheet(ABA_B);
    shB.getRange(1, 1, 1, 2).setValues([['Data', 'Motivo']]).setFontWeight('bold').setBackground('#e8f0fb');
    shB.setFrozenRows(1);
  }
  shB.getRange('A2:A').setNumberFormat('dd/MM/yyyy');

  const padrao = ss.getSheetByName('Página1') || ss.getSheetByName('Sheet1');
  if (padrao && ss.getSheets().length > 1 && padrao.getLastRow() === 0) ss.deleteSheet(padrao);

  avisar_('Pronto! Planilha de agendamentos configurada.');
}

/** Mostra, numa janelinha, os horários livres das próximas semanas. */
function mostrarLivres() {
  const dias = agenda_();
  const txt = dias.map(d => d.rotulo + ':\n  ' +
    (d.horarios.filter(h => h.livre).map(h => h.h).join('  ') || '(nenhum livre)')).join('\n\n');
  SpreadsheetApp.getUi().alert('Horários livres', txt || 'Nenhum dia de atendimento no período.', SpreadsheetApp.getUi().ButtonSet.OK);
}

// =====================================================================
// Site
// =====================================================================
/** GET: o site pede os horários (só datas e horas, nunca nomes). */
function doGet() {
  return json_({ ok: true, dias: agenda_() });
}

/** POST: o site envia um agendamento. */
function doPost(e) {
  let d = {};
  try { d = JSON.parse(e.postData.contents || '{}'); } catch (err) { return json_({ ok: false, erro: 'formato' }); }

  if (d.site) return json_({ ok: true });                 // campo escondido: robôs preenchem, pessoas não

  const nome = String(d.nome || '').trim().replace(/\s+/g, ' ').slice(0, 120);
  const tel = String(d.telefone || '').replace(/\D/g, '');
  const area = String(d.area || '');
  const desc = String(d.descricao || '').trim().slice(0, 1500);
  const nasc = String(d.nascimento || '');
  const data = String(d.data || '');
  const hora = normHora_(d.horario);

  if (nome.split(' ').length < 2 || nome.length < 5) return json_({ ok: false, erro: 'nome' });
  if (tel.length < 10 || tel.length > 13) return json_({ ok: false, erro: 'telefone' });
  const dn = paraData_(nasc);
  if (!dn || dn > new Date() || dn.getFullYear() < 1900) return json_({ ok: false, erro: 'nascimento' });
  if (AREAS.indexOf(area) < 0) return json_({ ok: false, erro: 'area' });
  if (desc.length < 5) return json_({ ok: false, erro: 'descricao' });
  if (d.consentimento !== true) return json_({ ok: false, erro: 'consentimento' });

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return json_({ ok: false, erro: 'ocupado_sistema' });
  try {
    const dia = agenda_().find(x => x.data === data);
    const slot = dia && dia.horarios.find(x => x.h === hora);
    if (!slot) return json_({ ok: false, erro: 'horario', dias: agenda_() });
    if (!slot.livre) return json_({ ok: false, erro: 'ocupado', dias: agenda_() });

    const sh = SpreadsheetApp.getActive().getSheetByName(ABA_AG);
    const dt = paraData_(data);
    const r = proximaLinha_(sh);
    sh.getRange(r, 4).setNumberFormat('@');
    sh.getRange(r, 6).setNumberFormat('@');
    sh.getRange(r, 1, 1, COL.length).setValues([[new Date(), dt, DIAS_SEMANA[dt.getDay()], hora, nome, formatarTel_(tel), dn, area, desc, 'Site', 'Agendado', '']]);
    SpreadsheetApp.flush();

    try { emailNovo_(nome, tel, dn, area, desc, dia.rotulo, hora); } catch (err) { console.log('e-mail: ' + err); }
    return json_({ ok: true, rotulo: dia.rotulo, horario: hora, data: data });
  } finally {
    lock.releaseLock();
  }
}

/** Primeira linha vazia da aba (olha Data, Horário e Nome; ignora a coluna Dia). */
function proximaLinha_(sh) {
  const n = sh.getLastRow();
  if (n < 2) return 2;
  const v = sh.getRange(2, 1, n - 1, COL.length).getValues();
  for (let i = v.length - 1; i >= 0; i--) {
    const l = v[i];
    if ([0, 1, 3, 4, 5].some(c => String(l[c]).trim() !== '')) return i + 3;
  }
  return 2;
}

/** Tira as fórmulas antigas da coluna Dia, sobe as linhas preenchidas e escreve o dia da semana. */
function arrumarLinhas_(sh) {
  const n = sh.getLastRow();
  if (n < 2) return;
  const rg = sh.getRange(2, 1, n - 1, COL.length);
  const linhas = rg.getValues().filter(l => [0, 1, 3, 4, 5].some(c => String(l[c]).trim() !== ''));
  rg.clearContent();
  if (!linhas.length) return;
  linhas.forEach(l => {
    const d = l[1] instanceof Date ? l[1] : paraData_(l[1]);
    l[2] = d ? DIAS_SEMANA[d.getDay()] : '';
    l[3] = normHora_(l[3]) || l[3];
  });
  sh.getRange(2, 4, linhas.length, 1).setNumberFormat('@');
  sh.getRange(2, 6, linhas.length, 1).setNumberFormat('@');
  sh.getRange(2, 1, linhas.length, COL.length).setValues(linhas);
}

/** Quando a equipe digita a Data na aba Agendamentos, preenche o Dia sozinho. */
function onEdit(e) {
  try {
    const sh = e.range.getSheet();
    if (sh.getName() !== ABA_AG || e.range.getRow() < 2) return;
    const c1 = e.range.getColumn(), c2 = c1 + e.range.getNumColumns() - 1;
    if (c1 > 2 || c2 < 2) return;
    const r1 = e.range.getRow(), n = e.range.getNumRows();
    const datas = sh.getRange(r1, 2, n, 1).getValues();
    sh.getRange(r1, 3, n, 1).setValues(datas.map(([d]) => {
      const x = d instanceof Date ? d : paraData_(d);
      return [x ? DIAS_SEMANA[x.getDay()] : ''];
    }));
  } catch (err) { console.log(err); }
}

// =====================================================================
// Agenda: dias, horários e o que está ocupado
// =====================================================================
function agenda_() {
  const ss = SpreadsheetApp.getActive();
  const agora = new Date();
  const limite = new Date(agora.getTime() + ANTECEDENCIA_MIN * 60000);

  // horários por dia da semana
  const porDia = {};
  const shH = ss.getSheetByName(ABA_H);
  const linhasH = shH && shH.getLastRow() > 1 ? shH.getRange(2, 1, shH.getLastRow() - 1, 2).getValues() : [];
  linhasH.forEach(([dia, h]) => {
    const i = DIAS_SEMANA.indexOf(String(dia).trim());
    const hh = normHora_(h);
    if (i < 0 || !hh) return;
    (porDia[i] = porDia[i] || []).push(hh);
  });
  Object.keys(porDia).forEach(k => porDia[k] = Array.from(new Set(porDia[k])).sort());

  // dias sem atendimento
  const sem = {};
  const shB = ss.getSheetByName(ABA_B);
  if (shB && shB.getLastRow() > 1) {
    shB.getRange(2, 1, shB.getLastRow() - 1, 1).getValues().forEach(([v]) => { const k = chaveData_(v); if (k) sem[k] = true; });
  }

  // horários já ocupados (qualquer origem, menos cancelados)
  const ocup = {};
  const sh = ss.getSheetByName(ABA_AG);
  if (sh && sh.getLastRow() > 1) {
    sh.getRange(2, 1, sh.getLastRow() - 1, COL.length).getValues().forEach(l => {
      const k = chaveData_(l[1]), h = normHora_(l[3]);
      if (!k || !h || String(l[10]).trim() === 'Cancelado') return;
      ocup[k + '|' + h] = true;
    });
  }

  // monta os próximos dias
  const dias = [];
  const hoje = Utilities.formatDate(agora, FUSO, 'yyyy-MM-dd').split('-').map(Number);
  for (let i = 0; i < SEMANAS_A_FRENTE * 7; i++) {
    const dt = new Date(Date.UTC(hoje[0], hoje[1] - 1, hoje[2] + i, 12));
    const iso = dt.toISOString().slice(0, 10);
    const ds = dt.getUTCDay();
    if (!porDia[ds] || sem[iso]) continue;
    const horarios = porDia[ds].map(h => {
      const quando = new Date(iso + 'T' + h + ':00-03:00');
      return { h: h, livre: !ocup[iso + '|' + h], passou: quando < limite };
    }).filter(x => !x.passou).map(x => ({ h: x.h, livre: x.livre }));
    if (!horarios.length) continue;
    dias.push({ data: iso, rotulo: DIAS_SEMANA[ds] + ', ' + dt.getUTCDate() + ' de ' + MESES_[dt.getUTCMonth()], horarios: horarios });
  }
  return dias;
}

// =====================================================================
// E-mail para o Instituto
// =====================================================================
function emailNovo_(nome, tel, nasc, area, desc, rotulo, hora) {
  if (!EMAIL_AVISO) return;
  const idade = Math.floor((new Date() - nasc) / 31557600000);
  const zap = 'https://wa.me/55' + tel.replace(/^55/, '') + '?text=' + encodeURIComponent(
    'Olá, ' + nome.split(' ')[0] + '! Aqui é do Instituto Diney Moura. Confirmamos seu atendimento jurídico: ' + rotulo + ', às ' + hora + '.');
  MailApp.sendEmail({
    to: EMAIL_AVISO, name: 'Site do Instituto',
    subject: 'Novo agendamento jurídico: ' + rotulo + ', ' + hora,
    htmlBody:
      '<p><strong>Novo agendamento pelo site</strong></p>' +
      '<table style="border-collapse:collapse;font-size:15px">' +
      linha_('Quando', rotulo + ', ' + hora) + linha_('Nome', nome) + linha_('Telefone', formatarTel_(tel)) +
      linha_('Nascimento', Utilities.formatDate(nasc, FUSO, 'dd/MM/yyyy') + ' (' + idade + ' anos)') +
      linha_('Área', area) + linha_('Caso', desc) + '</table>' +
      '<p><a href="' + zap + '">Confirmar com a pessoa pelo WhatsApp</a></p>' +
      '<p style="color:#666;font-size:13px">Para cancelar, mude a Situação para "Cancelado" na planilha: o horário volta a ficar livre no site.</p>'
  });
}

// =====================================================================
// Utilidades
// =====================================================================
const MESES_ = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

function todosHorarios_() {
  const s = new Set();
  HORARIOS_PADRAO.forEach(([, hs]) => hs.forEach(h => s.add(h)));
  const shH = SpreadsheetApp.getActive().getSheetByName(ABA_H);
  if (shH && shH.getLastRow() > 1) shH.getRange(2, 2, shH.getLastRow() - 1, 1).getValues().forEach(([h]) => { const x = normHora_(h); if (x) s.add(x); });
  return Array.from(s).sort();
}

/** Aceita 9h, 9:00, 09:00, 9h20, ou a hora que o Sheets transforma em data. Devolve "HH:mm". */
function normHora_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, FUSO, 'HH:mm');
  const m = String(v || '').trim().replace(/^'/, '').match(/^(\d{1,2})\s*(?:h|:)?\s*(\d{2})?\s*h?$/i);
  if (!m) return '';
  const h = Number(m[1]), mi = Number(m[2] || 0);
  if (h > 23 || mi > 59) return '';
  return ('0' + h).slice(-2) + ':' + ('0' + mi).slice(-2);
}

function chaveData_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, FUSO, 'yyyy-MM-dd');
  const d = paraData_(v);
  return d ? Utilities.formatDate(d, FUSO, 'yyyy-MM-dd') : '';
}

/** "2026-12-06" ou "06/12/2026" -> Date (meio-dia, para não virar o dia por causa do fuso). */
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

function avisar_(msg) {
  try { SpreadsheetApp.getUi().alert(msg); } catch (e) { console.log(msg); }
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
