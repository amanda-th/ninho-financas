// Service Worker: permite instalar o app e abrir a interface mesmo sem internet.
// Os DADOS continuam vindo do Firebase (precisam de conexão); aqui só ficam em cache
// os arquivos do app e as bibliotecas.
//
// IMPORTANTE: ao mudar qualquer arquivo do app, aumente o número da VERSAO abaixo.

const VERSAO = 'ninho-v19';

const ARQUIVOS_DO_APP = [
    './',
    'index.html',
    'style.css',
    'manifest.json',
    'js/app.js',
    'js/datas.js',
    'js/csv.js',
    'js/grafico.js',
    'js/local.js',
    'js/firebase.js',
    'assets/icons/icon.svg',
    'assets/icons/icon-192.png',
    'assets/icons/icon-512.png'
];

// Bibliotecas externas: servidas do cache e atualizadas em segundo plano
const HOSTS_EXTERNOS = [
    'cdn.jsdelivr.net',
    'unpkg.com',
    'www.gstatic.com',
    'fonts.googleapis.com',
    'fonts.gstatic.com'
];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(VERSAO).then((cache) =>
            // Um arquivo ausente (ex.: um ícone) não pode derrubar a instalação inteira
            Promise.allSettled(ARQUIVOS_DO_APP.map((url) => cache.add(url)))
        ).then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys()
            .then((nomes) => Promise.all(nomes.filter((n) => n !== VERSAO).map((n) => caches.delete(n))))
            .then(() => self.clients.claim())
    );
});

const guardavel = (resposta) => resposta && (resposta.ok || resposta.type === 'opaque');

self.addEventListener('fetch', (event) => {
    const req = event.request;
    if (req.method !== 'GET') return;

    const url = new URL(req.url);

    // Arquivos do próprio app: tenta a rede primeiro (sempre validando cache HTTP) e cai no cache se estiver offline
    if (url.origin === self.location.origin) {
        event.respondWith(
            fetch(req, { cache: 'no-cache' })
                .then((resposta) => {
                    if (guardavel(resposta)) {
                        const copia = resposta.clone();
                        caches.open(VERSAO).then((c) => c.put(req, copia));
                    }
                    return resposta;
                })
                .catch(() => caches.match(req, { ignoreSearch: true }).then((r) => r || caches.match('index.html')))
        );
        return;
    }

    // Bibliotecas e fontes: cache primeiro, atualiza em segundo plano
    if (HOSTS_EXTERNOS.includes(url.hostname)) {
        event.respondWith(
            caches.match(req).then((emCache) => {
                const daRede = fetch(req)
                    .then((resposta) => {
                        if (guardavel(resposta)) {
                            const copia = resposta.clone();
                            caches.open(VERSAO).then((c) => c.put(req, copia));
                        }
                        return resposta;
                    })
                    .catch(() => emCache);
                return emCache || daRede;
            })
        );
    }
    // Todo o resto (Firebase Database/Auth) passa direto, sem cache
});