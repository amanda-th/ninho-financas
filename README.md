<p align="center">
  <img src="assets/icons/icon-192.png" alt="ícone da calopsita do app ninho" width="110" />
</p>

<h1 align="center">ninho ⋆˚꩜｡</h1>

<p align="center">
  <em>seu cantinho acolhedor para organizar entradas, saídas, contas fixas e a fatura do cartão — sem cara de planilha pesada ♡</em>
</p>

<p align="center">
  <a href="https://financas-e5595.web.app"><img src="https://img.shields.io/badge/acessar%20app-financas--e5595.web.app-f5a9ad?style=flat-square&labelColor=fdebd3&logo=firebase&logoColor=a8374a" alt="acessar app" /></a>
  <img src="https://img.shields.io/badge/pwa-pronto%20para%20instalar-efcfb5?style=flat-square&labelColor=fdebd3&logo=pwa&logoColor=5a3418" alt="pwa" />
  <img src="https://img.shields.io/badge/javascript-es6%20modules-f5a9ad?style=flat-square&labelColor=fdebd3&logo=javascript&logoColor=a8374a" alt="javascript" />
  <img src="https://img.shields.io/badge/chart.js-gr%C3%A1fico%20din%C3%A2mico-efcfb5?style=flat-square&labelColor=fdebd3&logo=chartdotjs&logoColor=5a3418" alt="chart.js" />
</p>

<p align="center">
  <img src="assets/readme/desktop-ice-cream.png" alt="tela principal do ninho no computador no tema ice cream" width="100%" />
</p>

---

## o que é o ninho? ˖ ࣪⊹

o **ninho** é um aplicativo web instalável (**pwa / android twa**) feito para cuidar das suas finanças pessoais de um jeito leve, visual e sem burocracia: **entradas**, **saídas no cartão de crédito, pix/débito e boletos**, **contas fixas mensais** e **controle de parcelas** em um só lugar.

você pode abrir e usar **na hora, sem cadastro obrigatório** — tudo fica salvo no seu dispositivo (`localStorage`). quando quiser sincronizar entre celular e computador, basta criar uma conta com **google** ou **e-mail** e seus dados sobem automaticamente para a nuvem ☁.

---

## funcionalidades ✧

<table>
  <tr>
    <td width="52%" valign="middle">
      <h3>💸 entradas, saídas & resumo completo do mês</h3>
      <p>registre tanto <strong>entradas</strong> (salário/mesada, freela, presente/reembolso) quanto <strong>saídas</strong> separadas por forma de pagamento: <strong>cartão de crédito</strong>, <strong>pix / débito</strong> e <strong>boleto / conta fixa</strong>.</p>
      <p>o painel mostra em tempo real <strong>entradas</strong>, <strong>saídas</strong> e <strong>saldo livre do mês</strong>, mantendo um bloco dedicado para a <strong>fatura do cartão</strong> com barra de progresso, meta e resumo separado de pix e boletos.</p>
    </td>
    <td width="48%" align="center">
      <img src="assets/readme/mobile-ice-cream.png" alt="visualização do ninho no celular" height="440" />
    </td>
  </tr>
  <tr>
    <td width="48%" align="center">
      <img src="assets/readme/config-paletas.png" alt="modal de configurações com seletor visual de paletas de cores" width="100%" />
    </td>
    <td width="52%" valign="middle">
      <h3>🎨 seletor visual de temas com prévia ao vivo</h3>
      <p>escolha entre <strong>6 paletas suaves</strong> vendo as 5 cores reais de cada tema antes mesmo de salvar.</p>
      <p>ao clicar em qualquer cartão, a interface inteira mostra uma <strong>pré-visualização ao vivo</strong> (e volta para o tema anterior se você fechar sem salvar). todas as paletas têm contraste acessível (wcag) e adaptam o gráfico, a scrollbar arredondada e a barra do pwa.</p>
    </td>
  </tr>
  <tr>
    <td width="52%" valign="middle">
      <h3>☁ uso livre + nuvem opcional com google</h3>
      <p>nenhuma tela bloqueando sua entrada: abra e comece a usar imediatamente com armazenamento local.</p>
      <p>quando quiser acessar de qualquer celular ou computador, conecte com <strong>google</strong> ou <strong>e-mail e senha</strong> — o app migra automaticamente seus lançamentos, configurações e contas fixas locais para sua conta privada no firebase.</p>
    </td>
    <td width="48%" align="center">
      <img src="assets/readme/auth-modal.png" alt="modal de conta na nuvem com google e e-mail" width="100%" />
    </td>
  </tr>
  <tr>
    <td colspan="2">
      <h3>⚡ feito para o dia a dia</h3>
      <ul>
        <li><strong>contas fixas mensais & status pago/pendente:</strong> cadastre contas recorrentes (internet, celular, assinaturas) com dia de vencimento e marque como <code>pago ✓</code> em 1 clique todo mês — além de poder alternar <code>pago ✓</code> / <code>pendente</code> em qualquer pix ou boleto direto no histórico.</li>
        <li><strong>ritmo ideal & ofensiva do cartão (pacing):</strong> divide o saldo restante da meta do cartão pelos dias até a virada do ciclo e calcula a ofensiva sem gastar com cota diária acumulada travada no saldo real disponível.</li>
        <li><strong>parcelas inteligentes (criar e apagar juntas):</strong> agenda todas as parcelas futuras respeitando meses de 28/29/30/31 dias e, se você apagar uma compra parcelada lançada por engano, remove automaticamente todas as parcelas relacionadas de uma vez.</li>
        <li><strong>gráfico por categoria & filtros rápidos:</strong> rosca interativa do chart.js por categoria (incluindo <em>contas / fixas</em>) e filtros em pílula no histórico (<code>todos</code>, <code>entradas</code>, <code>crédito</code>, <code>pix</code>, <code>boletos</code> e <code>pendentes</code>).</li>
        <li><strong>atalhos rápidos & csv:</strong> 3 botões personalizáveis para lançamentos frequentes e importação/exportação em <code>.csv</code> com suporte a tipo, forma de pagamento e status de pagamento.</li>
        <li><strong>responsivo, fluido e instalável:</strong> coluna única no celular, painel em 2 colunas com formulário fixo no computador, animações suaves em modais/botões (com botão <code>✕</code> e suporte ao voltar do celular) e pwa + android twa em tela cheia hospedado no firebase hosting.</li>
      </ul>
    </td>
  </tr>
