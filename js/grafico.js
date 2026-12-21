// Gráfico de rosca dos gastos por categoria.
// Usa o Chart.js global (carregado no index.html) e lê as cores do tema direto do CSS,
// então ele sempre combina com a paleta escolhida.

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

// Nome mostrado para cada categoria (a chave salva no banco não tem acento)
export const NOMES_CAT = {
    mercado: 'mercado',
    alimentacao: 'alimentação',
    transporte: 'transporte',
    saude: 'saúde',
    beleza: 'beleza',
    roupas: 'roupas',
    casa: 'casa',
    estudos: 'estudos',
    pets: 'pets',
    lazer: 'lazer',
    contas: 'contas / fixas',
    outros: 'outros',
    salario: 'salário / mesada',
    freela: 'freela / extra',
    presente: 'presente / reembolso'
};

// Doze cores por tema, na ordem das categorias de saída. Todas mantêm bom contraste
// contra o cartão do respectivo tema, para as fatias aparecerem bem mesmo sem a legenda.
const CORES = {
    '': ['#d68190', '#c08f55', '#72a0ca', '#71a781', '#e08ab3', '#b883c4', '#d48b6a', '#639ea3', '#cfa05b', '#a18ed3', '#c38f74', '#9c8b85'],
    'theme-peachy-glow': ['#087e8b', '#e08b6f', '#5c8f99', '#3f967f', '#ff5a5f', '#c1839f', '#d49a5a', '#4f7fa8', '#b07b63', '#8c6d9e', '#6b6b6b', '#8e979c'],
    'theme-summer-dream': ['#967aa1', '#c48ea6', '#5a6fa8', '#6a8f8f', '#d488b0', '#b08ec2', '#b88f7a', '#6886b8', '#a89668', '#7b87b8', '#6a8599', '#8f8799'],
    'theme-ocean-pearl': ['#47aca1', '#c68997', '#6b9cd7', '#71a978', '#d989a8', '#a28fd8', '#d08b6c', '#4c8fa6', '#b69451', '#7f93c9', '#6e9c8c', '#8b99a1'],
    'theme-fresh-greens': ['#78a953', '#c09151', '#779ecf', '#59aa91', '#d18690', '#9c86c4', '#c98967', '#5a94a8', '#ad9b4b', '#8796c7', '#7a9c6d', '#94998a'],
    'theme-cozy-earth': ['#7e9f88', '#bf8d70', '#7a9cb1', '#6b9c83', '#c48794', '#a190ba', '#c29b5b', '#6d8da6', '#a49662', '#8f86ab', '#b38d8d', '#949088'],
    'theme-midnight-lavender': ['#c8b6e2', '#e6b89c', '#89b8e6', '#7be0a5', '#f29cb8', '#d8a6e8', '#e8a88a', '#7cc7d6', '#e0cc84', '#a3c9e2', '#b5c49c', '#b4aebf'],
    'theme-cozy-espresso': ['#e6b89c', '#d9c47e', '#8fb6d9', '#8cc2b0', '#e89ca8', '#c7b0e0', '#d99e7e', '#7fb8c4', '#c9b37c', '#b0a6db', '#c9a38b', '#a89e97']
};

const cssVar = (nome) => getComputedStyle(document.documentElement).getPropertyValue(nome).trim();
const coresDoTema = () => CORES[document.documentElement.className] || CORES[''];

// Escreve o total no buraco da rosca
const centroDoGrafico = {
    id: 'centroDoGrafico',
    afterDatasetsDraw(chart, _args, opcoes) {
        const arco = chart.getDatasetMeta(0).data[0];
        if (!arco || !opcoes) return;
        const { ctx } = chart;
        const raio = arco.innerRadius;
        const privado = document.documentElement.classList.contains('privacy-mode');
        const texto = privado ? 'r$ ---' : brl.format(opcoes.total).toLowerCase();

        ctx.save();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        ctx.fillStyle = cssVar('--primary-ink');
        ctx.font = `500 ${Math.max(11, raio * 0.2)}px Fredoka, sans-serif`;
        ctx.fillText('total ⋆˚', arco.x, arco.y - raio * 0.24);

        // reduz a fonte se o valor for grande demais para caber no buraco
        let tamanho = Math.max(14, raio * 0.3);
        ctx.fillStyle = cssVar('--text-color');
        do {
            ctx.font = `600 ${tamanho}px Fredoka, sans-serif`;
            tamanho -= 1;
        } while (ctx.measureText(texto).width > raio * 1.7 && tamanho > 10);
        ctx.fillText(texto, arco.x, arco.y + raio * 0.14);

        ctx.restore();
    }
};

let instancia = null;

export function destruirGrafico() {
    if (instancia) { instancia.destroy(); instancia = null; }
}

export function atualizarGrafico() {
    if (instancia) instancia.update('none');
}

// dadosCategorias: { mercado: 120, transporte: 40, ... }
export function desenharGrafico(canvas, dadosCategorias, total) {
    destruirGrafico();
    Chart.defaults.font.family = "'Fredoka', sans-serif";

    const ordem = Object.keys(dadosCategorias);
    const cores = coresDoTema();
    // só as categorias com gasto entram no gráfico e na legenda
    const fatias = ordem.filter((c) => dadosCategorias[c] > 0);

    const texto = cssVar('--text-color');
    const superficie = cssVar('--surface-color');

    instancia = new Chart(canvas.getContext('2d'), {
        type: 'doughnut',
        data: {
            labels: fatias.map((c) => NOMES_CAT[c] || c),
            datasets: [{
                data: fatias.map((c) => dadosCategorias[c]),
                backgroundColor: fatias.map((c) => cores[ordem.indexOf(c) % cores.length]),
                borderColor: superficie,   // vira o "respiro" entre as fatias
                borderWidth: 3,
                borderRadius: 8,
                hoverOffset: 6
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            aspectRatio: 1,
            cutout: '66%',
            layout: { padding: 4 },
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: {
                        color: texto,
                        usePointStyle: true,
                        pointStyle: 'circle',
                        boxWidth: 8,
                        boxHeight: 8,
                        padding: 14,
                        font: { family: "'Fredoka', sans-serif", size: 12 }
                    }
                },
                tooltip: {
                    backgroundColor: superficie,
                    titleColor: texto,
                    bodyColor: texto,
                    borderColor: cssVar('--border-color'),
                    borderWidth: 1,
                    cornerRadius: 12,
                    padding: 10,
                    boxPadding: 4,
                    usePointStyle: true,
                    titleFont: { family: "'Fredoka', sans-serif", weight: '600' },
                    bodyFont: { family: "'Fredoka', sans-serif" },
                    callbacks: {
                        title: () => '',
                        label: (item) => {
                            const pct = Math.round((item.parsed / total) * 100);
                            if (document.documentElement.classList.contains('privacy-mode')) {
                                return ` ${item.label}: r$ --- (${pct}%)`;
                            }
                            return ` ${item.label}: ${brl.format(item.parsed).toLowerCase()} (${pct}%)`;
                        }
                    }
                },
                centroDoGrafico: { total }
            }
        },
        plugins: [centroDoGrafico]
    });

    return instancia;
}