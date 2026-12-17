<p align="center">
  <img src="assets/icons/icon-192.png" alt="ícone da calopsita do app ninho" width="110" />
</p>

<h1 align="center">ninho ⋆˚꩜｡</h1>

<p align="center">
  <em>seu cantinho acolhedor para organizar entradas, saídas, contas fixas e a fatura do cartão — sem cara de planilha pesada ♡</em>
</p>

<p align="center">
  <a href="https://financas-e5595.web.app"><img src="https://img.shields.io/badge/acessar%20app-financas--e5595.web.app-f5a9ad?style=flat-square&labelColor=fdebd3&logo=firebase&logoColor=a8374a" alt="Acessar app" /></a>
  <img src="https://img.shields.io/badge/PWA-pronto%20para%20instalar-efcfb5?style=flat-square&labelColor=fdebd3&logo=pwa&logoColor=5a3418" alt="PWA" />
  <img src="https://img.shields.io/badge/JavaScript-ES6%20Modules-f5a9ad?style=flat-square&labelColor=fdebd3&logo=javascript&logoColor=a8374a" alt="JavaScript" />
  <img src="https://img.shields.io/badge/Chart.js-gr%C3%A1fico%20din%C3%A2mico-efcfb5?style=flat-square&labelColor=fdebd3&logo=chartdotjs&logoColor=5a3418" alt="Chart.js" />
</p>

<p align="center">
  <img src="assets/readme/desktop-ice-cream.png" alt="Tela principal do ninho no computador no tema ice cream" width="100%" />
</p>

---

## o que é o ninho? ˖ ࣪⊹

O **ninho** é um aplicativo web instalável (**PWA / Android TWA**) feito para cuidar das suas finanças pessoais de um jeito leve, visual e sem burocracia: **entradas**, **saídas no cartão de crédito, Pix/débito e boletos**, **contas fixas mensais** e **controle de parcelas** em um só lugar.

Você pode abrir e usar **na hora, sem cadastro obrigatório** — tudo fica salvo no seu dispositivo (`localStorage`). Quando quiser sincronizar entre celular e computador, basta criar uma conta com **Google** ou **e-mail** e seus dados sobem automaticamente para a nuvem ☁.

---

## funcionalidades ✧

<table>
  <tr>
    <td width="52%" valign="middle">
      <h3>💸 entradas, saídas & resumo completo do mês</h3>
      <p>Registre tanto <strong>entradas</strong> (salário/mesada, freela, presente/reembolso) quanto <strong>saídas</strong> separadas por forma de pagamento: <strong>cartão de crédito</strong>, <strong>pix / débito</strong> e <strong>boleto / conta fixa</strong>.</p>
      <p>O painel mostra em tempo real <strong>entradas</strong>, <strong>saídas</strong> e <strong>saldo livre do mês</strong>, mantendo um bloco dedicado para a <strong>fatura do cartão</strong> com barra de progresso, meta e resumo separado de Pix e boletos.</p>
    </td>
    <td width="48%" align="center">
      <img src="assets/readme/mobile-ice-cream.png" alt="Visualização do ninho no celular" height="440" />
    </td>
  </tr>
  <tr>
    <td width="48%" align="center">
      <img src="assets/readme/config-paletas.png" alt="Modal de configurações com seletor visual de paletas de cores" width="100%" />
    </td>
    <td width="52%" valign="middle">
      <h3>🎨 seletor visual de temas com prévia ao vivo</h3>
      <p>Escolha entre <strong>6 paletas suaves</strong> vendo as 5 cores reais de cada tema antes mesmo de salvar.</p>
      <p>Ao clicar em qualquer cartão, a interface inteira mostra uma <strong>pré-visualização ao vivo</strong> (e volta para o tema anterior se você fechar sem salvar). Todas as paletas têm contraste acessível (WCAG) e adaptam o gráfico, a scrollbar arredondada e a barra do PWA.</p>
    </td>
  </tr>
  <tr>
    <td width="52%" valign="middle">
      <h3>☁ uso livre + nuvem opcional com google</h3>
      <p>Nenhuma tela bloqueando sua entrada: abra e comece a usar imediatamente com armazenamento local.</p>
      <p>Quando quiser acessar de qualquer celular ou computador, conecte com <strong>Google</strong> ou <strong>e-mail e senha</strong> — o app migra automaticamente seus lançamentos, configurações e contas fixas locais para sua conta privada no Firebase.</p>
    </td>
    <td width="48%" align="center">
      <img src="assets/readme/auth-modal.png" alt="Modal de conta na nuvem com Google e e-mail" width="100%" />
    </td>
  </tr>
  <tr>
    <td colspan="2">
      <h3>⚡ feito para o dia a dia</h3>
      <ul>
        <li><strong>Contas fixas mensais & status pago/pendente:</strong> cadastre contas recorrentes (internet, celular, assinaturas) com dia de vencimento e marque como <code>pago ✓</code> em 1 clique todo mês — além de poder alternar <code>pago ✓</code> / <code>pendente</code> em qualquer Pix ou boleto direto no histórico.</li>
        <li><strong>Ritmo ideal & ofensiva do cartão (pacing):</strong> divide o saldo restante da meta do cartão pelos dias até a virada do ciclo e calcula a ofensiva sem gastar com cota diária acumulada travada no saldo real disponível.</li>
        <li><strong>Parcelas inteligentes (criar e apagar juntas):</strong> agenda todas as parcelas futuras respeitando meses de 28/29/30/31 dias e, se você apagar uma compra parcelada lançada por engano, remove automaticamente todas as parcelas relacionadas de uma vez.</li>
        <li><strong>Gráfico por categoria & filtros rápidos:</strong> rosca interativa do Chart.js por categoria (incluindo <em>contas / fixas</em>) e filtros em pílula no histórico (<code>todos</code>, <code>entradas</code>, <code>crédito</code>, <code>pix/débito</code>, <code>boletos</code> e <code>pendentes</code>).</li>
        <li><strong>Atalhos rápidos & CSV:</strong> 3 botões personalizáveis para lançamentos frequentes e importação/exportação em <code>.csv</code> com suporte a tipo, forma de pagamento e status de pagamento.</li>
        <li><strong>Responsivo, fluido e instalável:</strong> coluna única no celular, painel em 2 colunas com formulário fixo no computador, animações suaves em modais/botões e PWA + Android TWA em tela cheia hospedado no Firebase Hosting.</li>
      </ul>
    </td>
  </tr>
