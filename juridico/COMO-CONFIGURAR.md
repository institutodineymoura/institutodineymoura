# Agendamento do atendimento jurídico — como configurar

Quem clica em **"Agendar horário"** no site escolhe um dia (quarta ou sábado) e um horário livre e preenche:
nome completo, telefone (WhatsApp), data de nascimento, assunto e uma breve descrição do caso.
Tudo vai para a planilha **Agendamentos jurídicos**, que é **separada** da planilha de avisos.

- Cada horário só pode ter **uma pessoa**. Horário ocupado aparece **riscado** no site, como indisponível.
- **Agendamento presencial** (a pessoa foi até o Instituto): digite uma linha na aba **Agendamentos**. O horário fica indisponível no site na hora.
- A cada agendamento feito pelo site chega um e-mail em **institutodineymoura@gmail.com**, com um link para confirmar com a pessoa pelo WhatsApp.

## 1. Criar a planilha (uma vez só, uns 10 minutos)

1. Entre no Google com **institutodineymoura@gmail.com**.
2. Crie uma planilha nova em <https://sheets.new> e dê o nome **Agendamentos jurídicos**.
3. No menu, clique em **Extensões → Apps Script**.
4. Apague tudo o que estiver escrito, cole o conteúdo do arquivo `Codigo.gs` (desta pasta `juridico`) e clique no disquete (**Salvar**).
5. Na barra de cima, escolha a função **configurar** e clique em **Executar**.
   - O Google vai pedir autorização. Escolha a conta do Instituto.
   - Se aparecer "O Google não verificou este app", clique em **Avançado → Acessar (não seguro)** → **Permitir**.
   - Ao terminar, a mensagem **"Pronto!"** aparece na aba da **planilha**: clique em **OK** lá.
6. A planilha passa a ter três abas: **Agendamentos**, **Horários** e **Sem atendimento**.

## 2. Ligar a planilha ao site

1. No Apps Script, clique em **Implantar → Nova implantação**.
2. Na engrenagem, escolha **App da Web**.
3. Em **Executar como**: **Eu (institutodineymoura@gmail.com)**. Em **Quem pode acessar**: **Qualquer pessoa**.
4. Clique em **Implantar** e copie o endereço que termina em `/exec`.
5. Esse endereço vai no `index.html`, na linha `const JURIDICO_URL='';`. Enquanto estiver vazio, o botão "Agendar horário" não aparece no site.

## 3. Como usar no dia a dia

**Aba Agendamentos** — uma linha por atendimento:

| Coluna | O que é |
|---|---|
| Cadastrado em | Quando o agendamento foi feito (o site preenche sozinho). |
| Data | Dia do atendimento, ex.: 06/12/2026. |
| Dia | Preenchido sozinho (quarta-feira, sábado). |
| Horário | Escolha na listinha (ex.: 09:20). |
| Nome completo, Telefone, Nascimento | Dados da pessoa. |
| Área / Descrição do caso | Assunto e o que a pessoa contou. |
| Origem | Site, Presencial, WhatsApp ou Telefone. |
| Situação | Agendado, Compareceu, Faltou ou **Cancelado**. |
| Observações | Livre para a equipe. |

- **Agendamento presencial, por WhatsApp ou telefone:** preencha pelo menos **Data**, **Horário**, **Nome** e **Origem**. O horário some do site na hora.
- **Cancelou?** Mude a **Situação** para **Cancelado**: o horário volta a ficar livre no site.
- **Ver os horários livres sem abrir o site:** menu **Jurídico → Ver horários livres**.

**Aba Horários** — quais horários existem em cada dia da semana. Já vem com:

- **Quarta-feira:** 9h, 9h20, 9h40, 10h, 10h20, 10h40, 11h, 11h20, 11h40 e 12h.
- **Sábado:** 8h, 8h20, 8h40, 9h, 9h20, 9h40, 10h, 10h20, 10h40, 11h, 11h20, 11h40 e 12h.

Para mudar, edite essa aba: uma linha por horário (ex.: `Quarta-feira | 12:20`). Para tirar um horário, apague a linha.
Se incluir um horário novo, rode de novo **Jurídico → Configurar planilha** para ele entrar na listinha da aba Agendamentos.

**Aba Sem atendimento** — feriados e dias de folga. Coloque a data (ex.: 24/12/2026): esse dia não aparece no site.

**O site mostra as próximas 3 semanas.** Horários com menos de 1 hora de antecedência somem sozinhos.
Para mudar isso, altere `SEMANAS_A_FRENTE` e `ANTECEDENCIA_MIN` no começo do script.

## Privacidade

- O site só recebe **datas e horários ocupados**, nunca nomes ou dados das pessoas.
- Os dados ficam apenas na planilha, na conta do Instituto. Compartilhe a planilha só com quem faz os atendimentos.

## Se precisar mudar o script depois

Cole o código novo e salve. Depois: **Implantar → Gerenciar implantações → lápis (editar) → Versão: Nova versão → Implantar**.
Assim o endereço `/exec` continua o mesmo e o site não precisa mudar.
