// Refaz as imagens paradas de img/cena/ fotografando a própria cena em 3D (rode depois de "npm run construir").
// Uso: npm install · npx playwright install chromium · npm run fotos
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const SITE = path.resolve(__dirname, '../..'), SAIDA = process.argv[2] ? path.resolve(process.argv[2]) : path.join(SITE, 'img/cena');

// nome, largura, altura, câmera (momento da partida), pontos já feitos, segundos de movimento antes da foto
const FOTOS = [
  ['p-0', 1600, 900, 0, 0, .42],    // abertura no computador
  ['t-0', 1600, 1200, 0, 0, .42],   // abertura no iPad deitado
  ['r-0', 900, 1600, 0, 0, .36],    // abertura no celular em pé
  ['q-1', 720, 960, 1, 1, 1.6], ['q-2', 720, 960, 2, 2, 2.6], ['q-3', 720, 960, 3, 3, 3.2], ['q-4', 720, 960, 4, 4, 3.9],
  ['q-5', 720, 960, 6, 5, 5.4], ['q-5l', 1400, 900, 6, 5, 5.4],   // final em pé e deitado
];

const PAGINA = `<!DOCTYPE html><style>html,body,div{margin:0;height:100%;overflow:hidden;background:#081110}canvas{display:block;width:100%;height:100%}</style>
<div><canvas></canvas></div><script src="/js/quadra3d.js"></script><script>
const img = src => new Promise((ok, erro) => { const i = new Image(); i.onload = () => ok(i); i.onerror = erro; i.src = src; });
(async () => {
  const [bin, luz, logo] = await Promise.all([fetch('/3d/quadra.bin').then(r => r.arrayBuffer()), img('/3d/luz.webp'), img('/img/logo-parede.webp')]);
  const cena = await PlenoQuadra.criarQuadra(document.querySelector('canvas'), { bin, luz, logo, dprMax: 1 }); cena.liga(false); window.cena = cena;
})();
</script>`;

(async () => {
  fs.mkdirSync(SAIDA, { recursive: true });
  const nav = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), pag = await nav.newPage();
  await pag.route('http://quadra.local/**', r => {
    const p = decodeURIComponent(new URL(r.request().url()).pathname);
    return p === '/' ? r.fulfill({ contentType: 'text/html; charset=utf-8', body: PAGINA }) : r.fulfill({ path: path.join(SITE, p) });
  });
  for (const [nome, width, height, camera, feitos, segundos] of FOTOS) {
    await pag.setViewportSize({ width, height }); await pag.goto('http://quadra.local/'); await pag.waitForFunction(() => window.cena, null, { timeout: 60000 });
    await pag.evaluate(([c, f, s]) => { cena.tamanho(); cena.quadroFixo(c, f, s); }, [camera, feitos, segundos]);
    const png = (await pag.screenshot()).toString('base64');
    const webp = await pag.evaluate(async png => {
      const i = new Image(); i.src = 'data:image/png;base64,' + png; await i.decode();
      const t = document.createElement('canvas'); t.width = i.width; t.height = i.height; t.getContext('2d').drawImage(i, 0, 0);
      return t.toDataURL('image/webp', .82).split(',')[1];
    }, png);
    fs.writeFileSync(path.join(SAIDA, nome + '.webp'), Buffer.from(webp, 'base64')); console.log(nome, `${width}x${height}`);
  }
  await nav.close();
})();