</table>

---

## paletas de cores ˖ ࣪

o **ninho** vem com **6 temas** que mudam toda a interface, o gráfico e a barra de rolagem:

<table>
  <tr>
    <td align="center" width="50%">
      <img src="assets/readme/tema-ice-cream.png" alt="tema ice cream" width="100%" /><br />
      <strong>ice cream ♡</strong> <sub>(padrão)</sub>
    </td>
    <td align="center" width="50%">
      <img src="assets/readme/tema-coral-teal.png" alt="tema coral teal" width="100%" /><br />
      <strong>coral teal ✧</strong>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="assets/readme/tema-lavender-dream.png" alt="tema lavender dream" width="100%" /><br />
      <strong>lavender dream ☁</strong>
    </td>
    <td align="center" width="50%">
      <img src="assets/readme/tema-ocean-pearl.png" alt="tema ocean pearl" width="100%" /><br />
      <strong>ocean pearl ˚₊</strong>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="assets/readme/tema-fresh-greens.png" alt="tema fresh greens" width="100%" /><br />
      <strong>fresh greens ❀</strong>
    </td>
    <td align="center" width="50%">
      <img src="assets/readme/tema-cozy-earth.png" alt="tema cozy earth" width="100%" /><br />
      <strong>cozy earth ☾</strong>
    </td>
  </tr>
</table>

---

## tecnologias ⋆˚࿔

| área | tecnologias / bibliotecas |
| :--- | :--- |
| **interface** | html5, css3 (grid, flexbox, css variables, `@starting-style`), javascript vanilla (es6 modules) |
| **tipografia & ícones** | [fredoka](https://fonts.google.com/specimen/Fredoka) (google fonts), [phosphor icons](https://phosphoricons.com/), paletas via [coolors](https://coolors.co/) |
| **visualização** | [chart.js](https://www.chartjs.org/) |
| **nuvem & auth** | firebase hosting, firebase authentication (google e e-mail/senha), firebase realtime database (isolamento por `uid`) |
| **offline & pwa** | `localStorage` (modo livre), web app manifest, service worker, digital asset links (twa android) |

---

## organização do projeto ₍ᐢ•ﻌ•ᐢ₎

```text
.
├── index.html          <- estrutura da interface, formulários, modais e seletor de paletas
├── style.css           <- temas, layout responsivo, animações fluidas e scrollbar personalizada
├── manifest.json       <- metadados do pwa (nome, cores e ícones adaptativos)
├── sw.js               <- service worker para instalação e cache offline
├── firebase.json       <- configuração do firebase hosting e cabeçalhos de cache
├── .firebaserc         <- vínculo com o projeto firebase
├── .well-known/
│   └── assetlinks.json <- digital asset links do app android (twa em tela cheia)
├── assets/
│   ├── icons/          <- ícones da calopsita do ninho (svg vetorizado, 192×192 e 512×512)
│   └── readme/         <- capturas de tela e prévia dos temas para o readme
├── README.md
└── js/
    ├── app.js          <- lógica principal (entradas/saídas, contas fixas, filtros, auth e pacing)
    ├── local.js        <- persistência local (localstorage) para uso sem conta
    ├── firebase.js     <- inicialização do firebase auth e realtime database
    ├── datas.js        <- cálculo de ciclos, virada da fatura e fuso local
    ├── grafico.js      <- gráfico de rosca sincronizado com as cores de cada tema
    └── csv.js          <- importação e exportação em csv (com tipo, meio e status)
```

---

## rodando localmente ⋆｡˚

como o app usa módulos es6 e service worker, rode um servidor local na pasta do projeto:

```bash
python -m http.server 8000
```

depois abra `http://localhost:8000` no navegador ♡
