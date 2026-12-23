/* Pleno Tennis · comportamento do site
   Sem dependências e sem etapa de build: é só editar.
   A quadra em 3D fica em quadra3d.js (o código dela está em src/3d). */
(() => {
  'use strict';

  /* Telefone e horários ficam só no index.html e este arquivo lê de lá:
     · telefone: o número do link "Enviar pelo WhatsApp";
     · horários: a lista "regua" (data-a = abre, data-b = fecha; dia fechado = os dois iguais). */

  /* ============ utilidades ============ */
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const WHATS = $('#enviar').href.match(/\d{10,}/)[0];
  const raiz = document.documentElement;
  const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const suave = t => { t = clamp(t); return t * t * (3 - 2 * t); };
  const ARQ = window.PLENO_ARQ || {};              // só na prévia em arquivo único
  const arq = p => ARQ[p] || p;
  const zap = texto => `https://wa.me/${WHATS}?text=${encodeURIComponent(texto)}`;
  const pulsa = (el, quadros, ms) => { if (!calmo && el.animate) el.animate(quadros, { duration: ms, easing: 'cubic-bezier(.2, .8, .2, 1)' }); };
  const folga = window.requestIdleCallback || (f => setTimeout(f, 200));      // tarefas sem pressa
  const vibra = ms => { try { navigator.vibrate && navigator.vibrate(ms); } catch { /* sem vibração */ } };

  $$('[data-zap]').forEach(a => { a.href = zap(a.dataset.zap); });

  // dia da semana (0 = domingo) -> [abre, fecha]
  const regua = $('#regua'), HORARIO = Object.fromEntries($$('li', regua).map(li => [+li.dataset.d, [+li.dataset.a, +li.dataset.b]]));
  const SEMANA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];

  /* ============ relógio de Ibirité ============ */
  const DIA = 864e5;
  const mais = (d, n) => new Date(d.getTime() + n * DIA);
  let fuso = -3;                                    // horas em relação a Londres; confereFuso() acerta se o horário de verão voltar
  function agora() {                                // vale a hora de lá, de onde quer que a pessoa esteja
    const t = new Date(Date.now() + fuso * 36e5);
    return { d: new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate())), h: t.getUTCHours() + t.getUTCMinutes() / 60 };
  }
  function confereFuso() {                          // o calendário do aparelho é preciso, mas demora a abrir: fica para depois
    const p = {}, t = Math.floor(Date.now() / 6e4) * 6e4;
    new Intl.DateTimeFormat('en-US', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' })
      .formatToParts(t).forEach(x => { p[x.type] = +x.value; });
    const certo = (Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - t) / 36e5;
    if (certo !== fuso) { fuso = certo; relogio(); }
  }
  function pascoa(a) {
    const b = a % 19, c = Math.floor(a / 100), d = a % 100, e = Math.floor(c / 4), f = c % 4, g = Math.floor((c + 8) / 25), h = Math.floor((c - g + 1) / 3),
      i = (19 * b + c - e - h + 15) % 30, k = Math.floor(d / 4), l = d % 4, m = (32 + 2 * f + 2 * k - i - l) % 7, n = Math.floor((b + 11 * i + 22 * m) / 451), o = i + m - 7 * n + 114;
    return new Date(Date.UTC(a, Math.floor(o / 31) - 1, o % 31 + 1));
  }
  const FIXOS = [101, 421, 501, 907, 1012, 1102, 1115, 1120, 1225];
  function feriado(d) {
    if (FIXOS.includes((d.getUTCMonth() + 1) * 100 + d.getUTCDate())) return true;
    const dif = Math.round((d - pascoa(d.getUTCFullYear())) / DIA);
    return dif === -47 || dif === -2 || dif === 60;  // terça de carnaval, sexta-feira santa, corpus christi
  }
  function estado() {
    const { d, h } = agora(), [abre, fecha] = HORARIO[d.getUTCDay()], am = mais(d, 1);
    if (feriado(d)) return { aberto: false, texto: 'Hoje é feriado. Confirme o horário pelo WhatsApp' };
    if (h >= abre && h < fecha) return { aberto: true, texto: fecha - h <= 1 ? `Aberto agora, mas fecha às ${fecha}h` : `Aberto agora, até as ${fecha}h` };
    if (h < abre && abre < fecha) return { aberto: false, texto: `Fechado agora. Abre hoje às ${abre}h` };
    if (feriado(am)) return { aberto: false, texto: 'Fechado agora. Amanhã é feriado, confirme pelo WhatsApp' };
    let i = 1; while (i < 7 && HORARIO[mais(d, i).getUTCDay()][0] >= HORARIO[mais(d, i).getUTCDay()][1]) i++;
    const dia = mais(d, i).getUTCDay(); return { aberto: false, texto: `Fechado agora. Abre ${i === 1 ? 'amanhã' : SEMANA[dia]} às ${HORARIO[dia][0]}h` };
  }

  const H0 = 6, H1 = 23;
  const pc = h => `${(h - H0) / (H1 - H0) * 100}%`;
  $$('li', regua).forEach((li, n) => {
    const a = +li.dataset.a, b = +li.dataset.b, trilho = $('i', li);
    trilho.style.setProperty('--de', pc(a)); trilho.style.setProperty('--w', `${(b - a) / (H1 - H0) * 100}%`); trilho.style.setProperty('--n', n);
  });
  const bolaAgora = document.createElement('u'); bolaAgora.className = 'agora'; bolaAgora.setAttribute('aria-hidden', 'true');
  let visto = '';                                   // dia e hora que a página está mostrando
  function relogio() {
    const e = estado(), { d, h } = agora(), ja = visto; visto = `${+d} ${Math.floor(h)}`;
    $$('[data-estado]').forEach(p => { p.textContent = e.texto; p.classList.toggle('aberto', e.aberto); });
    $$('[data-estado-longo]').forEach(p => { p.textContent = `${e.texto}.`; });
    $$('li', regua).forEach(li => {
      const hoje = +li.dataset.d === d.getUTCDay(); li.classList.toggle('hoje', hoje);
      if (hoje) { li.setAttribute('aria-current', 'date'); if (h >= H0 && h <= H1) { bolaAgora.style.left = pc(h); $('i', li).append(bolaAgora); } else bolaAgora.remove(); }
      else li.removeAttribute('aria-current');
    });
    if (ja && ja !== visto) { marcar.refaz(); amanha(); }                       // ficou aberta e a hora virou: "hoje" e "amanhã" mudam junto
  }
  relogio(); setInterval(relogio, 30000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) relogio(); }); addEventListener('pageshow', relogio);

  /* ============ som (começa desligado) ============ */
  const som = (() => {
    let c, saida, chuva, ligado = false;
    function abre() {
      if (!c) {
        const A = window.AudioContext || window.webkitAudioContext; if (!A) return false;
        c = new A(); const comp = c.createDynamicsCompressor(); saida = c.createGain(); saida.gain.value = .7; saida.connect(comp); comp.connect(c.destination);
      }
      if (c.state === 'suspended') c.resume();
      return true;
    }
    let bufRuido;
    const buf = () => { if (!bufRuido) { bufRuido = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const x = bufRuido.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1; } return bufRuido; };
    function ruido({ t = 0, dur = .05, tipo = 'bandpass', f = 1200, f2, q = 1, g = .4 }) {
      const s = c.createBufferSource(), fl = c.createBiquadFilter(), v = c.createGain(), k = c.currentTime + t; s.buffer = buf(); fl.type = tipo; fl.Q.value = q;
      fl.frequency.setValueAtTime(f, k); if (f2) fl.frequency.exponentialRampToValueAtTime(f2, k + dur);
      v.gain.setValueAtTime(0, k); v.gain.linearRampToValueAtTime(g, k + .002); v.gain.exponentialRampToValueAtTime(.0008, k + dur);
      s.connect(fl).connect(v).connect(saida); s.start(k, Math.random()); s.stop(k + dur + .02);
    }
    function tom({ t = 0, f = 220, f2, dur = .12, g = .4, tipo = 'sine' }) {
      const o = c.createOscillator(), v = c.createGain(), k = c.currentTime + t; o.type = tipo; o.frequency.setValueAtTime(f, k); if (f2) o.frequency.exponentialRampToValueAtTime(f2, k + dur);
      v.gain.setValueAtTime(0, k); v.gain.linearRampToValueAtTime(g, k + .003); v.gain.exponentialRampToValueAtTime(.0008, k + dur);
      o.connect(v).connect(saida); o.start(k); o.stop(k + dur + .02);
    }
    const sons = {
      raquete() { ruido({ dur: .05, f: 1500, q: .8, g: .55 }); tom({ f: 480, f2: 250, dur: .1, g: .5 }); tom({ f: 1150, f2: 900, dur: .05, g: .12, tipo: 'triangle' }); },
      quique(f = 1) { f = Math.min(f, 1.3); tom({ f: 210, f2: 85, dur: .1, g: .42 * f }); ruido({ dur: .025, tipo: 'lowpass', f: 1500, g: .3 * f }); },
      nuvem() { ruido({ dur: .5, tipo: 'lowpass', f: 2600, f2: 180, g: .55 }); },
      relogio() { for (let i = 0; i < 9; i++) { tom({ t: i * .045, f: 2050, dur: .09, g: .12, tipo: 'triangle' }); tom({ t: i * .045 + .02, f: 2620, dur: .08, g: .09, tipo: 'triangle' }); } },
      madeira() { ruido({ dur: .04, f: 900, q: 3, g: .8 }); tom({ f: 640, f2: 420, dur: .07, g: .35, tipo: 'triangle' }); },
      ferro() { [410, 673, 1088, 1590].forEach((f, i) => tom({ f, dur: .7 - i * .13, g: .2 / (i + 1), tipo: 'triangle' })); ruido({ dur: .06, f: 2400, g: .4 }); },
      sofa() { tom({ f: 120, f2: 38, dur: .5, g: .95 }); ruido({ dur: .28, tipo: 'lowpass', f: 700, f2: 120, g: .8 }); },
      rede() { ruido({ dur: .18, f: 2600, f2: 900, q: .7, g: .35 }); },
      palmas() { for (let i = 0; i < 170; i++) { const t = Math.random() ** 1.5 * 2.5; ruido({ t, dur: .03, f: 900 + Math.random() * 1500, q: 1.2, g: .1 * (1 - t / 2.8) }); } },
      corda(f) { [1, 2, 3.01, 4.02].forEach((m, i) => tom({ f: f * m, dur: 1.1 / (1 + i * .8), g: .26 / (1 + i * 1.6), tipo: i ? 'sine' : 'triangle' })); ruido({ dur: .012, f: 3000, g: .2 }); }
    };
    return {
      toca(nome, v) { if (ligado && c) sons[nome](v); },
      dedilha(f) { if (abre()) sons.corda(f); },     // tocar nas cordas é pedir som
      alterna() { ligado = !ligado && abre(); this.chuva(ligado); return ligado; },
      chuva(v) {
        if (!c) return;
        if (v && ligado && !chuva) { const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = buf(); s.loop = true; f.type = 'highpass'; f.frequency.value = 3200; g.gain.value = 0; g.gain.linearRampToValueAtTime(.028, c.currentTime + .6); s.connect(f).connect(g).connect(saida); s.start(); chuva = { s, g }; }
        else if ((!v || !ligado) && chuva) { chuva.g.gain.linearRampToValueAtTime(0, c.currentTime + .25); chuva.s.stop(c.currentTime + .3); chuva = null; }
      },
      get ligado() { return ligado; }
    };
  })();

  /* ============ topo, menu e saltos ============ */
  const topo = $('#topo'), jogo = $('.jogo'), palco = $('.palco'), flutua = $('.flutua'), btMenu = $('.topo__menu'), atras = [$('main'), $('footer'), flutua];
  function menu(abrir) {
    topo.classList.toggle('aberto', abrir); btMenu.setAttribute('aria-expanded', abrir); btMenu.textContent = abrir ? 'Fechar' : 'Menu'; document.body.style.overflow = abrir ? 'hidden' : '';
    atras.forEach(e => { e.inert = abrir; });         // com o menu aberto, o teclado e o leitor de tela não passeiam por trás dele
  }
  btMenu.addEventListener('click', () => menu(!topo.classList.contains('aberto')));
  addEventListener('keydown', e => { if (e.key === 'Escape' && topo.classList.contains('aberto')) { menu(false); btMenu.focus(); } });
  matchMedia('(min-width: 941px)').addEventListener('change', () => menu(false));

  function salta(alvo) {
    const y = alvo.id === 'inicio' ? 0 : alvo.getBoundingClientRect().top + scrollY - parseFloat(getComputedStyle(raiz).scrollPaddingTop || 0) + (alvo.matches('section') ? 76 : -24);
    const longe = Math.abs(y - scrollY) > innerHeight * 2.2;     // salto longo é corte seco: não atropela a partida
    pulou = longe;
    scrollTo({ top: Math.max(0, y), behavior: longe || calmo ? 'instant' : 'smooth' });
    if (!alvo.hasAttribute('tabindex')) alvo.setAttribute('tabindex', '-1');
    alvo.style.outline = 'none'; alvo.focus({ preventScroll: true });
  }
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]'); if (!a || e.metaKey || e.ctrlKey) return;
    const alvo = document.getElementById(a.getAttribute('href').slice(1)); if (!alvo) return;
    e.preventDefault(); menu(false);
    if (a.dataset.quero) marcar.quero(a.dataset.quero);
    if (a.dataset.dia) marcar.quando(+a.dataset.dia, +a.dataset.hora);
    try { history.pushState(null, '', a.getAttribute('href')); } catch { /* prévia dentro de moldura */ }
    salta(alvo);
  });

  /* ============ a partida: você x sofá ============
     O sofá começa ganhando de 40 a 0. Cada desculpa respondida é um ponto seu. */
  const CONVITE = 'O sofá está ganhando de 40\u00a0a\u00a00. Role para virar o jogo.';
  const PLACAR = [['0', '40'], ['15', '40'], ['30', '40'], ['40', '40'], ['AD', '40'], ['Game', '40']];
  const ptVoce = $('#pt-voce'), ptSofa = $('#pt-sofa'), pontos = $$('.ponto'), fases = $$('.fase'), btSaque = $('#sacar'), chave = $('.chave'), dica = $('[data-dica]'), btSom = $('.som');
  const partida = raiz.classList.contains('partida'), VERBO = matchMedia('(hover: hover)').matches ? 'Clique' : 'Toque';
  $('span', btSaque).textContent = `Match point. ${VERBO} para sacar.`;
  let cena = null, fase = 0, sacou = false, pulou = false, feitos = 0, placarAtual = 0, camFinal = 0, tw = 0;

  function placar(n) {
    if (n === placarAtual) return; const [v, s] = PLACAR[n];
    for (const [el, x] of [[ptVoce, v], [ptSofa, s]]) if (el.textContent !== x) { el.textContent = x; pulsa(el, [{ background: '#4ac9cf', transform: 'scale(1.35)' }, { transform: 'none' }], 500); }
    ptVoce.classList.toggle('game', n === 5); placarAtual = n;
  }
  placar(0);

  // cada letra da desculpa vira uma peça solta, para a bola espalhar
  $$('.desculpa').forEach(p => {
    const txt = p.textContent, fora = document.createElement('span'), dentro = document.createElement('span'); fora.className = 'so-leitor'; fora.textContent = txt; dentro.setAttribute('aria-hidden', 'true');
    txt.split(' ').forEach((pal, i) => {
      if (i) dentro.append(' '); const w = document.createElement('span'); w.style.whiteSpace = 'nowrap';
      for (const ch of pal) { const l = document.createElement('i'); l.textContent = ch; l.style.cssText = `--x:${(40 + Math.random() * 190).toFixed(0)}px;--y:${(-150 + Math.random() * 230).toFixed(0)}px;--g:${(-160 + Math.random() * 320).toFixed(0)}deg`; w.append(l); }
      dentro.append(w);
    });
    p.replaceChildren(fora, dentro);
  });

  function marca(k, sim) {
    pontos[k - 1].classList.toggle('foi', sim);
    if (k === 1) som.chuva(!sim);
    if (sim) feitos = Math.max(feitos, k); else feitos = Math.min(feitos, k - 1);
    placar(feitos);
    if (k === 5) { $('.pula-jogo').textContent = sim ? 'Continuar' : 'Pular a partida'; if (sim) vaiParaFim(); else { cancelAnimationFrame(tw); camFinal = 0; } }
  }
  function vaiParaFim() {                            // a câmera dá a volta para ver o que tinha debaixo do sofá
    const t0 = performance.now() + 380; cancelAnimationFrame(tw);
    const passo = t => { camFinal = clamp((t - t0) / 1500); lerRolagem(); if (camFinal < 1) tw = requestAnimationFrame(passo); }; tw = requestAnimationFrame(passo);
  }
  function mostra(f) {
    if (f === fase) return; fase = f; palco.dataset.fase = f; fases.forEach(e => e.classList.toggle('on', +e.dataset.f === f));
    dica.textContent = f === 0 ? CONVITE : f < 5 ? `${VERBO} na quadra para sacar.` : '';
    dica.style.visibility = f === 5 ? 'hidden' : '';
  }
  dica.textContent = CONVITE;

  /* rolagem -> momento da partida (em alturas de tela) */
  const INI = .25, PASSO = .85, CHEGA = .35, FALA = .1, BATE = .5, SAQUE_AUTO = 4.6; let momento = 0;
  function lerRolagem() {
    const alto = palco.clientHeight, t = momento = clamp(-jogo.getBoundingClientRect().top / alto, 0, 5.35); let p = 0, f = 0, n = 0;
    for (let k = 1; k <= 5; k++) { const s = INI + (k - 1) * PASSO; p += clamp((t - s) / CHEGA); if (t >= s + FALA) f = k; if (k < 5 && t >= s + BATE) n = k; }
    if (t < INI + 4 * PASSO + FALA) sacou = false; else if (t >= SAQUE_AUTO) sacou = true;
    if (sacou) n = 5;
    mostra(f);
    if (cena) { cena.progresso(p + (p >= 5 ? camFinal : 0)); cena.pontos(n); }
    else for (let k = feitos + 1; k <= n; k++) marca(k, true);
    for (let k = feitos; k > n; k--) marca(k, false);
  }
  function sacaFinal() { if (sacou) return; sacou = true; vibra(20); if (som.ligado) som.toca('raquete'); lerRolagem(); }

  if (partida) {
    let pede = false, alto = palco.clientHeight;
    addEventListener('scroll', () => { if (!pede) { pede = true; requestAnimationFrame(() => { pede = false; lerRolagem(); }); } }, { passive: true });
    addEventListener('resize', () => {
      cena && cena.tamanho(); const novo = palco.clientHeight;
      if (novo !== alto && momento > 0 && momento < 5.35) scrollTo({ top: jogo.offsetTop + momento * novo, behavior: 'instant' });   // girou o celular: o jogo segue do mesmo ponto
      alto = novo; lerRolagem();
    });
    btSaque.addEventListener('click', sacaFinal);
    lerRolagem();
    btSom.addEventListener('click', () => { const v = som.alterna(); btSom.textContent = v ? 'Desligar o som' : 'Ligar o som'; if (v) som.toca('raquete'); if (feitos > 0) som.chuva(false); });
  } else {
    // sem movimento (ou sem 3D): cada ponto ganha sua foto parada, já respondido
    pontos.forEach((a, i) => {
      const pic = document.createElement('picture'), im = new Image(720, 960); im.loading = 'lazy'; im.alt = '';
      if (i === 4) { const larga = document.createElement('source'); larga.media = '(min-width: 640px)'; larga.srcset = arq('img/cena/q-5l.webp'); pic.append(larga); }
      pic.append(im); im.src = arq(`img/cena/q-${i + 1}.webp`); a.prepend(pic); a.classList.add('foi');
    });
    placar(5);
  }

  /* carrega a quadra em 3D depois que a página já está pronta para ler */
  const imagem = src => new Promise((ok, erro) => { const i = new Image(); i.onload = () => ok(i); i.onerror = erro; i.src = src; });
  async function textura(src) {                      // decodifica fora da linha principal, onde dá
    try { return await createImageBitmap(await (await fetch(src)).blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); } catch { return imagem(src); }
  }
  async function binario(p) {
    if (ARQ[p]) { const s = atob(ARQ[p]), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u.buffer; }
    const r = await fetch(p); if (!r.ok) throw new Error(`${p}: ${r.status}`); return r.arrayBuffer();
  }
  const script = src => window.PlenoQuadra ? Promise.resolve() : new Promise((ok, erro) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = erro; document.head.append(s); });
  async function monta3D() {
    try {
      const [bin, luz, logo] = await Promise.all([binario('3d/quadra.bin'), textura(arq('3d/luz.webp')), textura(arq('img/logo-parede.webp')), script('js/quadra3d.js')]);
      const tela = $('.palco__3d');
      const nova = await window.PlenoQuadra.criarQuadra(tela, {
        bin, luz, logo, dprMax: 2,
        aoBater(o, i) {
          if (o === 'raquete') som.toca('raquete');
          else if (o === 'alvo') { som.toca(['nuvem', 'relogio', 'madeira', 'ferro'][i]); marca(i + 1, true); }
          else if (o === 'sofa') { som.toca('sofa'); setTimeout(() => som.toca('palmas'), 650); vibra([30, 60, 90]); marca(5, true); }
          else if (o === 'fofo') som.toca('quique', .7); else som.toca('rede');
        },
        aoQuique(f) { som.toca('quique', f); },
        aoQuadro() { if (fase === 0) { const [x, y] = nova.naTela(1.62, 1.18, -6.3); chave.style.transform = `translate(${Math.min(x, palco.clientWidth - chave.offsetWidth - 10).toFixed(1)}px,${y.toFixed(1)}px)`; } }
      });
      cena = nova; cena.tamanho(); feitos = 0; pontos.forEach(a => a.classList.remove('foi')); placar(0); lerRolagem(); cena.quadroFixo(cena.E.prog, 0, 0); lerRolagem(); palco.classList.add('tem3d');
      let aVista = true; const liga = () => nova.liga(!!cena && aVista && !document.hidden);
      new IntersectionObserver(es => {
        const e = es[es.length - 1]; aVista = e.isIntersecting; liga(); if (aVista) { pulou = false; return; }
        if (e.boundingClientRect.top < 0 && !pulou) for (let k = feitos + 1; k <= 5; k++) marca(k, true);      // passou voando: o placar fecha. Quem pulou a partida só ganha do sofá quando marca o horário
      }, { rootMargin: '-1px' }).observe(palco);     // -1px: encostar na borda da tela não conta como aparecer
      document.addEventListener('visibilitychange', liga); liga();
      tela.addEventListener('click', e => { if (fase === 5 && !sacou) return sacaFinal(); vibra(12); cena.sacar(e.clientX, e.clientY); });
      palco.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') cena.ponteiro(e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1); });
      // o celular pode descartar o 3D em segundo plano: entra a foto e, se a placa voltar, a quadra volta junto
      tela.addEventListener('webglcontextlost', e => { e.preventDefault(); palco.classList.remove('tem3d'); cena = null; liga(); });
      tela.addEventListener('webglcontextrestored', () => { cena = nova; cena.tamanho(); lerRolagem(); palco.classList.add('tem3d'); liga(); });
      window.PLENO_CENA = cena;
    } catch (e) { console.warn('Quadra em 3D indisponível, seguindo com a imagem.', e); }
  }
  if (partida) {
    const vai = () => folga(monta3D, { timeout: 1500 });
    if (document.readyState === 'complete') vai(); else addEventListener('load', vai);
  }

  /* topo cheio e botão flutuante conforme a página anda */
  const capa = partida ? jogo : $('.abre');           // na versão em quadros, o topo fica cheio logo depois da capa
  function moldura() { topo.classList.toggle('cheio', capa.getBoundingClientRect().bottom < 84); flutua.classList.toggle('vale', jogo.getBoundingClientRect().bottom < innerHeight * .5); }
  addEventListener('scroll', moldura, { passive: true }); moldura();
  if ('IntersectionObserver' in window) new IntersectionObserver(([e]) => flutua.classList.toggle('some', e.isIntersecting), { rootMargin: '0px 0px -30% 0px' }).observe($('.zap .bt'));

  /* ============ linhas pintadas quando a seção aparece ============ */
  const pinta = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('pintou'); pinta.unobserve(e.target); } }), { rootMargin: '0px 0px -18% 0px' });
  $$('[data-pinta]').forEach(e => pinta.observe(e));

  /* ============ a bola da quadra plana vai para onde a pessoa aponta ============ */
  (() => {
    const q = $('.quadra'), bola = $('.bolinha'), cels = $$('.cel', q); if (!bola) return;
    bola.innerHTML = '<i></i><b></b>'; const sombra = $('i', bola), b = $('b', bola); let atual = null, x = 0, y = 0;
    const alvo = c => { const r = c.getBoundingClientRect(), o = q.getBoundingClientRect(); const grande = c.matches('.cel--aulas,.cel--loc');
      if (innerWidth < 900) return grande ? [r.right - o.left - 42, r.bottom - o.top - 54] : [r.right - o.left - 26, r.bottom - o.top - 24];
      return [r.right - o.left - 40, r.top - o.top + (grande ? -34 : 6)]; };
    function vai(c, seco) {
      if (c === atual) return; atual = c; const [nx, ny] = alvo(c), d = Math.hypot(nx - x, ny - y), dur = clamp(260 + d * .7, 380, 820), alt = clamp(d * .28, 46, 170);
      if (seco || calmo) { [bola, b, sombra].forEach(e => e.getAnimations && e.getAnimations().forEach(a => a.cancel())); bola.style.transform = `translate(${nx}px,${ny}px)`; }
      else {
        const o = { duration: dur, fill: 'both' };
        bola.animate([{ transform: `translate(${x}px,${y}px)` }, { transform: `translate(${nx}px,${ny}px)` }], { ...o, easing: 'linear' });
        const sobe = [{ transform: 'none', easing: 'cubic-bezier(.2,.6,.5,1)' }, { transform: `translateY(${-alt}px) scale(1.5)`, offset: .42, easing: 'cubic-bezier(.5,0,.8,.4)' }, { transform: 'none', offset: .8, easing: 'cubic-bezier(.2,.6,.5,1)' }, { transform: `translateY(${-alt * .16}px) scale(1.08)`, offset: .9, easing: 'cubic-bezier(.5,0,.8,.4)' }, { transform: 'none' }];
        b.animate(sobe, o); sombra.animate([{ transform: 'scale(.9)', opacity: 1 }, { transform: `translate(${alt * .3}px,${alt * .22}px) scale(1.25)`, opacity: .45, offset: .42 }, { transform: 'scale(.9)', opacity: 1, offset: .8 }, { transform: 'scale(.95)', opacity: .9, offset: .9 }, { transform: 'scale(.9)', opacity: 1 }], o);
        setTimeout(() => som.toca('quique', .5), dur * .8);
      }
      x = nx; y = ny;
    }
    // no começo, ao girar o celular ou mudar a janela: a bola vai para o lugar dela depois que a quadra se acomoda
    const acomoda = () => { const c = atual || cels[0]; atual = null; vai(c, true); };
    if (window.ResizeObserver) new ResizeObserver(acomoda).observe(q); else acomoda();
    if (matchMedia('(hover: hover)').matches) cels.forEach(c => c.addEventListener('pointerenter', () => vai(c)));
    cels.forEach(c => { c.addEventListener('click', () => vai(c)); c.addEventListener('focusin', () => vai(c)); });
    if (matchMedia('(hover: none)').matches) addEventListener('scroll', () => {
      const r = q.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return; const m = innerHeight * .46; let melhor = null, dist = 1e9;
      cels.forEach(c => { const k = c.getBoundingClientRect(), d = Math.abs((k.top + k.bottom) / 2 - m); if (d < dist - 1) { dist = d; melhor = c; } }); if (melhor) vai(melhor);
    }, { passive: true });
  })();

  /* ============ marcar: a mensagem se escreve sozinha ============ */
  const marcar = (() => {
    const f = $('#ficha'), dias = $('#dias'), horas = $('#horas'), msg = $('#msg'), enviar = $('#enviar');
    const SEM = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'], MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
    const v = n => { const e = f.elements[n]; return e ? e.value : ''; };
    const lista = [];                                // próximos 7 dias
    function vagas(i) {                              // horários de início que cabem no funcionamento
      const { h } = agora(), [a, b] = HORARIO[lista[i].getUTCDay()], dur = v('tipo') === 'quadra' && v('tempo') === '2 horas' ? 2 : 1, r = [];
      for (let k = a; k + dur <= b; k++) if (i > 0 || k > h) r.push(k); return r;
    }
    function poeDias() {
      const { d } = agora(); lista.length = 0; for (let i = 0; i < 7; i++) lista.push(mais(d, i));
      $$('label,p', dias).forEach(e => e.remove());
      lista.forEach((x, i) => {
        const l = document.createElement('label'), r = document.createElement('input'), s = document.createElement('span'); r.type = 'radio'; r.name = 'dia'; r.value = i; r.disabled = !vagas(i).length;
        r.setAttribute('aria-label', `${i === 0 ? 'hoje, ' : i === 1 ? 'amanhã, ' : ''}${SEMANA[x.getUTCDay()]}, ${x.getUTCDate()} de ${MES[x.getUTCMonth()]}${feriado(x) ? ', feriado' : ''}`);
        s.innerHTML = `<small>${i === 0 ? 'hoje' : i === 1 ? 'amanhã' : SEM[x.getUTCDay()]}</small><b>${x.getUTCDate()}</b><small>${feriado(x) ? 'feriado' : MES[x.getUTCMonth()].slice(0, 3)}</small>`; l.append(r, s); dias.append(l);
      });
      const p = document.createElement('p'); p.className = 'aviso-dia'; p.hidden = true; p.textContent = 'É feriado: o horário pode mudar. A Pleno confirma no WhatsApp.'; dias.append(p);
      const livre = $$('input', dias).find(r => !r.disabled); if (livre) livre.checked = true;
    }
    let hora = 19;                                   // preferência: guardada ao trocar de dia
    function poeHoras() {
      const i = +v('dia') || 0, vs = vagas(i); $$('label', horas).forEach(e => e.remove());
      const perto = vs.includes(hora) ? hora : vs.reduce((m, k) => Math.abs(k - hora) < Math.abs(m - hora) ? k : m, vs[0]);
      vs.forEach(k => { const l = document.createElement('label'); l.innerHTML = `<input type="radio" name="hora" value="${k}"${k === perto ? ' checked' : ''}><span>${k}h</span>`; horas.append(l); });
      $('.aviso-dia', dias).hidden = !feriado(lista[i]);
    }
    function escreve() {
      const t = v('tipo'), nome = v('nome').trim(); let s;
      if (t === 'evento') { const e = v('evento').trim(); s = `Oi, Pleno! Quero conversar sobre um evento na quadra${e ? `: ${e.replace(/[.\s]+$/, '')}` : ''}.`; }
      else {
        const d = lista[+v('dia') || 0], q = `${SEMANA[d.getUTCDay()]}, ${d.getUTCDate()}/${String(d.getUTCMonth() + 1).padStart(2, '0')}, às ${v('hora')}h`;
        const nivel = $(`input[name=nivel]:checked + span`, f).textContent;
        s = t === 'aula' ? `Oi, Pleno! Quero marcar uma aula de tênis para ${v('quem')}. ${nivel}. Tem vaga ${q}?` : `Oi, Pleno! Quero alugar a quadra por ${v('tempo')}, jogo de ${v('jogo')}. Está livre ${q}?`;
        s += v('plano') ? ` Vou usar o ${v('plano')}.` : ' Quanto fica?';
      }
      if (nome) s += ` Meu nome é ${nome}.`;
      if (msg.textContent !== s) { msg.textContent = s; pulsa(msg, [{ transform: 'translateY(5px)' }, { transform: 'none' }], 300); }
      enviar.href = zap(s);
    }
    function arruma() {
      const t = v('tipo'), cri = v('quem') === 'criança'; $$('input[name=nivel] + span', f).forEach(e => { e.dataset.a ??= e.textContent; e.textContent = cri ? e.dataset.c : e.dataset.a; });
      $('.so-aula', f).hidden = t !== 'aula'; $('.so-quadra', f).hidden = t !== 'quadra'; $('.so-evento', f).hidden = t !== 'evento'; dias.hidden = horas.hidden = $('#plano').hidden = t === 'evento';
      $$('input', dias).forEach((r, i) => { r.disabled = !vagas(i).length; if (r.disabled && r.checked) { r.checked = false; const n = $$('input', dias).find(x => !x.disabled); if (n) n.checked = true; } });
      $('.aviso-plano', f).textContent = t === 'quadra' && v('plano') === 'Wellhub' ? 'Pela Wellhub, todo mundo que for jogar precisa ter o plano.' : '';
      poeHoras(); escreve();
    }
    f.addEventListener('change', e => { if (e.target.name === 'hora') { hora = +e.target.value; escreve(); } else if (e.target.type === 'radio') arruma(); });
    f.addEventListener('input', e => { if (e.target.type === 'text') escreve(); });
    f.addEventListener('submit', e => { e.preventDefault(); enviar.click(); });
    enviar.addEventListener('click', () => { placar(5); });      // marcou, ganhou do sofá
    poeDias(); arruma();
    const escolhe = (n, val) => { const r = $$(`input[name=${n}]`, f).find(x => x.value === String(val)); if (r && !r.disabled) r.checked = true; };
    return {
      refaz() {                                      // some o que passou, fica o que a pessoa já tinha escolhido
        const dia = lista[+v('dia') || 0], foco = document.activeElement; poeDias(); escolhe('dia', lista.findIndex(x => +x === +dia)); arruma();
        if (foco && !foco.isConnected) { const r = $(`input[name=${foco.name}]:checked`, f); if (r) r.focus({ preventScroll: true }); }
      },
      quero(t) { escolhe('tipo', t); arruma(); },
      quando(d, h) { if (v('tipo') === 'evento') escolhe('tipo', 'aula'); hora = h; escolhe('dia', d); arruma(); }
    };
  })();

  /* "Amanhã eu começo." -> amanhã que horas? */
  function amanha() {
    const casa = $('#amanha'), am = mais(agora().d, 1), [a, b] = HORARIO[am.getUTCDay()], hs = b - a > 6 ? [7, 12, 18, 20].filter(h => h >= a && h < b) : [a, a + 1, a + 2, a + 3].filter(h => h < b);
    casa.replaceChildren(...hs.map(h => { const l = document.createElement('a'); l.href = '#marcar'; l.dataset.dia = 1; l.dataset.hora = h; l.textContent = `${h}h`; l.setAttribute('aria-label', `Marcar amanhã às ${h}h`); return l; }));
    if (!hs.length) { const l = document.createElement('a'); l.href = '#marcar'; l.textContent = 'Ver os dias'; l.style.flex = 'none'; l.style.maxWidth = 'none'; casa.append(l); }
  }
  amanha();

  /* ============ rodapé: as raquetes que formam PLENO (montadas quando o navegador está à toa) ============ */
  (() => {
    const L = window.PLENO_LETRAS, casa = $('#raquetes'); if (!L || !casa) return;
    const CX = 100, CY = 122, RX = 80, RY = 106, NV = 15, NH = 19, NOTAS = [196, 246.94, 293.66, 369.99, 440], SVG = 'http://www.w3.org/2000/svg';
    const no = (n, a, pai) => { const e = document.createElementNS(SVG, n); for (const k in a) e.setAttribute(k, a[k]); pai && pai.append(e); return e; };
    const monta = i => {
      const letra = 'PLENO'[i]; if (i < 4) folga(() => monta(i + 1), { timeout: 600 });
      const bt = document.createElement('button'); bt.type = 'button'; bt.setAttribute('aria-label', `Raquete com a letra ${letra}`);
      const s = no('svg', { viewBox: '0 0 200 430', 'aria-hidden': 'true' }), d = L[letra], esc = Math.min(116 / d.w, 126 / d.h), id = `lt${i}`;
      const g = no('g', { transform: `rotate(${[-5, 3, -2, 4, -4][i]} ${CX} ${CY})` }, s), defs = no('defs', {}, g), cp = no('clipPath', { id }, defs);
      no('path', { d: d.d, 'clip-rule': 'evenodd', transform: `translate(${CX - d.w * esc / 2 - d.x * esc} ${CY - d.h * esc / 2 - d.y * esc}) scale(${esc})` }, cp);
      const fio = no('g', { stroke: '#a7aab3', 'stroke-opacity': '.62', 'stroke-width': 1.7, fill: 'none' }, g), tinta = no('g', { 'clip-path': `url(#${id})` }, g);
      no('rect', { x: 0, y: 0, width: 200, height: 260, fill: '#4ac9cf', 'fill-opacity': '.34' }, tinta);
      const gt = no('g', { stroke: '#fff', 'stroke-width': 6.4, fill: 'none' }, tinta), v = [];
      for (let k = 0; k < NH; k++) { const y = CY - RY + 2 * RY * (k + 1) / (NH + 1), w = RX * Math.sqrt(1 - ((y - CY) / RY) ** 2), p = `M${CX - w} ${y}H${CX + w}`; no('path', { d: p }, fio); no('path', { d: p }, gt); }
      for (let k = 0; k < NV; k++) { const x = CX - RX + 2 * RX * (k + 1) / (NV + 1), h = RY * Math.sqrt(1 - ((x - CX) / RX) ** 2), o = { x, a: CY - h, b: CY + h, els: [no('path', {}, fio), no('path', {}, gt)], amp: 0, t: 0 }; o.els.forEach(e => e.setAttribute('d', `M${x} ${o.a}V${o.b}`)); v.push(o); }
      no('path', { d: 'M36 190C46 228 86 246 92.500 296M164 190C154 228 114 246 107.500 296', stroke: '#1c9d89', 'stroke-width': 12, fill: 'none' }, g);
      no('ellipse', { cx: CX, cy: CY, rx: RX + 4, ry: RY + 4, stroke: '#21bda5', 'stroke-width': 13, fill: 'none' }, g);
      no('path', { d: 'M100 286V414', stroke: '#fff', 'stroke-width': 25, fill: 'none' }, g);
      for (let k = 0; k < 7; k++) no('path', { d: `M87.500 ${306 + k * 15}L112.500 ${298 + k * 15}`, stroke: '#a7aab3', 'stroke-width': 2.4 }, g);
      no('path', { d: 'M84.500 416H115.500', stroke: '#21bda5', 'stroke-width': 9 }, g);
      bt.append(s); casa.append(bt);

      let viva = 0;
      const vibraCordas = t => {
        let anda = false; for (const o of v) { if (o.amp < .15) { if (o.amp) { o.amp = 0; o.els.forEach(e => e.setAttribute('d', `M${o.x} ${o.a}V${o.b}`)); } continue; } anda = true; const k = (t - o.t) / 1000, dx = o.amp * Math.sin(k * 58) * Math.exp(-k * 3.6) * 2; if (k > 1.4) o.amp = .1; o.els.forEach(e => e.setAttribute('d', `M${o.x} ${o.a}Q${o.x + dx} ${CY} ${o.x} ${o.b}`)); }
        viva = anda ? requestAnimationFrame(vibraCordas) : 0;
      };
      const belisca = (o, amp) => { if (calmo) return; o.amp = amp; o.t = performance.now(); if (!viva) viva = requestAnimationFrame(vibraCordas); };
      const local = e => { const r = s.getBoundingClientRect(); return (e.clientX - r.left) / r.width * 200; }; let ux = null;
      bt.addEventListener('pointermove', e => { const x = local(e); if (ux !== null) v.forEach(o => { if ((o.x - ux) * (o.x - x) < 0) belisca(o, clamp(Math.abs(x - ux) * .7, 3, 9)); }); ux = x; });
      bt.addEventListener('pointerleave', () => { ux = null; });
      bt.addEventListener('click', e => { const x = e.clientX ? local(e) : CX; v.forEach(o => belisca(o, 11 * Math.exp(-(((o.x - x) / 46) ** 2)))); som.dedilha(NOTAS[i]); vibra(10); });
    };
    folga(() => monta(0), { timeout: 1200 });
  })();

  addEventListener('load', () => folga(confereFuso, { timeout: 4000 }));
  raiz.dataset.pronto = '1';                       // avisa o index.html que tudo carregou
})();
