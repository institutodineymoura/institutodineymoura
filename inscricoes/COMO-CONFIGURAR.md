# Inscrições com taxa (Pix pelo Mercado Pago) — como configurar

> Situação: o código da planilha está pronto (este `Codigo.gs`). A parte do **site** (botão "Fazer inscrição", tela do Pix e confirmação) ainda **não está no `index.html`**. Ela precisa ser refeita e ligada ao endereço `/exec` quando a planilha estiver configurada. Veja o `CLAUDE.md` na raiz do repositório.

No site, o card do **Atendimento psicológico** (Adultos) vai mostrar **"Inscrições abertas · R$ 10"** e o botão **"Fazer inscrição"**.

1. A pessoa preenche nome, telefone, data de nascimento e e-mail, e marca que entendeu que **a inscrição não garante vaga e não é devolvida**.
2. O site mostra um **Pix de R$ 10,00** (QR Code e Copia e Cola), válido por 30 minutos.
3. Quando o pagamento cai, a tela muda sozinha para **"Pagamento confirmado! Sua inscrição foi feita."**
4. A inscrição aparece na planilha como **Pago**, e chega um e-mail para **institutodineymoura@gmail.com**.

Quem não paga **não fica inscrito**: na planilha, essa linha aparece como "Aguardando pagamento" e depois "Expirado", em cinza.

## 1. Pegar a chave do Mercado Pago (Access Token)

Use a conta do Mercado Pago que vai **receber** o dinheiro. Pode ser feito pelo **navegador do celular** (não pelo app), ou pelo computador.

1. Entre em <https://www.mercadopago.com.br/developers> com essa conta.
2. Clique em **Suas integrações → Criar aplicação**. Dê um nome, ex.: **Site Instituto Diney Moura**.
   - Tipo de solução: **Pagamentos online**. Produto: **Checkout Transparente / API de Pagamentos**.
3. Dentro da aplicação, abra **Credenciais de produção** e ative, se for pedido. No campo Website, use `https://institutodineymoura.com.br`.
4. Copie o **Access Token** (começa com `APP_USR-`).
5. A conta precisa ter uma **chave Pix cadastrada no Mercado Pago**.

**Importante:** o Access Token é como uma senha da conta. **Não mande para ninguém, nem por WhatsApp ou e-mail, nem para o Claude.** Ele vai só nas Propriedades do script (passo 2.5).

## 2. Criar a planilha (uns 10 minutos, de preferência no computador)

1. Entre no Google com **institutodineymoura@gmail.com**.
2. Crie uma planilha nova em <https://sheets.new> com o nome **Inscrições pagas**.
3. **Extensões → Apps Script**: apague tudo, cole o `Codigo.gs` desta pasta (`inscricoes`) e salve.
4. Escolha a função **configurar** → **Executar** → autorize (Avançado → Acessar → Permitir). Clique **OK** no "Pronto!" que aparece na planilha.
5. No Apps Script, clique na **engrenagem (Configurações do projeto)** → role até **Propriedades do script** → **Adicionar propriedade**:
   - Propriedade: `MP_ACCESS_TOKEN`
   - Valor: o Access Token do passo 1
   - **Salvar propriedades do script**
6. **Implantar → Nova implantação** → engrenagem → **App da Web** → Executar como: **Eu** → Quem pode acessar: **Qualquer pessoa** → **Implantar**.
7. Copie o endereço que termina em `/exec`. Ele vai no `index.html`, em `const INSCRICOES_URL='...'`.

## 3. No dia a dia

Aba **Inscrições**:

| Coluna | O que é |
|---|---|
| Pagamento | Aguardando pagamento → **Pago** (verde), ou Expirado (cinza). |
| Pago em | Data e hora em que o Pix caiu. |
| ID Mercado Pago | Número do pagamento, para conferir no app do Mercado Pago. |
| Situação | Uso da equipe: Na fila, Chamado, Em atendimento, Desistiu, Encerrado. |
| Anotações da equipe | Livre. |

- **Filtre por "Pago"** para ver a fila de verdade, em ordem de inscrição.
- Se alguém pagou e fechou a página antes da confirmação, a planilha confere sozinha **a cada 10 minutos**. Para conferir na hora: menu **Inscrições → Atualizar pagamentos agora**.
- Para **mudar o valor** ou **ligar a taxa em outro serviço**, altere `SERVICOS` no começo do script, salve e publique uma **Nova versão** (Implantar → Gerenciar implantações → lápis → Nova versão).

## Observações

- A taxa de inscrição **não é devolvida**, mesmo que a pessoa não seja chamada (regra do Instituto).
- O Mercado Pago pode cobrar uma tarifa sobre cada Pix recebido. Confira as tarifas da sua conta no app.
