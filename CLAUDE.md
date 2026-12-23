# Site do Instituto Diney Moura — guia para o Claude

Site institucional de um instituto beneficente (desde 2014) no bairro Cardoso, Belo Horizonte – MG.
Quem cuida do site é o Davi (conta GitHub `davisouzalopes`), amigo do Diney. Converse **em português**, em linguagem simples: ele não é programador.

## Regras de trabalho (combinadas com o Davi)

1. **Prévia antes de publicar.** Toda mudança no site é mostrada antes (imagem ou arquivo HTML para abrir no navegador). Só faça commit/push na `main` depois de ele dizer **"pode publicar"**.
2. **Publicar = push na `main`.** A Hostinger puxa a `main` sozinha e atualiza https://institutodineymoura.com.br em 1–2 minutos. Depois de publicar, confira se o site mudou. Já houve um caso em que a atualização automática travou. Se isso acontecer, o caminho é hPanel → Sites → institutodineymoura.com.br → Avançado → Git → Reimplantar.
3. **Este repositório é público, e a Hostinger publica tudo dele em `public_html`.** Nunca coloque senhas, tokens ou dados pessoais de atendidos aqui. O Access Token do Mercado Pago fica só nas "Propriedades do script" da planilha.
4. Não invente números, preços, nomes, depoimentos ou regras do instituto. Pergunte.
5. Teste em celular (390 px) e computador (1280 px e 1920 px). O topo tem layout próprio para celular, que não pode afetar o do computador.

## Estrutura

- `index.html`: o site inteiro num arquivo só. CSS e JS ficam embutidos, e o logo e a foto do topo vão em base64.
  - Textos das ações: objeto `TX` no script (Saiba mais de cada ação, mensagens de WhatsApp, preços do balé).
  - Desenhos das ações: objeto `ARTE` no script (nove cenas em SVG, 400 x 220, usadas nos cards e no topo das janelas). As miniaturas das peças do topo são os símbolos `m-pilates`, `m-bale`… no `<svg class="defs">`.
  - Peças do topo (`.h-pcs`): cada ação é uma peça que abre a mesma janela do "Saiba mais". Ação nova = peça nova aqui, entrada em `acoes`/`TX` e cena em `ARTE`.
  - Fachada do Instituto no fim da página: `<svg class="rua">`, desenhada a partir das fotos do Instagram.
  - Listas de avisos e de espera: `AVISOS_URL`, `AVISOS`, `ESPERA` e `LOTADO`.
  - Agendamento jurídico: `JURIDICO_URL` e `dialog#agendar`.
  - Contador de visitas: script no fim que manda `{tipo:'visita'}` para a planilha de avisos (`?naocontar` / `?contar`).
- Ícones: `favicon.ico`, `favicon-32/96.png`, `icon-192.png`, `icon-512*.png`, `apple-touch-icon.png`, `site.webmanifest`, `og-image.png` (prévia de compartilhamento).
- `avisos/`: Apps Script da planilha **"Avisos do site"** (listas "Quero ser avisado" e de espera, mais o contador de visitas).
- `juridico/`: Apps Script da planilha **"Agendamentos jurídicos"** (quartas 9h–12h e sábados 8h–12h, de 20 em 20 min, uma pessoa por horário).
- `inscricoes/`: Apps Script da planilha **"Inscrições pagas"** (Pix Mercado Pago). **Ainda não ligado ao site** (ver Pendências).

Cada pasta tem um `COMO-CONFIGURAR.md`. Os scripts ficam na conta Google **institutodineymoura@gmail.com** (com "to"; existe uma conta parecida sem "to" que não deve ser usada).
Para atualizar um script: colar o código → Implantar → Gerenciar implantações → lápis → **Nova versão** (o endereço `/exec` não muda) → rodar `configurar` (o "Pronto!" aparece na planilha e pede OK).

## Identidade visual

