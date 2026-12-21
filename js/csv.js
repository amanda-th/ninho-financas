import { pad2, parseData } from './datas.js';

export const CATEGORIAS = ['mercado', 'alimentacao', 'transporte', 'saude', 'beleza', 'roupas', 'casa', 'estudos', 'pets', 'lazer', 'contas', 'outros', 'salario', 'freela', 'presente'];
const TIPOS_VALIDOS = ['saida', 'entrada'];
const MEIOS_VALIDOS = ['credito', 'pix', 'boleto'];

const INICIO_DE_FORMULA = /^[=+\-@\t\r]/;

// ---------- Exportar ----------

function celula(texto) {
    let t = String(texto ?? '');
    // Evita "injeção de fórmula" ao abrir no Excel/Sheets
    if (INICIO_DE_FORMULA.test(t)) t = "'" + t;
    return `"${t.replace(/"/g, '""')}"`;
}

export function gerarCSV(gastos) {
    const ordenados = [...gastos].sort((a, b) => (a.data < b.data ? -1 : a.data > b.data ? 1 : 0));
    const linhas = ['Data,Local,Categoria,Valor,Parcela,Tipo,Meio,Pago'];
    for (const g of ordenados) {
        const { ano, mes, dia } = parseData(g.data);
        const data = `${pad2(dia)}/${pad2(mes)}/${ano}`;
        const parcela = g.parcelado ? `${g.parcelaAtual}/${g.parcelaTotal}` : 'Nao';
        const tipo = g.tipo === 'entrada' ? 'entrada' : 'saida';
        const meio = tipo === 'entrada' ? 'pix' : (MEIOS_VALIDOS.includes(g.meio) ? g.meio : 'credito');
        const pago = g.pago === false ? 'Nao' : 'Sim';
        linhas.push([data, celula(g.local), g.categoria, Number(g.valor).toFixed(2), parcela, tipo, meio, pago].join(','));
    }
    // BOM para o Excel reconhecer acentos em UTF-8
    return '\uFEFF' + linhas.join('\r\n') + '\r\n';
}

// ---------- Importar ----------

// Parser de CSV que respeita aspas, aspas duplas escapadas e quebras de linha (\n, \r\n)
export function parseCSV(texto, separador = ',') {
    const linhas = [];
    let linha = [];
    let atual = '';
    let aspas = false;

    for (let i = 0; i < texto.length; i++) {
        const c = texto[i];
        if (aspas) {
            if (c === '"') {
                if (texto[i + 1] === '"') { atual += '"'; i++; }
                else aspas = false;
            } else atual += c;
        } else if (c === '"') {
            aspas = true;
        } else if (c === separador) {
            linha.push(atual); atual = '';
        } else if (c === '\n' || c === '\r') {
            if (c === '\r' && texto[i + 1] === '\n') i++;
            linha.push(atual); atual = '';
            linhas.push(linha); linha = [];
        } else atual += c;
    }
    if (atual !== '' || linha.length) { linha.push(atual); linhas.push(linha); }

    return linhas.filter((l) => l.some((c) => c.trim() !== ''));
}

// "dd/mm/aaaa" -> "aaaa-mm-ddT12:00:00", ou null se a data não existir
export function lerData(texto) {
    const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec((texto || '').trim());
    if (!m) return null;
    const d = Number(m[1]), mes = Number(m[2]), a = Number(m[3]);
    const teste = new Date(a, mes - 1, d);
    if (teste.getFullYear() !== a || teste.getMonth() !== mes - 1 || teste.getDate() !== d) return null;
    return `${a}-${pad2(mes)}-${pad2(d)}T12:00:00`;
}

// Aceita "45.90", "45,90", "1.234,56" e "R$ 45,90". Devolve NaN se inválido ou zero.
export function lerValor(texto) {
    let s = (texto || '').trim().replace(/^R\$\s*/, '');
    if (/^-?\d{1,3}(\.\d{3})+,\d+$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
    else if (/^-?\d+,\d+$/.test(s)) s = s.replace(',', '.');
    const n = Number(s);
    return Number.isFinite(n) && n !== 0 ? Math.round(n * 100) / 100 : NaN;
}

function lerParcela(texto) {
    const t = (texto || '').trim();
    if (t === '' || /^n[aã]o$/i.test(t)) return { parcelado: false, atual: 1, total: 1 };
    const m = /^(\d+)\/(\d+)$/.exec(t);
    if (!m) return null;
    const atual = Number(m[1]), total = Number(m[2]);
    if (atual < 1 || total < atual || total > 120) return null;
    return { parcelado: true, atual, total };
}

// Converte o texto do arquivo em gastos válidos. Linhas com problema são contadas e ignoradas.
export function lerCSV(texto) {
    const limpo = texto.replace(/^\uFEFF/, '');
    const primeiraLinha = limpo.split(/\r?\n/, 1)[0] || '';
    const separador = (primeiraLinha.match(/;/g) || []).length > (primeiraLinha.match(/,/g) || []).length ? ';' : ',';

    const linhas = parseCSV(limpo, separador);
    // Pula o cabeçalho, a menos que a primeira linha já seja uma data
    const dados = linhas.length && lerData(linhas[0][0]) ? linhas : linhas.slice(1);

    const gastos = [];
    let ignoradas = 0;

    for (const cols of dados) {
        const [dataCsv, localCsv, categoriaCsv, valorCsv, parcelaCsv, tipoCsv, meioCsv, pagoCsv] = cols;
        const data = lerData(dataCsv);
        const valor = lerValor(valorCsv);
        const parcela = lerParcela(parcelaCsv);
        const local = (localCsv || '').trim().replace(/^'(?=[=+\-@])/, '').slice(0, 100);

        if (!data || Number.isNaN(valor) || !parcela || !local) { ignoradas++; continue; }

        const categoria = (categoriaCsv || '').trim().toLowerCase();
        const tipoRaw = (tipoCsv || '').trim().toLowerCase();
        const meioRaw = (meioCsv || '').trim().toLowerCase();
        const pagoRaw = (pagoCsv || '').trim().toLowerCase();

        const tipo = TIPOS_VALIDOS.includes(tipoRaw) ? tipoRaw : 'saida';
        const meio = tipo === 'entrada' ? 'pix' : (MEIOS_VALIDOS.includes(meioRaw) ? meioRaw : 'credito');
        const pago = /^n[aã]o$|^false$|^0$/i.test(pagoRaw) ? false : true;

        gastos.push({
            data,
            local,
            categoria: CATEGORIAS.includes(categoria) ? categoria : 'outros',
            valor,
            tipo,
            meio,
            pago,
            parcelado: tipo === 'saida' && meio === 'credito' ? parcela.parcelado : false,
            parcelaAtual: tipo === 'saida' && meio === 'credito' ? parcela.atual : 1,
            parcelaTotal: tipo === 'saida' && meio === 'credito' ? parcela.total : 1
        });
    }

    return { gastos, ignoradas };
}
