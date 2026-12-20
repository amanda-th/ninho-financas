// Gráfico de rosca dos gastos por categoria.
// Usa o Chart.js global (carregado no index.html) e lê as cores do tema direto do CSS,
// então ele sempre combina com a paleta escolhida.

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

// Nome mostrado para cada categoria (a chave salva no banco não tem acento)
export const NOMES_CAT = {
    mercado: 'mercado',
    transporte: 'transporte',
    alimentacao: 'alimentação',
    saude: 'saúde/beleza',
    lazer: 'lazer',
    contas: 'contas / fixas',
    outros: 'outros',
    salario: 'salário / mesada',
    freela: 'freela / extra',
    presente: 'presente / reembolso'
};

// Sete cores por tema, na ordem das categorias de saída. Todas têm contraste mínimo de 2,6:1
// contra o cartão claro, para as fatias aparecerem bem mesmo sem a legenda.
const CORES = {
    '': ['#d68190', '#72a0ca', '#c08f55', '#71a781', '#a18ed3', '#d48b6a', '#c38f74'],
    'theme-peachy-glow': ['#087e8b', '#ff5a5f', '#c1839f', '#5c8f99', '#e08b6f', '#8c6d9e', '#6b6b6b'],
    'theme-summer-dream': ['#967aa1', '#5a6fa8', '#c48ea6', '#7b87b8', '#b08ec2', '#6a8f8f', '#6a8599'],
    'theme-ocean-pearl': ['#47aca1', '#6b9cd7', '#c68997', '#b69451', '#a28fd8', '#d08b6c', '#71a978'],
    'theme-fresh-greens': ['#78a953', '#c09151', '#59aa91', '#d18690', '#779ecf', '#9c86c4', '#ad9b4b'],
    'theme-cozy-earth': ['#7e9f88', '#bf8d70', '#a190ba', '#b38d8d', '#7a9cb1', '#c29b5b', '#a49662'],
    'theme-midnight-lavender': ['#c8b6e2', '#89b8e6', '#e6b89c', '#7be0a5', '#f29cb8', '#a3c9e2', '#d4c38e'],
    'theme-cozy-espresso': ['#e6b89c', '#8cc2b0', '#e89ca8', '#c7b0e0', '#d9c47e', '#8fb6d9', '#c9a38b']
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
        const texto = brl.format(opcoes.total).toLowerCase();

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
                backgroundColor: fatias.map((c) => cores[ordem.indexOf(c)]),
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