<p align="center">
  <img src="assets/icons/icon-192.png" alt="ícone do app ninho" width="100" />
</p>

<h1 align="center">ninho ⋆˚꩜｡</h1>

<p align="center">
  <em>seu cantinho acolhedor para cuidar da fatura e dos gastos do mês, sem cara de planilha pesada ♡</em>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/PWA-pronto%20para%20instalar-f5a9ad?style=flat-square&labelColor=fdebd3&logo=pwa&logoColor=a8374a" alt="PWA" />
  <img src="https://img.shields.io/badge/JavaScript-ES6%20Modules-efcfb5?style=flat-square&labelColor=fdebd3&logo=javascript&logoColor=5a3418" alt="JavaScript" />
  <img src="https://img.shields.io/badge/Firebase-Auth%20%2B%20RTDB-f5a9ad?style=flat-square&labelColor=fdebd3&logo=firebase&logoColor=a8374a" alt="Firebase" />
  <img src="https://img.shields.io/badge/Chart.js-gr%C3%A1fico%20din%C3%A2mico-efcfb5?style=flat-square&labelColor=fdebd3&logo=chartdotjs&logoColor=5a3418" alt="Chart.js" />
</p>

<p align="center">
  <img src="assets/readme/desktop-ice-cream.png" alt="Tela principal do ninho no computador no tema ice cream" width="100%" />
</p>

---

## o que é o ninho? ˖ ࣪⊹

O **ninho** é um aplicativo web instalável (**PWA**) pensado para acompanhar a fatura do cartão de crédito de um jeito leve, visual e sem burocracia.

Você pode abrir e usar **na hora, sem precisar criar conta**; tudo fica salvo no seu dispositivo. Quando quiser sincronizar entre celular e computador, basta conectar com **Google** ou **e-mail** e seus dados sobem automaticamente para a nuvem ☁.

---

## funcionalidades ✧

<table>
  <tr>
    <td width="52%" valign="middle">
      <h3>uso livre + nuvem opcional com google</h3>
      <p>Nenhuma tela bloqueando sua entrada: abra e comece a registrar gastos imediatamente usando o armazenamento local (<code>localStorage</code>).</p>
      <p>Quer acessar em qualquer celular ou computador? Crie sua conta com <strong>Google</strong> ou <strong>e-mail e senha</strong>; o app migra automaticamente o que você já registrou localmente para sua conta privada no Firebase.</p>
    </td>
    <td width="48%" align="center">
      <img src="assets/readme/auth-modal.png" alt="Modal de conta na nuvem com Google e e-mail" width="100%" />
    </td>
  </tr>
  <tr>
    <td width="48%" align="center">
      <img src="assets/readme/config-paletas.png" alt="Modal de configurações com seletor visual de paletas de cores" width="100%" />
    </td>
    <td width="52%" valign="middle">
      <h3>seletor visual de temas com prévia ao vivo</h3>
      <p>Escolha entre <strong>6 paletas suaves</strong> vendo as 5 cores reais de cada tema antes mesmo de salvar.</p>
      <p>Ao clicar em qualquer cartão, a interface inteira mostra uma <strong>pré-visualização ao vivo</strong> (e volta para o tema anterior se você fechar sem salvar). Todas as combinações foram ajustadas com contraste acessível (WCAG) e mudam também as cores do gráfico e da barra do PWA.</p>
    </td>
  </tr>
  <tr>
    <td width="52%" valign="middle">
      <h3>ritmo ideal, ofensiva & gráfico por categoria</h3>
      <p><strong>Ritmo ideal (pacing):</strong> divide o saldo restante da meta pelos dias que faltam até o fechamento da fatura, mostrando um limite seguro por dia.</p>
      <p><strong>Ofensiva sem gastar:</strong> conta os dias seguidos sem passar o cartão e calcula a cota diária acumulada — sempre travada no saldo real disponível para nunca sugerir gastar além da meta.</p>
      <p><strong>Gráfico interativo:</strong> rosca do Chart.js por categoria com total centralizado e cores que combinam com o tema ativo.</p>
    </td>
    <td width="48%" align="center">
      <img src="assets/readme/mobile-ice-cream.png" alt="Visualização do ninho no celular" height="440" />
    </td>
  </tr>
  <tr>
    <td colspan="2">
      <h3>agilidade no dia a dia</h3>
      <ul>
        <li><strong>Atalhos rápidos personalizáveis:</strong> preencha seus 3 gastos mais frequentes (ex.: mercado, transporte, farmácia) com um toque.</li>
        <li><strong>Compras parceladas inteligentes:</strong> agenda todas as parcelas futuras nos ciclos certos, inclusive em datas como 29, 30 e 31 (31/01 vira 28/02, nunca 03/03).</li>
        <li><strong>Importar & exportar CSV:</strong> leve seu histórico em <code>.csv</code> com um clique ou importe faturas antigas distribuindo cada compra no mês correto.</li>
        <li><strong>Layout responsivo:</strong> compacto e ergonômico no celular, expandido em 2 colunas com painel de lançamento fixo no computador.</li>
        <li><strong>PWA instalável:</strong> adicione à tela inicial do celular com ícone próprio e cache offline via Service Worker.</li>
      </ul>
    </td>
  </tr>
</table>

---

## paletas de cores ˖ ࣪

O **ninho** vem com **6 temas** pensados para deixar o controle financeiro mais leve e agradável:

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
| **interface** | HTML5, CSS3 (Grid, Flexbox, CSS Variables), JavaScript Vanilla (ES6 Modules) |
| **tipografia & ícones** | [Fredoka](https://fonts.google.com/specimen/Fredoka) (Google Fonts), [Phosphor Icons](https://phosphoricons.com/), paletas via [Coolors](https://coolors.co/) |
| **visualização** | [Chart.js](https://www.chartjs.org/) |
| **nuvem & auth** | Firebase Authentication (Google e E-mail/Senha), Firebase Realtime Database (isolamento por `uid`) |
| **offline & pwa** | `localStorage` (modo livre), Web App Manifest, Service Worker |

---

## organização do projeto ₍ᐢ•ﻌ•ᐢ₎

```text
.
├── index.html          <- estrutura da interface, modais e seletor de paletas
├── style.css           <- temas, layout responsivo (mobile/tablet/desktop) e componentes
├── manifest.json       <- metadados do PWA (nome, cores e ícones)
├── sw.js               <- Service Worker para instalação e cache offline
├── firebase.json       <- configuração do Firebase Hosting
├── .well-known/        <- Digital Asset Links do app Android (TWA)
├── assets/
│   ├── icons/          <- ícones da calopsita do ninho (SVG, 192×192 e 512×512)
│   └── readme/         <- capturas de tela e prévia dos temas para o README
├── README.md
└── js/
    ├── app.js          <- fluxo principal, modo livre/nuvem, auth e análise inteligente
    ├── local.js        <- persistência local (localStorage) para uso sem conta
    ├── firebase.js     <- inicialização do Firebase Auth e Realtime Database
    ├── datas.js        <- cálculo de ciclos, fechamento e fuso local
    ├── grafico.js      <- gráfico de rosca sincronizado com as cores de cada tema
    └── csv.js          <- importação e exportação em CSV
```

---

## rodando localmente ⋆｡˚

Como o app usa módulos ES6 e Service Worker, rode um servidor local na pasta do projeto:

```bash
python -m http.server 8000
```

Depois abra `http://localhost:8000` no navegador ♡