- Cores do logo (peças de quebra-cabeça): vermelho `#e3342f`, amarelo `#f2c500`, verde-água `#3fb39a`, azul `#2f78c8`. Preto `#141414`, fundo claro `#f6f3ec`. As cores entram em áreas cheias: "Quem somos" azul, "Como ajudar" amarelo, contato céu azul-claro.
- O quebra-cabeça é a estrutura do site, sempre com a mesma peça (`#pc`: aba em cima e à direita, encaixe embaixo e à esquerda): topo, cards das ações, passagem entre as seções e botões do topo. O Davi pediu que pareçam peças de verdade.
- Fonte: Open Sans. Títulos misturam fina (300) e extra forte (800), como no logo ("INSTITUTO" fino, "DINEY Moura" forte).
- Os números do "Quem somos" imitam uma tabela de exame de vista (do maior para o menor, com as faixas verde e vermelha).
- Botões: preto = ação principal, contorno = secundária, verde do WhatsApp só para WhatsApp. Letra branca só sobre vermelho, azul ou preto; sobre amarelo e verde-água, letra preta.
- Etiquetas: **Gratuito** e **Preço social**, brancas sobre o desenho do card.
- Desenhos se mexem ao passar o mouse (no celular, quando o card aparece) e ficam parados para quem pede menos movimento no aparelho.
- Não usar cruz vermelha em desenhos (símbolo protegido da Cruz Vermelha).
- A aula de forró é de **dança**: o desenho é um casal dançando (`#o-casal`), e não instrumento (pedido do Davi).

## Conteúdo atual

- Contato: WhatsApp (31) 9344-3778 · R. José Ovídio Guerra, 260 – Cardoso, Belo Horizonte – MG, 30626-660 · seg–sex 07:00–12:00 e 13:00–21:50, sáb 08:00–12:00 · Instagram @institutodineymoura e @dineymoura · e-mail institutodineymoura@gmail.com (ainda não aparece no site).
- Pix para doação: 31985222946 — Diney de Moura Flaviano, Mercado Pago (botão "Copiar chave").
- Ações: Pilates (preço social) · Balé infantil (preço social; 3–6 e 7–10 anos; R$ 50/mês 1x, R$ 100/mês 2x) · Exame de vista (gratuito, lista de avisos de data) · Atendimento jurídico (gratuito, agendamento online) · Atendimento psicológico (gratuito; infantil "Em breve", adulto com vagas esgotadas e lista de espera) · Varal solidário (gratuito) · Curso de barbearia (gratuito, 60h) · Aulas de forró básico (gratuito, vagas esgotadas, lista de espera).
- Números: +14.900 pessoas atendidas · +2.300 exames de vista (no lugar de "Ações realizadas" até existir esse número) · +100 mil peças doadas, mais uma faixa menor com os demais números.
- A inauguração de 12/12 foi cancelada e tudo dela foi retirado. Não recoloque.

## Pendências (dezembro de 2026)

- **Inscrição paga do psicológico adulto (R$ 10, Pix Mercado Pago):** a planilha está pronta em `inscricoes/`. Falta o Davi e o Diney pegarem o Access Token e implantarem, e falta **refazer a parte do site**. Ela deve ter: botão "Fazer inscrição" no bloco Adultos do card do psicológico; formulário com nome, telefone, nascimento e e-mail; caixinha obrigatória "a taxa não garante vaga e não é devolvida"; tela com QR Code, Copia e Cola e contagem de 30 min, consultando `GET ?id=` a cada 5 s; tela "Pagamento confirmado". Enquanto `INSCRICOES_URL` estiver vazio, manter a lista de espera gratuita atual.
- Perguntas frequentes: as 4 respostas ainda estão entre colchetes.
- Transparência: "CNPJ, estatuto e diretoria: [inserir]"; os cards "Prestação de contas" e "Galeria de ações" não levam a nada.
- "Como ajudar": o card ainda diz "Doe itens para o bazar" (não está decidido se o bazar continua ao lado do Varal); falta botão de WhatsApp no "Seja voluntário". A meta description ainda cita "bazar solidário".
- Sugestões em aberto: política de privacidade (LGPD), e-mail no contato, galeria de fotos, desligar o GitHub Pages (institutodineymoura.github.io) para não duplicar o site.
- Confirmar com o Davi se a versão corrigida de `juridico/Codigo.gs` (de 02/12) foi colada na planilha.