</table>

---

## paletas de cores ˖ ࣪

O **ninho** vem com **6 temas** que mudam toda a interface, o gráfico e a barra de rolagem:

<table>
  <tr>
    <td align="center" width="50%">
      <img src="assets/readme/tema-ice-cream.png" alt="Tema ice cream" width="100%" /><br />
      <strong>ice cream ♡</strong> <sub>(padrão)</sub>
    </td>
    <td align="center" width="50%">
      <img src="assets/readme/tema-coral-teal.png" alt="Tema coral teal" width="100%" /><br />
      <strong>coral teal ✧</strong>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="assets/readme/tema-lavender-dream.png" alt="Tema lavender dream" width="100%" /><br />
      <strong>lavender dream ☁</strong>
    </td>
    <td align="center" width="50%">
      <img src="assets/readme/tema-ocean-pearl.png" alt="Tema ocean pearl" width="100%" /><br />
      <strong>ocean pearl ˚₊</strong>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="assets/readme/tema-fresh-greens.png" alt="Tema fresh greens" width="100%" /><br />
      <strong>fresh greens ❀</strong>
    </td>
    <td align="center" width="50%">
      <img src="assets/readme/tema-cozy-earth.png" alt="Tema cozy earth" width="100%" /><br />
      <strong>cozy earth ☾</strong>
    </td>
  </tr>
</table>

---

## tecnologias ⋆˚࿔

| área | tecnologias / bibliotecas |
| :--- | :--- |
| **interface** | HTML5, CSS3 (Grid, Flexbox, CSS Variables, `@starting-style`), JavaScript Vanilla (ES6 Modules) |
| **tipografia & ícones** | [Fredoka](https://fonts.google.com/specimen/Fredoka) (Google Fonts), [Phosphor Icons](https://phosphoricons.com/), paletas via [Coolors](https://coolors.co/) |
| **visualização** | [Chart.js](https://www.chartjs.org/) |
| **nuvem & auth** | Firebase Hosting, Firebase Authentication (Google e E-mail/Senha), Firebase Realtime Database (isolamento por `uid`) |
| **offline & pwa** | `localStorage` (modo livre), Web App Manifest, Service Worker, Digital Asset Links (TWA Android) |

---

## organização do projeto ₍ᐢ•ﻌ•ᐢ₎

```text
.
├── index.html          <- estrutura da interface, formulários, modais e seletor de paletas
├── style.css           <- temas, layout responsivo, animações fluidas e scrollbar personalizada
├── manifest.json       <- metadados do PWA (nome, cores e ícones adaptativos)
├── sw.js               <- Service Worker para instalação e cache offline
├── firebase.json       <- configuração do Firebase Hosting e cabeçalhos de cache
├── .firebaserc         <- vínculo com o projeto Firebase
├── .well-known/
│   └── assetlinks.json <- Digital Asset Links do app Android (TWA em tela cheia)
├── assets/
│   ├── icons/          <- ícones da calopsita do ninho (SVG vetorizado, 192×192 e 512×512)
│   └── readme/         <- capturas de tela e prévia dos temas para o README
├── README.md
└── js/
    ├── app.js          <- lógica principal (entradas/saídas, contas fixas, filtros, auth e pacing)
    ├── local.js        <- persistência local (localStorage) para uso sem conta
    ├── firebase.js     <- inicialização do Firebase Auth e Realtime Database
    ├── datas.js        <- cálculo de ciclos, virada da fatura e fuso local
    ├── grafico.js      <- gráfico de rosca sincronizado com as cores de cada tema
    └── csv.js          <- importação e exportação em CSV (com tipo, meio e status)
```

---

## rodando localmente ⋆｡˚

Como o app usa módulos ES6 e Service Worker, rode um servidor local na pasta do projeto:

```bash
python -m http.server 8000
```

Depois abra `http://localhost:8000` no navegador ♡
