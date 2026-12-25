import { ref, push, set, get, onValue, remove, update } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-database.js";
import {
    signInWithEmailAndPassword,
    createUserWithEmailAndPassword,
    GoogleAuthProvider,
    signInWithPopup,
    signOut,
    onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import { db, auth } from './firebase.js';
import { pad2, hojeLocal, horaLocal, ultimoDiaDoMes, somarMeses, mesDaFatura, diasRestantesNoCiclo, diasNoCiclo, diasEntre } from './datas.js';
import { gerarCSV, lerCSV } from './csv.js';
import { NOMES_CAT, desenharGrafico, destruirGrafico, atualizarGrafico } from './grafico.js';
import {
    gerarIdLocal,
    lerConfigLocal,
    salvarConfigLocal,
    lerFaturasLocal,
    lerFaturaMesLocal,
    adicionarGastosLocal,
    atualizarGastoLocal,
    removerGastoLocal,
    removerGastosLocal,
    removerMesLocal,
    lerContasFixasLocal,
    salvarContaFixaLocal,
    removerContaFixaLocal,
    lerCofrinhosLocal,
    salvarCofrinhoLocal,
    removerCofrinhoLocal,
    contarGastosLocais,
    temDadosLocais,
    limparDadosLocais
} from './local.js';

// ---------- Elementos ----------
const $ = (id) => document.getElementById(id);
const financeForm = $('financeForm');
const corpoTabela = $('corpoTabela');
const filtroMes = $('filtroMes');
const inputDataGasto = $('dataGasto');
const chartContainer = $('chartContainer');
const configModal = $('configModal');
const authModal = $('authModal');
const editModal = $('editModal');
const retroModal = $('retroModal');
const cofrinhoModal = $('cofrinhoModal');

// ---------- Estado ----------
const PADRAO = {
    limite: 800.00,
    diaFechamento: 1,
    tema: '', // Ice cream
    atalhos: [
        { nome: 'Mercado', cat: 'mercado' },
        { nome: 'Transporte', cat: 'transporte' },
        { nome: 'Farmácia', cat: 'saude' }
    ],
    orcamentos: {}
};
let userConfig = { ...PADRAO };
let globalUid = null;
let usuarioAtual = null;
let modoAuth = 'signup'; // 'signup' | 'login'
let acabouDeLogar = false;
let usuarioEscolheuMes = false;
let tipoLancamento = 'saida'; // 'saida' | 'entrada'
let filtroAtivo = 'todos'; // 'todos' | 'entrada' | 'credito' | 'pix' | 'boleto' | 'pendentes'
let termoBusca = '';
let editando = null; // { mes, id, original }
let editandoCofrinhoId = null;
let editandoFixaId = null;
let tipoEdicao = 'saida';
let unsubFatura = null;
let unsubConfig = null;
let unsubFixas = null;
let unsubCofrinhos = null;
let gastosAtuais = [];
let contasFixasAtuais = [];
let cofrinhosAtuais = [];
let comparativoMesAnterior = null; // { mes, totalSaidas }
let radarReqId = 0;
let comparativoReqId = 0;
let textoRetroAtual = '';
let ultimoSnapshotDashboard = null;
let ultimoRadar = null;
let mesCarregadoAtual = null;
let diaSelecionado = null;
let filtrarPorDia = false;
let resumoPorDiaAtual = new Map();
let diasNavegaveisAtuais = [];

const CATEGORIAS_SAIDA = [
    { value: 'mercado', label: 'mercado' },
    { value: 'alimentacao', label: 'alimentação fora' },
    { value: 'transporte', label: 'transporte' },
    { value: 'saude', label: 'saúde' },
    { value: 'beleza', label: 'beleza' },
    { value: 'roupas', label: 'roupas & acessórios' },
    { value: 'casa', label: 'casa' },
    { value: 'estudos', label: 'estudos' },
    { value: 'pets', label: 'pets' },
    { value: 'lazer', label: 'lazer / assinaturas' },
    { value: 'contas', label: 'contas / fixas' },
    { value: 'outros', label: 'outros' }
];
const CATEGORIAS_ENTRADA = [
    { value: 'salario', label: 'salário / mesada' },
    { value: 'freela', label: 'freela / extra' },
    { value: 'presente', label: 'presente / reembolso' },
    { value: 'outros', label: 'outras entradas' }
];
const NOMES_MEIO = {
    credito: 'crédito',
    pix: 'pix/débito',
    boleto: 'boleto'
};

function normalizarLancamento(g) {
    const tipo = g.tipo === 'entrada' ? 'entrada' : 'saida';
    const meio = tipo === 'entrada' ? 'pix' : (NOMES_MEIO[g.meio] ? g.meio : 'credito');
    const pago = g.pago === false ? false : true;
    return { ...g, tipo, meio, pago };
}

function mesDoLancamento(dataIso, tipo, meio) {
    if (tipo === 'saida' && meio === 'credito') {
        return mesDaFatura(dataIso, userConfig.diaFechamento);
    }
    return dataIso.slice(0, 7);
}

const brlReal = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const brl = {
    format(valor) {
        return document.documentElement.classList.contains('privacy-mode')
            ? 'R$ ---'
            : brlReal.format(valor);
    }
};

inputDataGasto.value = hojeLocal();

const mesAtualReal = () => mesDaFatura(hojeLocal(), userConfig.diaFechamento);

// ---------- Configurações ----------
function aplicarTemaVisual(tema) {
    document.documentElement.className = tema || '';

    // Cor da barra do navegador/PWA acompanha o tema
    const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg-color').trim().slice(0, 7);
    const metaTema = document.querySelector('meta[name="theme-color"]');
    if (metaTema && bg) metaTema.setAttribute('content', bg);
}

function selecionarTemaNoModal(tema) {
    const radios = document.querySelectorAll('input[name="configTema"]');
    let marcou = false;
    radios.forEach((radio) => {
        const igual = radio.value === (tema || '');
        radio.checked = igual;
        if (igual) marcou = true;
    });
    if (!marcou && radios[0]) radios[0].checked = true;
}

function obterTemaSelecionado() {
    const marcado = document.querySelector('input[name="configTema"]:checked');
    return marcado ? marcado.value : '';
}

let modalHistoricoAtivo = null; // 'config' | 'auth' | null

function registrarModalNoHistorico(nome) {
    if (history.state?.ninhoModal) {
        history.replaceState({ ninhoModal: nome }, '');
        modalHistoricoAtivo = nome;
    } else if (modalHistoricoAtivo !== nome) {
        history.pushState({ ninhoModal: nome }, '');
        modalHistoricoAtivo = nome;
    }
}

function limparModalDoHistorico(nome) {
    if (modalHistoricoAtivo === nome) {
        modalHistoricoAtivo = null;
        if (history.state?.ninhoModal === nome) {
            history.back();
        }
    }
}

function fecharModalConfig(porPopstate = false, manterTema = false) {
    configModal.classList.remove('active');
    if (!manterTema) aplicarTemaVisual(userConfig.tema);
    if (!porPopstate) limparModalDoHistorico('config');
    else if (modalHistoricoAtivo === 'config') modalHistoricoAtivo = null;
}

function abrirModalConfig(primeiraVez = false) {
    if (primeiraVez) {
        $('modalTitle').innerText = "mais um ciclo! ⋆˚꩜｡";
        $('modalSubtitle').innerText = "qual sua meta de gastos esse mês?\n(não se preocupe, você pode mudar depois (˶ᵔ ᵕ ᵔ˶))";
        $('btnCloseModal').style.display = 'none';
        $('btnCloseModalX').hidden = true;
    } else {
        $('modalTitle').innerText = "configurações ⋆˚꩜｡";
        $('modalSubtitle').innerText = "ajuste suas metas e o visual do app ♡";
        $('btnCloseModal').style.display = 'flex';
        $('btnCloseModalX').hidden = false;
        registrarModalNoHistorico('config');
    }

    $('configLimite').value = userConfig.limite;
    $('configDia').value = userConfig.diaFechamento;
    selecionarTemaNoModal(userConfig.tema);

    for (let i = 0; i < 3; i++) {
        const atalho = userConfig.atalhos[i];
        if (atalho) {
            $(`shortcut${i}Name`).value = atalho.nome;
            $(`shortcut${i}Cat`).value = atalho.cat;
        }
    }

    popularCamposOrcamentos();

    $('spanMesReset').textContent = filtroMes.value || "este mês";
    configModal.classList.add('active');
}

function popularCamposOrcamentos() {
    const grid = $('configOrcamentosGrid');
    if (!grid) return;
    const orcamentos = userConfig.orcamentos && typeof userConfig.orcamentos === 'object' ? userConfig.orcamentos : {};
    grid.replaceChildren();
    for (const cat of CATEGORIAS_SAIDA) {
        const item = document.createElement('div');
        item.className = 'config-orcamento-item';
        const label = document.createElement('label');
        const inputId = `orcamentoCat_${cat.value}`;
        label.htmlFor = inputId;
        label.textContent = cat.label;
        const input = document.createElement('input');
        input.type = 'number';
        input.id = inputId;
        input.step = '0.01';
        input.min = '0';
        input.placeholder = 'sem limite';
        input.dataset.orcamentoCat = cat.value;
        const val = Number(orcamentos[cat.value]);
        input.value = Number.isFinite(val) && val > 0 ? val : '';
        item.append(label, input);
        grid.appendChild(item);
    }
}

// Pré-visualização ao vivo da paleta escolhida (só salva ao clicar em "salvar preferências")
$('configTemaGroup').addEventListener('change', (e) => {
    if (e.target.name === 'configTema') {
        aplicarTemaVisual(e.target.value);
    }
});

$('btnCloseModal').addEventListener('click', () => fecharModalConfig());
$('btnCloseModalX').addEventListener('click', () => fecharModalConfig());
configModal.addEventListener('click', (e) => {
    if (e.target === configModal && $('btnCloseModal').style.display !== 'none') {
        fecharModalConfig();
    }
});

// Botão "Voltar" do celular fecha o modal aberto em vez de sair do app
window.addEventListener('popstate', () => {
    if (cofrinhoModal.classList.contains('active')) {
        fecharModalCofrinho(true);
    } else if (retroModal.classList.contains('active')) {
        fecharModalRetro(true);
    } else if (editModal.classList.contains('active')) {
        fecharModalEdit(true);
    } else if (authModal.classList.contains('active')) {
        fecharModalAuth(true);
    } else if (configModal.classList.contains('active') && $('btnCloseModal').style.display !== 'none') {
        fecharModalConfig(true);
    }
});
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        if (cofrinhoModal.classList.contains('active')) {
            fecharModalCofrinho();
        } else if (retroModal.classList.contains('active')) {
            fecharModalRetro();
        } else if (editModal.classList.contains('active')) {
            fecharModalEdit();
        } else if (authModal.classList.contains('active')) {
            fecharModalAuth();
        } else if (configModal.classList.contains('active') && $('btnCloseModal').style.display !== 'none') {
            fecharModalConfig();
        }
    }
});
$('btnSettings').addEventListener('click', () => abrirModalConfig(false));

$('configForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const limite = parseFloat($('configLimite').value);
    const diaFechamento = parseInt($('configDia').value, 10);

    if (!Number.isFinite(limite) || limite <= 0) { alert("ops (｡•́︿•̀｡) a meta precisa ser maior que zero"); return; }
    if (!Number.isInteger(diaFechamento) || diaFechamento < 1 || diaFechamento > 31) { alert("ops (｡•́︿•̀｡) o dia do ciclo vai de 1 a 31"); return; }

    const orcamentos = {};
    const gridOrc = $('configOrcamentosGrid');
    if (gridOrc) {
        for (const input of gridOrc.querySelectorAll('[data-orcamento-cat]')) {
            const v = parseFloat(input.value);
            if (Number.isFinite(v) && v > 0) {
                orcamentos[input.dataset.orcamentoCat] = v;
            }
        }
    }

    const novaConfig = {
        limite,
        diaFechamento,
        tema: obterTemaSelecionado(),
        atalhos: [0, 1, 2].map((i) => ({
            nome: $(`shortcut${i}Name`).value.trim(),
            cat: $(`shortcut${i}Cat`).value
        })),
        orcamentos
    };

    try {
        if (globalUid) {
            await set(ref(db, `financas/${globalUid}/config`), novaConfig);
        } else {
            salvarConfigLocal(novaConfig);
            userConfig = { ...PADRAO, ...novaConfig };
            aplicarConfiguracoesNaTela();
            carregarDashboard(filtroMes.value || mesAtualReal());
        }
        fecharModalConfig(false, true);
    } catch (erro) {
        alert("ops (｡•́︿•̀｡) não consegui salvar. confere a conexão?");
    }
});

$('btnResetMonth').addEventListener('click', async () => {
    const mes = filtroMes.value;
    if (!mes) return;

    if (!confirm(`(⊙_⊙;) atenção: tem certeza que quer apagar TODOS os gastos de ${mes}? não dá pra desfazer.`)) return;

    const btn = $('btnResetMonth');
    btn.disabled = true;
    try {
        if (globalUid) {
            await remove(ref(db, `financas/${globalUid}/faturas/${mes}`));
        } else {
            removerMesLocal(mes);
            carregarDashboard(mes);
        }
        alert(`pronto, os gastos de ${mes} foram apagados ⋆｡˚`);
        configModal.classList.remove('active');
    } catch (erro) {
        alert("ops (｡•́︿•̀｡) não consegui apagar. confere a conexão?");
    } finally {
        btn.disabled = false;
    }
});

function aplicarConfiguracoesNaTela() {
    aplicarTemaVisual(userConfig.tema);

    // Atalhos montados com DOM (sem innerHTML), para não executar HTML digitado pelo usuário
    const containerAtalhos = $('containerAtalhos');
    containerAtalhos.replaceChildren();
    userConfig.atalhos.forEach((atalho) => {
        if (!atalho.nome) return;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn-quick';
        const icone = document.createElement('i');
        icone.className = 'ph ph-lightning';
        btn.append(icone, ' ' + atalho.nome);
        btn.addEventListener('click', () => {
            $('local').value = atalho.nome;
            $('categoria').value = atalho.cat;
            $('valor').focus();
        });
        containerAtalhos.appendChild(btn);
    });

    // o gráfico lê as cores do tema, então é refeito do zero na próxima renderização
    destruirGrafico();
}

// ---------- Análise e gráfico ----------
function gerarAnaliseInteligente(dadosCategorias, totalSaidas, totalCredito, totalEntradas, mesDesejado, listaGastos) {
    const aiBox = $('aiFeedback');

    if (totalSaidas === 0 && totalEntradas === 0) {
        aiBox.textContent = "mês sem lançamentos (˶ᵔ ᵕ ᵔ˶) ótimo momento pra planejar seus próximos passos ⋆˚✿";
        chartContainer.style.display = 'none';
        return;
    }

    if (totalSaidas === 0) {
        chartContainer.style.display = 'none';
        aiBox.innerHTML = `<i class="ph-fill ph-sparkle"></i> você registrou <span class="destaque">${brl.format(totalEntradas)}</span> de entradas e nenhuma saída ainda (˶ᵔ ᵕ ᵔ˶)`;
        return;
    }

    chartContainer.style.display = 'block';

    const labels = Object.keys(dadosCategorias);
    const valores = Object.values(dadosCategorias);

    desenharGrafico($('meuGrafico'), dadosCategorias, totalSaidas);

    let maiorCategoria = labels[0];
    let maiorValor = valores[0];
    for (let i = 1; i < labels.length; i++) {
        if (valores[i] > maiorValor) { maiorValor = valores[i]; maiorCategoria = labels[i]; }
    }

    // Todo o HTML abaixo é montado só com texto fixo e números formatados por nós
    const porcentagemCartao = ((totalCredito / userConfig.limite) * 100).toFixed(0);
    let dica = `cartão: <span class="destaque">${porcentagemCartao}%</span> da meta de ${brl.format(userConfig.limite)} ✧ `;

    const mesAtual = mesAtualReal();
    if (mesDesejado === mesAtual) {
        const hoje = hojeLocal();
        const diasRestantes = diasRestantesNoCiclo(hoje, userConfig.diaFechamento);
        const saldoDisponivel = userConfig.limite - totalCredito;

        if (saldoDisponivel > 0 && diasRestantes > 0) {
            const mediaDiaria = saldoDisponivel / diasRestantes;
            const textoDiasRestantes = diasRestantes === 1 ? 'falta 1 dia' : `faltam ${diasRestantes} dias`;
            dica += `<br><br><i class="ph-fill ph-hourglass-high"></i> <b>ritmo ideal (cartão):</b> ${textoDiasRestantes} pra virar a fatura. limite seguro: <b>${brl.format(mediaDiaria)}</b>/dia ⋆˚`;

            // Último gasto no cartão que já aconteceu
            const ultimoCartao = listaGastos.find((g) => g.tipo === 'saida' && g.meio === 'credito' && g.data.split('T')[0] <= hoje);
            if (ultimoCartao) {
                const diasSemGastar = diasEntre(ultimoCartao.data.split('T')[0], hoje);
                if (diasSemGastar > 0) {
                    const totalDiasCiclo = diasNoCiclo(hoje, userConfig.diaFechamento);
                    const cotaDiariaOriginal = userConfig.limite / totalDiasCiclo;
                    const baseDiaria = Math.min(mediaDiaria, cotaDiariaOriginal);
                    const valorAcumulado = Math.min(baseDiaria * diasSemGastar, saldoDisponivel);
                    const textoDiasSemGastar = diasSemGastar === 1 ? '1 dia' : `${diasSemGastar} dias`;
                    dica += `<br><span class="ofensiva"><i class="ph-fill ph-fire"></i> ${textoDiasSemGastar} sem passar o cartão ٩(◕‿◕｡)۶ você pode gastar ${brl.format(valorAcumulado)} hoje!</span>`;
                }
            }
        } else if (saldoDisponivel <= 0) {
            dica += `<br><br><i class="ph-fill ph-warning-circle" style="color: var(--danger);"></i> <b>alerta:</b> a meta do cartão acabou (╥﹏╥) segura o cartão até virar o ciclo`;
        }
    } else if (mesDesejado > mesAtual) {
        dica += `<br><br><i class="ph-fill ph-calendar-dots"></i> <i>exibindo um próximo ciclo (gastos ou parcelas agendadas) ✧</i>`;
    } else {
        dica += `<br><br><i class="ph-fill ph-clock-counter-clockwise"></i> <i>exibindo o histórico de um ciclo passado ₍ᐢ•ﻌ•ᐢ₎</i>`;
    }

    if (totalEntradas > 0) {
        const saldo = totalEntradas - totalSaidas;
        if (saldo >= 0) {
            dica += `<br><br><i class="ph-fill ph-wallet"></i> saldo do mês: <span class="destaque">+${brl.format(saldo)}</span> livre até agora ♡`;
        } else {
            dica += `<br><br><i class="ph-fill ph-warning-circle" style="color: var(--danger);"></i> atenção: saídas passaram das entradas em <b>${brl.format(Math.abs(saldo))}</b>`;
        }
    }

    if (maiorCategoria === 'mercado') {
        dica += `<br><br><i class="ph-fill ph-shopping-cart"></i> o maior gasto foi com <span class="destaque">mercado</span> (${brl.format(maiorValor)}).`;
    } else {
        dica += `<br><br><i class="ph-fill ph-magnifying-glass"></i> o maior ralo financeiro deste mês foi <span class="destaque">${NOMES_CAT[maiorCategoria] || maiorCategoria}</span> (${brl.format(maiorValor)}).`;
    }
    dica += `<span id="blocoComparativo"></span>`;
    aiBox.innerHTML = dica;
    aplicarTextoComparativo(totalSaidas, mesDesejado);
}

const MESES_CURTOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
function formatarMesCurto(mesIso) {
    const [ano, mes] = String(mesIso || '').split('-').map(Number);
    if (!ano || !mes) return mesIso;
    return `${MESES_CURTOS[mes - 1]}/${String(ano).slice(-2)}`;
}

function aplicarTextoComparativo(totalSaidasAtual, mesDesejado) {
    const el = $('blocoComparativo');
    if (!el) return;
    if (!comparativoMesAnterior || comparativoMesAnterior.mes !== somarMesIso(mesDesejado, -1)) {
        el.innerHTML = '';
        return;
    }
    const totalAnt = comparativoMesAnterior.totalSaidas;
    if (!(totalAnt > 0) || !(totalSaidasAtual > 0)) {
        el.innerHTML = '';
        return;
    }
    const diff = totalSaidasAtual - totalAnt;
    const pct = Math.round((Math.abs(diff) / totalAnt) * 100);
    if (diff < 0) {
        el.innerHTML = `<br><br><i class="ph-fill ph-trend-down"></i> você gastou <span class="destaque">${pct}% a menos</span> que no mês passado (-${brl.format(Math.abs(diff))}) (˶ᵔ ᵕ ᵔ˶)`;
    } else if (diff > 0) {
        el.innerHTML = `<br><br><i class="ph-fill ph-trend-up" style="color: var(--danger);"></i> gastos <span class="destaque">${pct}% acima</span> do mês passado (+${brl.format(diff)})`;
    } else {
        el.innerHTML = `<br><br><i class="ph-fill ph-equals"></i> gastos exatamente iguais ao mês passado`;
    }
}

async function carregarComparativoMesAnterior(mesDesejado, totalSaidasAtual) {
    const reqId = ++comparativoReqId;
    const mesAnt = somarMesIso(mesDesejado, -1);
    let dadosAnt = null;
    try {
        if (globalUid) {
            dadosAnt = (await get(ref(db, `financas/${globalUid}/faturas/${mesAnt}`))).val();
        } else {
            dadosAnt = lerFaturaMesLocal(mesAnt);
        }
    } catch {
        return;
    }
    if (reqId !== comparativoReqId) return;

    let totalSaidasAnt = 0;
    if (dadosAnt && typeof dadosAnt === 'object') {
        for (const item of Object.values(dadosAnt)) {
            if (!item || typeof item !== 'object') continue;
            if (item.tipo !== 'entrada') totalSaidasAnt += Number(item.valor) || 0;
        }
    }
    comparativoMesAnterior = { mes: mesAnt, totalSaidas: totalSaidasAnt };
    aplicarTextoComparativo(totalSaidasAtual, mesDesejado);
}

// ---------- Radar de parcelas futuras ----------
async function atualizarRadarParcelas() {
    const reqId = ++radarReqId;
    const container = $('radarContainer');
    const lista = $('listaRadar');
    const totalEl = $('radarTotal');
    if (!container || !lista || !totalEl) return;

    const mesBase = mesAtualReal();
    const mesesFuturos = [1, 2, 3, 4, 5, 6].map((i) => somarMesIso(mesBase, i));

    let resultados = [];
    try {
        if (globalUid) {
            resultados = await Promise.all(
                mesesFuturos.map((m) =>
                    get(ref(db, `financas/${globalUid}/faturas/${m}`)).then((snap) => ({ mes: m, dados: snap.val() }))
                )
            );
        } else {
            resultados = mesesFuturos.map((m) => ({ mes: m, dados: lerFaturaMesLocal(m) }));
        }
    } catch {
        return;
    }
    if (reqId !== radarReqId) return;

    const resumoMeses = [];
    let totalGeral = 0;
    for (const { mes, dados } of resultados) {
        if (!dados || typeof dados !== 'object') continue;
        let soma = 0;
        let qtd = 0;
        for (const item of Object.values(dados)) {
            if (item && item.parcelado) {
                soma += Number(item.valor) || 0;
                qtd++;
            }
        }
        if (qtd > 0) {
            totalGeral += soma;
            resumoMeses.push({ mes, soma, qtd });
        }
    }

    if (!resumoMeses.length) {
        container.hidden = true;
        lista.replaceChildren();
        return;
    }

    ultimoRadar = { resumoMeses, totalGeral };
    renderizarRadarParcelas();
}

function renderizarRadarParcelas() {
    const container = $('radarContainer');
    const lista = $('listaRadar');
    const totalEl = $('radarTotal');
    if (!container || !lista || !totalEl) return;

    if (!ultimoRadar || !ultimoRadar.resumoMeses.length) {
        container.hidden = true;
        lista.replaceChildren();
        return;
    }

    const { resumoMeses, totalGeral } = ultimoRadar;
    totalEl.textContent = `total futuro: ${brl.format(totalGeral)}`;
    lista.replaceChildren();
    for (const item of resumoMeses) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'radar-chip';
        btn.dataset.mes = item.mes;

        const spanMes = document.createElement('span');
        spanMes.className = 'radar-chip-mes';
        spanMes.textContent = formatarMesCurto(item.mes);

        const spanVal = document.createElement('span');
        spanVal.className = 'radar-chip-valor';
        spanVal.textContent = brl.format(item.soma);

        const spanQtd = document.createElement('span');
        spanQtd.className = 'radar-chip-qtd';
        spanQtd.textContent = `${item.qtd} ${item.qtd === 1 ? 'parcela' : 'parcelas'}`;

        btn.append(spanMes, spanVal, spanQtd);
        btn.addEventListener('click', () => {
            usuarioEscolheuMes = true;
            filtroMes.value = item.mes;
            atualizarBotaoHoje(item.mes);
            carregarDashboard(item.mes);
        });
        lista.appendChild(btn);
    }
    container.hidden = false;
}

// ---------- Resumo diário e lista agrupada por dia ----------
const DIAS_SEMANA_CURTOS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

function ontemLocal() {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function formatarDiaAmigavel(diaIso) {
    const partes = String(diaIso || '').split('-').map(Number);
    if (partes.length !== 3 || partes.some((n) => !Number.isFinite(n))) return String(diaIso || '');
    const [ano, mes, dia] = partes;
    const dataLocal = new Date(ano, mes - 1, dia);
    const sem = DIAS_SEMANA_CURTOS[dataLocal.getDay()] || '';
    const anoAtual = new Date().getFullYear();
    const base = `${sem}, ${pad2(dia)}/${pad2(mes)}${ano !== anoAtual ? `/${ano}` : ''}`;
    if (diaIso === hojeLocal()) return `hoje · ${base}`;
    if (diaIso === ontemLocal()) return `ontem · ${base}`;
    return base;
}

function calcularResumoPorDia(listaGastos) {
    const bruto = new Map();
    for (const g of listaGastos) {
        if (!g || typeof g.data !== 'string') continue;
        const diaIso = g.data.split('T')[0];
        if (!bruto.has(diaIso)) {
            bruto.set(diaIso, { entradas: 0, saidas: 0, qtd: 0 });
        }
        const acc = bruto.get(diaIso);
        const val = Number(g.valor) || 0;
        if (g.tipo === 'entrada') acc.entradas += val;
        else acc.saidas += val;
        acc.qtd++;
    }

    const diasOrdenados = [...bruto.keys()].sort((a, b) => a.localeCompare(b));
    const mapa = new Map();
    let saldoAcumulado = 0;
    for (const diaIso of diasOrdenados) {
        const { entradas, saidas, qtd } = bruto.get(diaIso);
        const balanco = entradas - saidas;
        saldoAcumulado += balanco;
        mapa.set(diaIso, { entradas, saidas, balanco, saldoAteODia: saldoAcumulado, qtd });
    }
    return mapa;
}

function obterResumoParaDia(diaIso) {
    if (resumoPorDiaAtual.has(diaIso)) return resumoPorDiaAtual.get(diaIso);
    let saldoAteODia = 0;
    for (const [d, info] of resumoPorDiaAtual.entries()) {
        if (d <= diaIso) saldoAteODia += info.balanco;
    }
    return { entradas: 0, saidas: 0, balanco: 0, saldoAteODia, qtd: 0 };
}

function renderizarResumoDia(mesDesejado) {
    const container = $('resumoDiaContainer');
    if (!container) return;

    const ehMesAtual = mesDesejado === mesAtualReal();
    const hoje = hojeLocal();
    const conjuntoDias = new Set(resumoPorDiaAtual.keys());
    if (ehMesAtual) conjuntoDias.add(hoje);

    diasNavegaveisAtuais = [...conjuntoDias].sort((a, b) => a.localeCompare(b));
    if (!diasNavegaveisAtuais.length) {
        container.hidden = true;
        return;
    }

    if (!diaSelecionado || !diasNavegaveisAtuais.includes(diaSelecionado)) {
        diaSelecionado = ehMesAtual ? hoje : diasNavegaveisAtuais[diasNavegaveisAtuais.length - 1];
    }

    const info = obterResumoParaDia(diaSelecionado);
    $('resumoDiaLabel').textContent = formatarDiaAmigavel(diaSelecionado);
    $('diaEntradas').textContent = brl.format(info.entradas);
    $('diaSaidas').textContent = brl.format(info.saidas);

    const sinalBal = info.balanco > 0 ? '+' : info.balanco < 0 ? '-' : '';
    $('diaBalanco').textContent = `${sinalBal}${brl.format(Math.abs(info.balanco))}`;
    const tileBal = $('tileDiaBalanco');
    tileBal.classList.toggle('positivo', info.balanco > 0);
    tileBal.classList.toggle('negativo', info.balanco < 0);

    const sinalSaldo = info.saldoAteODia < 0 ? '-' : '';
    $('diaSaldoAtual').textContent = `${sinalSaldo}${brl.format(Math.abs(info.saldoAteODia))}`;
    const tileSaldo = $('tileDiaSaldo');
    tileSaldo.classList.toggle('positivo', info.saldoAteODia > 0);
    tileSaldo.classList.toggle('negativo', info.saldoAteODia < 0);

    const badge = $('resumoDiaBadge');
    if (info.qtd === 0) {
        badge.textContent = 'sem movimento';
        badge.className = 'dia-badge neutro';
    } else if (info.balanco > 0) {
        badge.textContent = 'saiu no positivo ♡';
        badge.className = 'dia-badge positivo';
    } else if (info.balanco < 0) {
        badge.textContent = 'saiu no negativo';
        badge.className = 'dia-badge negativo';
    } else {
        badge.textContent = 'zerado no dia';
        badge.className = 'dia-badge neutro';
    }

    const idx = diasNavegaveisAtuais.indexOf(diaSelecionado);
    $('btnDiaAnterior').disabled = idx <= 0;
    $('btnDiaProximo').disabled = idx >= diasNavegaveisAtuais.length - 1;
    $('btnDiaHoje').hidden = !(ehMesAtual && diaSelecionado !== hoje);

    const btnFiltrar = $('btnFiltrarDia');
    btnFiltrar.classList.toggle('active', filtrarPorDia);
    btnFiltrar.setAttribute('aria-pressed', String(filtrarPorDia));
    const spanFiltrar = btnFiltrar.querySelector('span');
    if (spanFiltrar) {
        spanFiltrar.textContent = filtrarPorDia ? 'mostrando só este dia ✕' : 'ver só este dia';
    }

    container.hidden = false;
}

// ---------- Lista de lançamentos e filtros ----------
function criarLinhaGasto(gasto, mes, ocultarData = false) {
    const [, mm, dd] = gasto.data.split('T')[0].split('-');
    const card = document.createElement('div');
    card.className = 'lancamento-item';
    card.setAttribute('role', 'listitem');
    if (gasto.tipo === 'saida' && !gasto.pago) card.classList.add('linha-pendente');

    // Linha superior: título (+ parcela) à esquerda | valor + apagar à direita
    const topo = document.createElement('div');
    topo.className = 'lanc-topo';

    const tituloWrap = document.createElement('div');
    tituloWrap.className = 'lanc-titulo-wrap';
    const titulo = document.createElement('span');
    titulo.className = 'lanc-titulo';
    titulo.textContent = String(gasto.local ?? '');
    tituloWrap.appendChild(titulo);

    if (gasto.parcelado) {
        const tag = document.createElement('span');
        tag.className = 'tag-parcela';
        tag.style.marginLeft = '0';
        tag.textContent = `${gasto.parcelaAtual}/${gasto.parcelaTotal}`;
        tituloWrap.appendChild(tag);
    }

    const valorWrap = document.createElement('div');
    valorWrap.className = 'lanc-valor-wrap';
    const valorEl = document.createElement('span');
    valorEl.className = 'lanc-valor';
    const valorNum = Number(gasto.valor) || 0;
    if (gasto.tipo === 'entrada') {
        valorEl.classList.add('valor-entrada');
        valorEl.textContent = `+ ${brl.format(valorNum)}`;
    } else {
        valorEl.textContent = brl.format(valorNum);
    }

    const btnEdit = document.createElement('button');
    btnEdit.className = 'btn-edit';
    btnEdit.type = 'button';
    btnEdit.dataset.acao = 'editar';
    btnEdit.dataset.id = gasto.id;
    btnEdit.dataset.mes = mes;
    btnEdit.setAttribute('aria-label', `editar lançamento: ${gasto.local ?? ''}`);
    btnEdit.title = 'editar';
    const iconeEdit = document.createElement('i');
    iconeEdit.className = 'ph ph-pencil-simple';
    btnEdit.appendChild(iconeEdit);

    const btn = document.createElement('button');
    btn.className = 'btn-delete';
    btn.type = 'button';
    btn.dataset.id = gasto.id;
    btn.dataset.mes = mes;
    btn.setAttribute('aria-label', `apagar lançamento: ${gasto.local ?? ''}`);
    const icone = document.createElement('i');
    icone.className = 'ph ph-trash';
    btn.appendChild(icone);

    valorWrap.append(valorEl, btnEdit, btn);
    topo.append(tituloWrap, valorWrap);

    // Linha inferior: data · categoria · forma de pagamento · status pago/pendente
    const sub = document.createElement('div');
    sub.className = 'lanc-sub';

    if (!ocultarData) {
        const dataEl = document.createElement('span');
        dataEl.className = 'lanc-data';
        dataEl.textContent = `${dd}/${mm}`;

        const sep = document.createElement('span');
        sep.className = 'lanc-sep';
        sep.textContent = '·';

        sub.append(dataEl, sep);
    }

    const catEl = document.createElement('span');
    catEl.className = 'lanc-cat';
    catEl.textContent = NOMES_CAT[gasto.categoria] || String(gasto.categoria ?? 'outros');

    sub.append(catEl);

    if (gasto.tipo === 'entrada') {
        const tagEnt = document.createElement('span');
        tagEnt.className = 'tag-entrada';
        tagEnt.textContent = 'entrada';
        sub.appendChild(tagEnt);
    } else {
        const tagMeio = document.createElement('span');
        tagMeio.className = 'tag-meio';
        tagMeio.textContent = gasto.meio === 'pix' ? 'pix' : (NOMES_MEIO[gasto.meio] || 'crédito');
        sub.appendChild(tagMeio);

        if (gasto.meio !== 'credito') {
            const btnPago = document.createElement('button');
            btnPago.type = 'button';
            btnPago.className = `btn-status-pago ${gasto.pago ? 'pago' : 'pendente'}`;
            btnPago.dataset.acao = 'toggle-pago';
            btnPago.dataset.id = gasto.id;
            btnPago.dataset.mes = mes;
            btnPago.textContent = gasto.pago ? 'pago ✓' : 'pendente';
            btnPago.title = gasto.pago ? 'marcar como pendente' : 'marcar como pago';
            sub.appendChild(btnPago);
        }
    }

    card.append(topo, sub);
    return card;
}

function normalizarTexto(txt) {
    return String(txt ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

function somarMesIso(mesIso, delta) {
    const [ano, mes] = String(mesIso || mesAtualReal()).split('-').map(Number);
    const total = ano * 12 + (mes - 1) + delta;
    const novoAno = Math.floor(total / 12);
    const novoMes = (total % 12) + 1;
    return `${novoAno}-${pad2(novoMes)}`;
}

function atualizarBotaoHoje(mesAtualSelecionado) {
    const btnHoje = $('btnMesHoje');
    if (btnHoje) {
        btnHoje.hidden = mesAtualSelecionado === mesAtualReal();
    }
}

function passaNoFiltro(gasto) {
    if (filtrarPorDia && diaSelecionado && gasto.data.split('T')[0] !== diaSelecionado) return false;
    if (filtroAtivo === 'entrada' && gasto.tipo !== 'entrada') return false;
    if (filtroAtivo === 'pendentes' && !(gasto.tipo === 'saida' && !gasto.pago)) return false;
    if ((filtroAtivo === 'credito' || filtroAtivo === 'pix' || filtroAtivo === 'boleto') && !(gasto.tipo === 'saida' && gasto.meio === filtroAtivo)) {
        return false;
    }

    if (termoBusca) {
        const alvo = normalizarTexto([
            gasto.local,
            NOMES_CAT[gasto.categoria] || gasto.categoria,
            gasto.tipo === 'entrada' ? 'entrada' : (NOMES_MEIO[gasto.meio] || gasto.meio)
        ].join(' '));
        if (!alvo.includes(termoBusca)) return false;
    }

    return true;
}

function renderizarTabela(mesDesejado) {
    corpoTabela.replaceChildren();
    const filtrados = gastosAtuais.filter(passaNoFiltro);

    const resumoEl = $('resumoBusca');
    const temFiltroAtivo = Boolean(termoBusca) || filtroAtivo !== 'todos' || filtrarPorDia;
    if (temFiltroAtivo) {
        let somaEntradas = 0;
        let somaSaidas = 0;
        for (const item of filtrados) {
            const val = Number(item.valor) || 0;
            if (item.tipo === 'entrada') somaEntradas += val;
            else somaSaidas += val;
        }
        const qtd = filtrados.length;
        const spanQtd = document.createElement('span');
        spanQtd.textContent = `${qtd} ${qtd === 1 ? 'lançamento encontrado' : 'lançamentos encontrados'}`;

        const spanTotal = document.createElement('strong');
        if (somaEntradas > 0 && somaSaidas > 0) {
            const liq = somaEntradas - somaSaidas;
            spanTotal.textContent = `entradas: ${brl.format(somaEntradas)} · saídas: ${brl.format(somaSaidas)} · saldo: ${liq < 0 ? '-' : ''}${brl.format(Math.abs(liq))}`;
        } else if (somaEntradas > 0) {
            spanTotal.textContent = `total: + ${brl.format(somaEntradas)}`;
        } else {
            spanTotal.textContent = `total: ${brl.format(somaSaidas)}`;
        }

        resumoEl.replaceChildren(spanQtd, spanTotal);
        resumoEl.hidden = false;
    } else {
        resumoEl.hidden = true;
        resumoEl.replaceChildren();
    }

    if (filtrados.length) {
        const gruposPorDia = new Map();
        for (const gasto of filtrados) {
            const diaIso = gasto.data.split('T')[0];
            if (!gruposPorDia.has(diaIso)) gruposPorDia.set(diaIso, []);
            gruposPorDia.get(diaIso).push(gasto);
        }

        for (const [diaIso, itensDoDia] of gruposPorDia.entries()) {
            const infoDia = obterResumoParaDia(diaIso);

            const grupo = document.createElement('section');
            grupo.className = 'dia-grupo';
            grupo.dataset.dia = diaIso;

            const header = document.createElement('button');
            header.type = 'button';
            header.className = 'dia-header';
            header.dataset.acao = 'toggle-dia';
            header.setAttribute('aria-expanded', 'true');

            const headerTopo = document.createElement('div');
            headerTopo.className = 'dia-header-topo';

            const esq = document.createElement('div');
            esq.className = 'dia-header-esq';
            const tituloDia = document.createElement('span');
            tituloDia.className = 'dia-titulo';
            tituloDia.textContent = formatarDiaAmigavel(diaIso);
            const qtdEl = document.createElement('span');
            qtdEl.className = 'dia-qtd';
            qtdEl.textContent = `${itensDoDia.length} ${itensDoDia.length === 1 ? 'item' : 'itens'}`;
            esq.append(tituloDia, qtdEl);

            const dir = document.createElement('div');
            dir.className = 'dia-header-dir';
            const badge = document.createElement('span');
            if (infoDia.balanco > 0) {
                badge.className = 'dia-badge positivo';
                badge.textContent = 'positivo';
            } else if (infoDia.balanco < 0) {
                badge.className = 'dia-badge negativo';
                badge.textContent = 'negativo';
            } else {
                badge.className = 'dia-badge neutro';
                badge.textContent = 'zerado';
            }
            const caret = document.createElement('i');
            caret.className = 'ph ph-caret-down dia-caret';
            caret.setAttribute('aria-hidden', 'true');
            dir.append(badge, caret);

            headerTopo.append(esq, dir);

            const metricas = document.createElement('div');
            metricas.className = 'dia-metricas';
            if (infoDia.entradas > 0) {
                const metEnt = document.createElement('span');
                metEnt.className = 'dia-met-entrada';
                metEnt.textContent = `+ ${brl.format(infoDia.entradas)}`;
                metricas.appendChild(metEnt);
            }
            if (infoDia.saidas > 0) {
                const metSai = document.createElement('span');
                metSai.className = 'dia-met-saida';
                metSai.textContent = `- ${brl.format(infoDia.saidas)}`;
                metricas.appendChild(metSai);
            }
            const metBal = document.createElement('span');
            metBal.className = `dia-met-balanco${infoDia.balanco > 0 ? ' positivo' : infoDia.balanco < 0 ? ' negativo' : ''}`;
            const sinalBal = infoDia.balanco > 0 ? '+' : infoDia.balanco < 0 ? '-' : '';
            metBal.textContent = `dia: ${sinalBal}${brl.format(Math.abs(infoDia.balanco))}`;
            metricas.appendChild(metBal);

            const metSaldo = document.createElement('span');
            metSaldo.className = 'dia-met-saldo';
            const sinalSaldo = infoDia.saldoAteODia < 0 ? '-' : '';
            metSaldo.textContent = `saldo: ${sinalSaldo}${brl.format(Math.abs(infoDia.saldoAteODia))}`;
            metricas.appendChild(metSaldo);

            header.append(headerTopo, metricas);

            const listaDia = document.createElement('div');
            listaDia.className = 'dia-lista';
            for (const gasto of itensDoDia) {
                listaDia.appendChild(criarLinhaGasto(gasto, mesDesejado, true));
            }

            grupo.append(header, listaDia);
            corpoTabela.appendChild(grupo);
        }
    } else {
        const p = document.createElement('p');
        p.className = 'lancamento-vazio';
        p.textContent = !temFiltroAtivo
            ? 'nenhum lançamento por aqui ₍ᐢ•ﻌ•ᐢ₎ ⋆˚'
            : 'nada encontrado com essa busca ou filtro ₍ᐢ•ﻌ•ᐢ₎';
        corpoTabela.appendChild(p);
    }
}

// ---------- Contas fixas mensais ----------
function renderizarContasFixas(mesDesejado) {
    const lista = $('listaFixas');
    const alertaEl = $('alertaFixas');
    lista.replaceChildren();

    if (!contasFixasAtuais.length) {
        if (alertaEl) { alertaEl.hidden = true; alertaEl.textContent = ''; }
        const p = document.createElement('p');
        p.className = 'fixa-vazia';
        p.textContent = 'cadastre contas que se repetem todo mês (internet, celular, assinaturas...) pra marcar como pago em 1 clique ♡';
        lista.appendChild(p);
        return;
    }

    const ehMesAtual = mesDesejado === mesAtualReal();
    const diaHoje = Number(hojeLocal().split('-')[2]);
    let qtdAtrasadas = 0;
    let qtdBreve = 0;

    const ordenadas = [...contasFixasAtuais].sort((a, b) => (a.diaVencimento || 1) - (b.diaVencimento || 1));
    for (const fixa of ordenadas) {
        const lancamentoDoMes = gastosAtuais.find((g) => g.contaFixaId === fixa.id);
        const jaPaga = Boolean(lancamentoDoMes && lancamentoDoMes.pago);

        const item = document.createElement('div');
        item.className = `fixa-item${jaPaga ? ' is-paga' : ''}`;

        const info = document.createElement('div');
        info.className = 'fixa-info';
        const nome = document.createElement('span');
        nome.className = 'fixa-nome';
        nome.textContent = fixa.nome;

        if (ehMesAtual && !jaPaga) {
            const diff = (fixa.diaVencimento || 1) - diaHoje;
            if (diff < 0) {
                qtdAtrasadas++;
                const badge = document.createElement('span');
                badge.className = 'badge-vencimento atrasada';
                badge.textContent = 'atrasada';
                nome.appendChild(badge);
            } else if (diff === 0) {
                qtdBreve++;
                const badge = document.createElement('span');
                badge.className = 'badge-vencimento atrasada';
                badge.textContent = 'vence hoje!';
                nome.appendChild(badge);
            } else if (diff >= 1 && diff <= 3) {
                qtdBreve++;
                const badge = document.createElement('span');
                badge.className = 'badge-vencimento breve';
                badge.textContent = `vence em ${diff}d`;
                nome.appendChild(badge);
            }
        }

        const meta = document.createElement('span');
        meta.className = 'fixa-meta';
        meta.append(`dia ${pad2(fixa.diaVencimento || 1)} · ${NOMES_MEIO[fixa.meio] || 'boleto'} · `);
        const valorEl = document.createElement('span');
        valorEl.className = 'valor-sensivel';
        valorEl.textContent = brl.format(Number(fixa.valor) || 0);
        meta.appendChild(valorEl);
        info.append(nome, meta);

        const acoes = document.createElement('div');
        acoes.className = 'fixa-acoes';

        const btnPagar = document.createElement('button');
        btnPagar.type = 'button';
        btnPagar.className = `btn-status-pago ${jaPaga ? 'pago' : 'pendente'}`;
        btnPagar.dataset.acao = 'pagar-fixa';
        btnPagar.dataset.fixaId = fixa.id;
        btnPagar.dataset.mes = mesDesejado;
        btnPagar.textContent = jaPaga ? 'pago ✓' : 'pagar ✓';
        btnPagar.title = jaPaga ? 'desmarcar pagamento deste mês' : 'lançar como pago neste mês';

        const btnEditar = document.createElement('button');
        btnEditar.type = 'button';
        btnEditar.className = 'btn-edit';
        btnEditar.dataset.acao = 'editar-fixa';
        btnEditar.dataset.fixaId = fixa.id;
        btnEditar.title = 'editar conta fixa';
        btnEditar.setAttribute('aria-label', `editar conta fixa: ${fixa.nome}`);
        const icEdit = document.createElement('i');
        icEdit.className = 'ph ph-pencil-simple';
        btnEditar.appendChild(icEdit);

        const btnApagar = document.createElement('button');
        btnApagar.type = 'button';
        btnApagar.className = 'btn-delete';
        btnApagar.dataset.acao = 'apagar-fixa';
        btnApagar.dataset.fixaId = fixa.id;
        btnApagar.setAttribute('aria-label', `remover conta fixa: ${fixa.nome}`);
        const icone = document.createElement('i');
        icone.className = 'ph ph-trash';
        btnApagar.appendChild(icone);

        acoes.append(btnPagar, btnEditar, btnApagar);
        item.append(info, acoes);
        lista.appendChild(item);
    }

    if (alertaEl) {
        if (ehMesAtual && (qtdAtrasadas > 0 || qtdBreve > 0)) {
            const partes = [];
            if (qtdAtrasadas > 0) partes.push(`${qtdAtrasadas} ${qtdAtrasadas === 1 ? 'conta atrasada' : 'contas atrasadas'}`);
            if (qtdBreve > 0) partes.push(`${qtdBreve} ${qtdBreve === 1 ? 'vencendo logo' : 'vencendo logo'}`);
            alertaEl.replaceChildren();
            const ic = document.createElement('i');
            ic.className = 'ph-fill ph-warning-circle';
            ic.setAttribute('aria-hidden', 'true');
            alertaEl.append(ic, `atenção: ${partes.join(' e ')} neste mês`);
            alertaEl.hidden = false;
        } else {
            alertaEl.hidden = true;
            alertaEl.replaceChildren();
        }
    }
}

// ---------- Cofrinho / Metas de economia ----------
function normalizarCofrinho(meta) {
    const alvo = Math.max(Number(meta.alvo) || 1, 0.01);
    const guardado = Math.max(Number(meta.guardado) || 0, 0);
    const depositado = meta.depositado !== undefined && Number.isFinite(Number(meta.depositado))
        ? Math.max(Number(meta.depositado), 0)
        : guardado;
    const taxaMensal = Number.isFinite(Number(meta.taxaMensal)) && Number(meta.taxaMensal) > 0
        ? Number(meta.taxaMensal)
        : 0;
    const rendimento = Math.max(0, Math.round((guardado - depositado) * 100) / 100);
    return { ...meta, alvo, guardado, depositado, taxaMensal, rendimento };
}

function formatarPct(val) {
    if (val === 0) return '0%';
    return val < 10 ? `${val.toFixed(2).replace('.', ',')}%` : `${val.toFixed(1).replace('.', ',')}%`;
}

function renderizarCofrinhos() {
    const lista = $('listaCofrinhos');
    if (!lista) return;
    lista.replaceChildren();

    if (!cofrinhosAtuais.length) {
        const p = document.createElement('p');
        p.className = 'fixa-vazia';
        p.textContent = 'crie uma meta de economia (reserva, viagem, presente...) e vá guardando aos poucos ♡';
        lista.appendChild(p);
        return;
    }

    for (const metaRaw of cofrinhosAtuais) {
        const meta = normalizarCofrinho(metaRaw);
        const { alvo, guardado, depositado, taxaMensal, rendimento } = meta;
        const pctTotal = Math.min((guardado / alvo) * 100, 100);
        const pctDepositado = Math.min((depositado / alvo) * 100, 100);
        const pctRendimento = Math.max(0, Math.min(pctTotal - pctDepositado, 100 - pctDepositado));
        const pctDisplay = Math.min(Math.round((guardado / alvo) * 100), 100);
        const completa = guardado >= alvo;
        const falta = Math.max(alvo - guardado, 0);

        const item = document.createElement('div');
        item.className = `cofrinho-item${completa ? ' completa' : ''}`;

        const topo = document.createElement('div');
        topo.className = 'cofrinho-topo';
        const nomeEl = document.createElement('span');
        nomeEl.className = 'cofrinho-nome';
        nomeEl.textContent = meta.nome;
        const valEl = document.createElement('span');
        valEl.className = 'cofrinho-valores';
        valEl.textContent = `${brl.format(guardado)} / ${brl.format(alvo)}`;
        topo.append(nomeEl, valEl);

        const barBg = document.createElement('div');
        barBg.className = 'cofrinho-barra-bg';
        const barFill = document.createElement('div');
        barFill.className = 'cofrinho-barra-fill';
        barFill.style.width = `${pctDepositado}%`;
        barBg.appendChild(barFill);
        if (pctRendimento > 0) {
            const barRend = document.createElement('div');
            barRend.className = 'cofrinho-barra-rend';
            barRend.style.width = `${pctRendimento}%`;
            barRend.title = `rendimento acumulado: ${brl.format(rendimento)}`;
            barBg.appendChild(barRend);
        }

        item.append(topo, barBg);

        if (rendimento > 0 || taxaMensal > 0) {
            const rendRow = document.createElement('div');
            rendRow.className = 'cofrinho-rendimento-row';
            const icRend = document.createElement('i');
            icRend.className = 'ph-fill ph-trend-up';
            icRend.setAttribute('aria-hidden', 'true');
            const partes = [];
            if (rendimento > 0) {
                const pctCresc = depositado > 0 ? (rendimento / depositado) * 100 : 0;
                partes.push(`rendeu +${brl.format(rendimento)}${depositado > 0 ? ` (+${formatarPct(pctCresc)})` : ''}`);
            }
            if (taxaMensal > 0) {
                const estMes = Math.round(((guardado * taxaMensal) / 100) * 100) / 100;
                partes.push(`~+${brl.format(estMes)}/mês (${String(taxaMensal).replace('.', ',')}%)`);
            }
            rendRow.append(icRend, partes.join(' · '));
            item.appendChild(rendRow);
        }

        const rodape = document.createElement('div');
        rodape.className = 'cofrinho-rodape';
        const status = document.createElement('span');
        status.className = 'cofrinho-status';
        status.textContent = completa
            ? 'meta concluída! (˶ᵔ ᵕ ᵔ˶)'
            : `${pctDisplay}% · faltam ${brl.format(falta)}`;

        const acoes = document.createElement('div');
        acoes.className = 'cofrinho-acoes';

        const btnGuardar = document.createElement('button');
        btnGuardar.type = 'button';
        btnGuardar.className = 'btn-status-pago pago';
        btnGuardar.dataset.acao = 'guardar-cofrinho';
        btnGuardar.dataset.id = meta.id;
        btnGuardar.textContent = '+ guardar';

        const btnRendeu = document.createElement('button');
        btnRendeu.type = 'button';
        btnRendeu.className = 'btn-status-pago';
        btnRendeu.dataset.acao = 'rendimento-cofrinho';
        btnRendeu.dataset.id = meta.id;
        btnRendeu.title = 'anotar rendimento / juros';
        btnRendeu.textContent = '+ rendeu';

        const btnRetirar = document.createElement('button');
        btnRetirar.type = 'button';
        btnRetirar.className = 'btn-status-pago';
        btnRetirar.dataset.acao = 'retirar-cofrinho';
        btnRetirar.dataset.id = meta.id;
        btnRetirar.title = 'retirar valor';
        btnRetirar.textContent = '-';

        const btnEditar = document.createElement('button');
        btnEditar.type = 'button';
        btnEditar.className = 'btn-edit';
        btnEditar.dataset.acao = 'editar-cofrinho';
        btnEditar.dataset.id = meta.id;
        btnEditar.title = 'editar meta';
        btnEditar.setAttribute('aria-label', `editar meta: ${meta.nome}`);
        const icEdit = document.createElement('i');
        icEdit.className = 'ph ph-pencil-simple';
        btnEditar.appendChild(icEdit);

        const btnApagar = document.createElement('button');
        btnApagar.type = 'button';
        btnApagar.className = 'btn-delete';
        btnApagar.dataset.acao = 'apagar-cofrinho';
        btnApagar.dataset.id = meta.id;
        btnApagar.setAttribute('aria-label', `apagar meta: ${meta.nome}`);
        const ic = document.createElement('i');
        ic.className = 'ph ph-trash';
        btnApagar.appendChild(ic);

        acoes.append(btnGuardar, btnRendeu, btnRetirar, btnEditar, btnApagar);
        rodape.append(status, acoes);
        item.appendChild(rodape);
        lista.appendChild(item);
    }
}

function carregarCofrinhos() {
    if (unsubCofrinhos) { unsubCofrinhos(); unsubCofrinhos = null; }
    const processar = (dados) => {
        cofrinhosAtuais = dados
            ? Object.keys(dados).map((id) => ({ id, ...dados[id] }))
            : [];
        renderizarCofrinhos();
    };
    if (globalUid) {
        unsubCofrinhos = onValue(ref(db, `financas/${globalUid}/cofrinhos`), (snap) => processar(snap.val()));
    } else {
        processar(lerCofrinhosLocal());
    }
}

function carregarContasFixas() {
    if (unsubFixas) { unsubFixas(); unsubFixas = null; }
    const mesAtual = filtroMes.value || mesAtualReal();

    const processar = (dados) => {
        contasFixasAtuais = dados
            ? Object.keys(dados).map((id) => ({ id, ...dados[id] }))
            : [];
        renderizarContasFixas(filtroMes.value || mesAtual);
    };

    if (globalUid) {
        unsubFixas = onValue(ref(db, `financas/${globalUid}/contasFixas`), (snap) => processar(snap.val()));
    } else {
        processar(lerContasFixasLocal());
    }
}

function renderizarOrcamentos(dadosCategorias) {
    const container = $('orcamentosContainer');
    const lista = $('listaOrcamentos');
    if (!container || !lista) return;

    const orcamentos = userConfig.orcamentos && typeof userConfig.orcamentos === 'object' ? userConfig.orcamentos : {};
    const validas = new Set(CATEGORIAS_SAIDA.map((c) => c.value));
    const ativos = Object.entries(orcamentos)
        .filter(([cat, limite]) => validas.has(cat) && Number.isFinite(Number(limite)) && Number(limite) > 0)
        .map(([cat, limite]) => {
            const teto = Number(limite);
            const gasto = Number(dadosCategorias[cat]) || 0;
            const ratio = gasto / teto;
            return { cat, teto, gasto, ratio };
        })
        .sort((a, b) => b.ratio - a.ratio);

    if (!ativos.length) {
        container.hidden = true;
        lista.replaceChildren();
        return;
    }

    container.hidden = false;
    lista.replaceChildren();
    for (const { cat, teto, gasto, ratio } of ativos) {
        const pct = Math.round(ratio * 100);
        const estourado = gasto > teto;
        const alerta = !estourado && pct >= 80;

        const item = document.createElement('div');
        item.className = `orcamento-item${estourado ? ' estourado' : (alerta ? ' alerta' : '')}`;

        const topo = document.createElement('div');
        topo.className = 'orcamento-topo';
        const nomeEl = document.createElement('span');
        nomeEl.className = 'orcamento-nome';
        nomeEl.textContent = NOMES_CAT[cat] || cat;
        const valEl = document.createElement('span');
        valEl.className = 'orcamento-valores';
        valEl.textContent = `${brl.format(gasto)} / ${brl.format(teto)}`;
        topo.append(nomeEl, valEl);

        const barBg = document.createElement('div');
        barBg.className = 'orcamento-barra-bg';
        const barFill = document.createElement('div');
        barFill.className = 'orcamento-barra-fill';
        barFill.style.width = `${Math.min(ratio * 100, 100)}%`;
        barBg.appendChild(barFill);

        const rodape = document.createElement('div');
        rodape.className = 'orcamento-rodape';
        rodape.textContent = estourado
            ? `${pct}% · estourou em ${brl.format(gasto - teto)}`
            : `${pct}% · restam ${brl.format(teto - gasto)}`;

        item.append(topo, barBg, rodape);
        lista.appendChild(item);
    }
}

function renderizarDashboard(dados, mesDesejado) {
    ultimoSnapshotDashboard = { dados, mes: mesDesejado };
    const dadosCategorias = Object.fromEntries(CATEGORIAS_SAIDA.map((c) => [c.value, 0]));
    let totalEntradas = 0;
    let totalSaidas = 0;
    let totalCredito = 0;
    let totalPix = 0;
    let totalBoleto = 0;
    let qtdPendentes = 0;

    gastosAtuais = dados
        ? Object.keys(dados)
            .map((key) => normalizarLancamento({ id: key, ...dados[key] }))
            .filter((g) => typeof g.data === 'string')
            .sort((a, b) => (b.data < a.data ? -1 : b.data > a.data ? 1 : 0))
        : [];

    for (const gasto of gastosAtuais) {
        const valor = Number(gasto.valor) || 0;
        if (gasto.tipo === 'entrada') {
            totalEntradas += valor;
        } else {
            totalSaidas += valor;
            if (gasto.meio === 'credito') totalCredito += valor;
            else if (gasto.meio === 'pix') totalPix += valor;
            else if (gasto.meio === 'boleto') totalBoleto += valor;
            if (!gasto.pago) qtdPendentes++;
            const cat = dadosCategorias[gasto.categoria] !== undefined ? gasto.categoria : 'outros';
            dadosCategorias[cat] += valor;
        }
    }

    const saldoMes = totalEntradas - totalSaidas;
    $('resumoEntradas').textContent = brl.format(totalEntradas);
    $('resumoSaidas').textContent = brl.format(totalSaidas);
    $('resumoSaldo').textContent = `${saldoMes < 0 ? '-' : ''}${brl.format(Math.abs(saldoMes))}`;
    $('cardSaldo').classList.toggle('negativo', saldoMes < 0);
    $('cardSaldo').classList.toggle('positivo', saldoMes > 0);

    const badgePend = $('badgePendentes');
    if (qtdPendentes > 0) {
        badgePend.hidden = false;
        badgePend.textContent = `${qtdPendentes} ${qtdPendentes === 1 ? 'pendente' : 'pendentes'}`;
    } else {
        badgePend.hidden = true;
    }

    const porcentagem = Math.min((totalCredito / userConfig.limite) * 100, 100);
    $('valorTotal').textContent = `${brl.format(totalCredito)} / ${brl.format(userConfig.limite)}`;
    const barra = $('barraProgresso');
    barra.style.width = `${porcentagem}%`;
    barra.style.backgroundColor = porcentagem >= 100 ? 'var(--danger)' : 'var(--primary-color)';

    $('totalPix').textContent = brl.format(totalPix);
    $('totalBoleto').textContent = brl.format(totalBoleto);

    resumoPorDiaAtual = calcularResumoPorDia(gastosAtuais);

    atualizarBotaoHoje(mesDesejado);
    renderizarResumoDia(mesDesejado);
    renderizarTabela(mesDesejado);
    renderizarContasFixas(mesDesejado);
    renderizarOrcamentos(dadosCategorias);
    gerarAnaliseInteligente(dadosCategorias, totalSaidas, totalCredito, totalEntradas, mesDesejado, gastosAtuais);
    carregarComparativoMesAnterior(mesDesejado, totalSaidas);
    atualizarRadarParcelas();
}

function carregarDashboard(mesDesejado) {
    if (unsubFatura) { unsubFatura(); unsubFatura = null; }
    // Sem mês válido o caminho apontaria para TODAS as faturas
    if (!mesDesejado) return;

    if (mesDesejado !== mesCarregadoAtual) {
        mesCarregadoAtual = mesDesejado;
        diaSelecionado = null;
        filtrarPorDia = false;
    }

    if (globalUid) {
        unsubFatura = onValue(ref(db, `financas/${globalUid}/faturas/${mesDesejado}`), (snapshot) => {
            renderizarDashboard(snapshot.val(), mesDesejado);
        });
    } else {
        renderizarDashboard(lerFaturaMesLocal(mesDesejado), mesDesejado);
    }
}

// ---------- Exportar / Importar ----------
$('btnExportar').addEventListener('click', () => {
    if (!gastosAtuais.length) { alert("não tem nada pra exportar neste mês (´｡• ω •｡`)"); return; }

    const blob = new Blob([gerarCSV(gastosAtuais)], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `fatura_${filtroMes.value}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
});

const inputImportCSV = $('inputImportCSV');
$('btnImportar').addEventListener('click', () => inputImportCSV.click());

inputImportCSV.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
        try {
            const { gastos, ignoradas } = lerCSV(String(event.target.result));
            if (!gastos.length) {
                alert("não achei nenhum gasto válido no arquivo (｡•́︿•̀｡) confira o formato: data (dd/mm/aaaa), local, categoria, valor, parcela.");
                return;
            }

            // Cada lançamento vai para o mês/ciclo da sua própria data
            const updates = {};
            const meses = new Set();
            for (const gasto of gastos) {
                const mes = mesDoLancamento(gasto.data, gasto.tipo, gasto.meio);
                const chave = globalUid
                    ? push(ref(db, `financas/${globalUid}/faturas/${mes}`)).key
                    : gerarIdLocal();
                updates[`${mes}/${chave}`] = gasto;
                meses.add(mes);
            }

            const aviso = ignoradas ? `\n${ignoradas} linha(s) inválida(s) serão ignoradas.` : '';
            const destino = meses.size === 1 ? `ao ciclo ${[...meses][0]}` : `a ${meses.size} ciclos diferentes`;
            if (!confirm(`quer importar ${gastos.length} gasto(s) ${destino}? ✧${aviso}`)) return;

            // Uma única escrita: ou salva tudo, ou nada
            if (globalUid) {
                await update(ref(db, `financas/${globalUid}/faturas`), updates);
            } else {
                adicionarGastosLocal(updates);
                carregarDashboard(filtroMes.value || mesAtualReal());
            }
            alert(`${gastos.length} gasto(s) importado(s) ⋆｡˚ (˶ᵔ ᵕ ᵔ˶)`);
        } catch (erro) {
            alert("ops (｡•́︿•̀｡) erro ao importar. confere o arquivo e a conexão?");
        } finally {
            inputImportCSV.value = '';
        }
    };
    reader.readAsText(file);
});

// ---------- Conta / nuvem (opcional) ----------
function mostrarErroAuth(msg) {
    const el = $('authError');
    if (!msg) {
        el.hidden = true;
        el.textContent = '';
    } else {
        el.hidden = false;
        el.textContent = msg;
    }
}

function traduzirErroAuth(erro) {
    const codigo = erro?.code || '';
    if (codigo === 'auth/email-already-in-use') return 'esse e-mail já tem conta. tenta na aba "já tenho conta" ♡';
    if (codigo === 'auth/weak-password') return 'a senha precisa ter pelo menos 6 caracteres';
    if (codigo === 'auth/invalid-email') return 'confere se o e-mail foi digitado direitinho';
    if (codigo === 'auth/invalid-credential' || codigo === 'auth/wrong-password' || codigo === 'auth/user-not-found') {
        return 'e-mail ou senha incorretos (｡•́︿•̀｡)';
    }
    if (codigo === 'auth/popup-closed-by-user' || codigo === 'auth/cancelled-popup-request') {
        return '';
    }
    if (codigo === 'auth/operation-not-allowed') {
        return 'o login com google ainda precisa ser ativado no console do firebase';
    }
    if (codigo === 'auth/unauthorized-domain') {
        return 'este domínio ainda não está autorizado no firebase auth';
    }
    return 'ops (｡•́︿•̀｡) não consegui conectar agora. confere sua internet?';
}

function definirModoAuth(modo) {
    modoAuth = modo;
    const criando = modo === 'signup';
    $('tabSignup').classList.toggle('active', criando);
    $('tabSignup').setAttribute('aria-selected', String(criando));
    $('tabLogin').classList.toggle('active', !criando);
    $('tabLogin').setAttribute('aria-selected', String(!criando));
    $('authSenha').setAttribute('autocomplete', criando ? 'new-password' : 'current-password');
    $('authSenha').placeholder = criando ? 'mínimo 6 caracteres' : 'sua senha';
    $('btnAuthSubmit').textContent = criando ? 'criar conta ♡' : 'entrar ♡';
    mostrarErroAuth('');
}

function abrirModalAuth(modo = 'signup') {
    definirModoAuth(modo);
    $('authForm').reset();
    mostrarErroAuth('');
    registrarModalNoHistorico('auth');
    authModal.classList.add('active');
}

function fecharModalAuth(porPopstate = false) {
    authModal.classList.remove('active');
    mostrarErroAuth('');
    if (!porPopstate) limparModalDoHistorico('auth');
    else if (modalHistoricoAtivo === 'auth') modalHistoricoAtivo = null;
}

function atualizarUIAccount(user) {
    const logado = Boolean(user);
    $('cloudBanner').hidden = logado;

    const btnHeader = $('btnHeaderAuth');
    const iconeHeader = btnHeader.querySelector('i');
    btnHeader.classList.toggle('is-cloud', logado);
    if (logado) {
        const primeiroNome = user.displayName ? user.displayName.trim().split(/\s+/)[0] : '';
        iconeHeader.className = 'ph-fill ph-cloud-check';
        $('headerAuthLabel').textContent = primeiroNome || 'na nuvem';
        btnHeader.title = `conectado como ${user.email || user.displayName || 'usuário'}`;

        $('configAccountIcon').className = 'ph-fill ph-cloud-check';
        $('configAccountText').textContent = `nuvem ativa: ${user.email || user.displayName || 'sua conta'}`;
        $('btnConfigAuth').hidden = true;
        $('btnLogout').hidden = false;
    } else {
        iconeHeader.className = 'ph ph-cloud-arrow-up';
        $('headerAuthLabel').textContent = 'entrar';
        btnHeader.title = 'criar conta ou entrar para salvar na nuvem';

        $('configAccountIcon').className = 'ph-fill ph-device-mobile';
        $('configAccountText').textContent = 'salvando apenas neste dispositivo';
        $('btnConfigAuth').hidden = false;
        $('btnLogout').hidden = true;
    }
}

async function migrarDadosLocaisParaNuvem(uid) {
    if (!temDadosLocais()) return;
    const localConfig = lerConfigLocal();
    const localFaturas = lerFaturasLocal();
    const localFixas = lerContasFixasLocal();
    const localCofrinhos = lerCofrinhosLocal();
    const qtdGastos = contarGastosLocais();
    const qtdFixas = Object.keys(localFixas).length;
    const qtdCofrinhos = Object.keys(localCofrinhos).length;

    try {
        const snap = await get(ref(db, `financas/${uid}`));
        if (!snap.exists()) {
            // Conta nova na nuvem: leva direto tudo o que a pessoa já configurou e registrou
            const payload = {
                config: localConfig ? { ...PADRAO, ...localConfig } : { ...PADRAO }
            };
            if (qtdGastos > 0) payload.faturas = localFaturas;
            if (qtdFixas > 0) payload.contasFixas = localFixas;
            if (qtdCofrinhos > 0) payload.cofrinhos = localCofrinhos;
            await set(ref(db, `financas/${uid}`), payload);
            limparDadosLocais();
            return;
        }

        // Conta já existente na nuvem: só pergunta se houver gastos, contas fixas ou metas locais para mesclar
        if ((qtdGastos > 0 || qtdFixas > 0 || qtdCofrinhos > 0) && acabouDeLogar) {
            const querJuntar = confirm(
                `você tem lançamentos salvos neste dispositivo. quer enviar eles para a sua conta na nuvem? ☁`
            );
            if (querJuntar) {
                const updates = {};
                for (const [mes, itens] of Object.entries(localFaturas)) {
                    if (!itens || typeof itens !== 'object') continue;
                    for (const gasto of Object.values(itens)) {
                        const chave = push(ref(db, `financas/${uid}/faturas/${mes}`)).key;
                        updates[`faturas/${mes}/${chave}`] = gasto;
                    }
                }
                for (const fixa of Object.values(localFixas)) {
                    const chave = push(ref(db, `financas/${uid}/contasFixas`)).key;
                    updates[`contasFixas/${chave}`] = fixa;
                }
                for (const meta of Object.values(localCofrinhos)) {
                    const chave = push(ref(db, `financas/${uid}/cofrinhos`)).key;
                    updates[`cofrinhos/${chave}`] = meta;
                }
                if (Object.keys(updates).length) {
                    await update(ref(db, `financas/${uid}`), updates);
                }
                limparDadosLocais();
            }
        }
    } catch (erro) {
        console.warn('Não foi possível migrar dados locais:', erro);
    }
}

function iniciarModoLocal() {
    globalUid = null;
    usuarioAtual = null;
    atualizarUIAccount(null);

    const localConfig = lerConfigLocal();
    userConfig = localConfig ? { ...PADRAO, ...localConfig } : { ...PADRAO };
    if (!Array.isArray(userConfig.atalhos)) userConfig.atalhos = PADRAO.atalhos;

    aplicarConfiguracoesNaTela();
    if (!usuarioEscolheuMes || !filtroMes.value) filtroMes.value = mesAtualReal();
    carregarContasFixas();
    carregarCofrinhos();
    carregarDashboard(filtroMes.value);
}

$('tabSignup').addEventListener('click', () => definirModoAuth('signup'));
$('tabLogin').addEventListener('click', () => definirModoAuth('login'));
$('btnBannerAuth').addEventListener('click', () => abrirModalAuth('signup'));
$('btnHeaderAuth').addEventListener('click', () => {
    if (usuarioAtual) abrirModalConfig(false);
    else abrirModalAuth('signup');
});
$('btnConfigAuth').addEventListener('click', () => {
    fecharModalConfig(true);
    abrirModalAuth('signup');
});
$('btnCloseAuthModal').addEventListener('click', () => fecharModalAuth());
$('btnCloseAuthModalX').addEventListener('click', () => fecharModalAuth());
authModal.addEventListener('click', (e) => {
    if (e.target === authModal) fecharModalAuth();
});

$('btnGoogleAuth').addEventListener('click', async () => {
    const btn = $('btnGoogleAuth');
    btn.disabled = true;
    mostrarErroAuth('');
    try {
        acabouDeLogar = true;
        const provider = new GoogleAuthProvider();
        await signInWithPopup(auth, provider);
        fecharModalAuth();
    } catch (erro) {
        acabouDeLogar = false;
        const msg = traduzirErroAuth(erro);
        if (msg) mostrarErroAuth(msg);
    } finally {
        btn.disabled = false;
    }
});

$('authForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = $('btnAuthSubmit');
    const email = $('authEmail').value.trim();
    const senha = $('authSenha').value;

    btn.disabled = true;
    mostrarErroAuth('');
    try {
        acabouDeLogar = true;
        if (modoAuth === 'signup') {
            await createUserWithEmailAndPassword(auth, email, senha);
        } else {
            await signInWithEmailAndPassword(auth, email, senha);
        }
        fecharModalAuth();
    } catch (erro) {
        acabouDeLogar = false;
        mostrarErroAuth(traduzirErroAuth(erro));
    } finally {
        btn.disabled = false;
    }
});

$('btnLogout').addEventListener('click', async () => {
    if (!confirm('quer sair da sua conta na nuvem? seus dados continuam salvos lá ☁')) return;
    try {
        await signOut(auth);
        configModal.classList.remove('active');
    } catch {
        alert('ops (｡•́︿•̀｡) não consegui sair agora');
    }
});

// Inicia imediatamente em modo local para a tela nunca travar esperando rede
iniciarModoLocal();

onAuthStateChanged(auth, async (user) => {
    if (unsubConfig) { unsubConfig(); unsubConfig = null; }
    if (unsubFatura) { unsubFatura(); unsubFatura = null; }
    if (unsubFixas) { unsubFixas(); unsubFixas = null; }
    if (unsubCofrinhos) { unsubCofrinhos(); unsubCofrinhos = null; }

    if (!user) {
        acabouDeLogar = false;
        iniciarModoLocal();
        return;
    }

    globalUid = user.uid;
    usuarioAtual = user;
    atualizarUIAccount(user);

    await migrarDadosLocaisParaNuvem(globalUid);
    acabouDeLogar = false;

    carregarContasFixas();
    carregarCofrinhos();
    unsubConfig = onValue(ref(db, `financas/${globalUid}/config`), (snap) => {
        const primeiraVez = !snap.exists();
        userConfig = primeiraVez ? { ...PADRAO } : { ...PADRAO, ...snap.val() };
        if (!Array.isArray(userConfig.atalhos)) userConfig.atalhos = PADRAO.atalhos;

        aplicarConfiguracoesNaTela();
        if (primeiraVez) abrirModalConfig(true);

        if (!usuarioEscolheuMes || !filtroMes.value) filtroMes.value = mesAtualReal();
        carregarDashboard(filtroMes.value);
    });
});

filtroMes.addEventListener('change', (e) => {
    usuarioEscolheuMes = Boolean(e.target.value);
    if (!e.target.value) e.target.value = mesAtualReal();
    atualizarBotaoHoje(e.target.value);
    carregarDashboard(e.target.value);
});

$('btnMesAnterior').addEventListener('click', () => {
    const novoMes = somarMesIso(filtroMes.value || mesAtualReal(), -1);
    usuarioEscolheuMes = novoMes !== mesAtualReal();
    filtroMes.value = novoMes;
    atualizarBotaoHoje(novoMes);
    carregarDashboard(novoMes);
});

$('btnMesProximo').addEventListener('click', () => {
    const novoMes = somarMesIso(filtroMes.value || mesAtualReal(), 1);
    usuarioEscolheuMes = novoMes !== mesAtualReal();
    filtroMes.value = novoMes;
    atualizarBotaoHoje(novoMes);
    carregarDashboard(novoMes);
});

$('btnMesHoje').addEventListener('click', () => {
    const atual = mesAtualReal();
    usuarioEscolheuMes = false;
    filtroMes.value = atual;
    atualizarBotaoHoje(atual);
    carregarDashboard(atual);
});

// ---------- Busca rápida no histórico ----------
$('inputBuscaHistorico').addEventListener('input', (e) => {
    const bruto = e.target.value;
    termoBusca = normalizarTexto(bruto.trim());
    $('btnLimparBusca').hidden = !bruto;
    renderizarTabela(filtroMes.value || mesAtualReal());
});

$('btnLimparBusca').addEventListener('click', () => {
    $('inputBuscaHistorico').value = '';
    termoBusca = '';
    $('btnLimparBusca').hidden = true;
    $('inputBuscaHistorico').focus();
    renderizarTabela(filtroMes.value || mesAtualReal());
});

// ---------- Editar lançamento ----------
function atualizarCamposEdicao() {
    const ehSaida = tipoEdicao === 'saida';
    const meio = $('editMeio').value;
    $('editGrupoMeio').hidden = !ehSaida;
    $('editGrupoPago').hidden = !(ehSaida && meio !== 'credito');
}

function definirTipoEdicao(tipo, categoriaPreferida = null) {
    tipoEdicao = tipo === 'entrada' ? 'entrada' : 'saida';
    const ehEntrada = tipoEdicao === 'entrada';

    $('btnEditTipoSaida').classList.toggle('active', !ehEntrada);
    $('btnEditTipoSaida').setAttribute('aria-selected', String(!ehEntrada));
    $('btnEditTipoEntrada').classList.toggle('active', ehEntrada);
    $('btnEditTipoEntrada').setAttribute('aria-selected', String(ehEntrada));

    const selectCat = $('editCategoria');
    const lista = ehEntrada ? CATEGORIAS_ENTRADA : CATEGORIAS_SAIDA;
    const valorAtual = categoriaPreferida || selectCat.value;
    selectCat.replaceChildren();
    let existe = false;
    for (const item of lista) {
        const opt = document.createElement('option');
        opt.value = item.value;
        opt.textContent = item.label;
        if (item.value === valorAtual) existe = true;
        selectCat.appendChild(opt);
    }
    if (existe) selectCat.value = valorAtual;

    atualizarCamposEdicao();
}

function abrirModalEdit(gasto, mes) {
    editando = { mes, id: gasto.id, original: gasto };

    $('editValor').value = Number(gasto.valor) || '';
    $('editLocal').value = String(gasto.local ?? '');
    $('editData').value = typeof gasto.data === 'string' ? gasto.data.split('T')[0] : hojeLocal();
    $('editMeio').value = gasto.tipo === 'saida' ? (NOMES_MEIO[gasto.meio] ? gasto.meio : 'credito') : 'pix';
    $('editPago').checked = gasto.pago !== false;
    definirTipoEdicao(gasto.tipo, gasto.categoria);

    const aviso = $('editModalSubtitle');
    const grupoPropagar = $('editGrupoPropagar');
    const chkPropagar = $('editPropagar');
    const labelPropagar = $('editPropagarLabel');

    if (gasto.parcelado) {
        aviso.hidden = false;
        aviso.textContent = `parcela ${gasto.parcelaAtual}/${gasto.parcelaTotal}`;
        grupoPropagar.hidden = false;
        chkPropagar.checked = true;
        labelPropagar.textContent = 'aplicar categoria, descrição e valor nas parcelas restantes ✧';
    } else if (gasto.contaFixaId) {
        aviso.hidden = false;
        aviso.textContent = 'conta fixa mensal';
        grupoPropagar.hidden = false;
        chkPropagar.checked = true;
        labelPropagar.textContent = 'atualizar também a conta fixa e meses restantes ✧';
    } else {
        aviso.hidden = true;
        aviso.textContent = '';
        grupoPropagar.hidden = true;
        chkPropagar.checked = false;
    }

    registrarModalNoHistorico('edit');
    editModal.classList.add('active');
}

function fecharModalEdit(porPopstate = false) {
    editModal.classList.remove('active');
    editando = null;
    if (!porPopstate) limparModalDoHistorico('edit');
    else if (modalHistoricoAtivo === 'edit') modalHistoricoAtivo = null;
}

$('btnEditTipoSaida').addEventListener('click', () => definirTipoEdicao('saida'));
$('btnEditTipoEntrada').addEventListener('click', () => definirTipoEdicao('entrada'));
$('editMeio').addEventListener('change', atualizarCamposEdicao);
$('btnCloseEditModal').addEventListener('click', () => fecharModalEdit());
$('btnCloseEditModalX').addEventListener('click', () => fecharModalEdit());
editModal.addEventListener('click', (e) => {
    if (e.target === editModal) fecharModalEdit();
});

$('editForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!editando) return;

    const btn = $('btnEditSubmit');
    const valor = parseFloat($('editValor').value);
    const local = $('editLocal').value.trim();
    const dataSelecionada = $('editData').value;
    const ehEntrada = tipoEdicao === 'entrada';
    const meio = ehEntrada ? 'pix' : $('editMeio').value;
    const categoria = $('editCategoria').value;
    const pago = ehEntrada ? true : (meio === 'credito' ? true : $('editPago').checked);

    if (!Number.isFinite(valor) || valor <= 0 || !local || !dataSelecionada) {
        alert('preenche valor, descrição e data direitinho ( ˶ˆ ᗜ ˆ˵ )');
        return;
    }

    const { mes: mesAntigo, id, original } = editando;
    const horaOrig = typeof original.data === 'string' && original.data.includes('T')
        ? original.data.split('T')[1]
        : horaLocal();
    const dataFinal = `${dataSelecionada}T${horaOrig}`;
    const mesNovo = mesDoLancamento(dataFinal, tipoEdicao, meio);

    const propagar = !$('editGrupoPropagar').hidden && $('editPropagar').checked;
    const manterParcela = !ehEntrada && meio === 'credito' && Boolean(original.parcelado);
    const atualizado = {
        valor,
        local,
        categoria,
        data: dataFinal,
        tipo: tipoEdicao,
        meio,
        pago,
        parcelado: manterParcela,
        parcelaAtual: manterParcela ? (Number(original.parcelaAtual) || 1) : 1,
        parcelaTotal: manterParcela ? (Number(original.parcelaTotal) || 1) : 1
    };
    if (manterParcela && original.grupoParcela) atualizado.grupoParcela = original.grupoParcela;
    if (!ehEntrada && original.contaFixaId) atualizado.contaFixaId = original.contaFixaId;

    btn.disabled = true;
    btn.textContent = 'salvando ⋆˚';
    try {
        let propagouParcelas = false;

        if (manterParcela && propagar) {
            const relacionadas = await encontrarParcelasRelacionadas(original, mesAntigo, id);
            const parcelaOrigNum = Number(original.parcelaAtual) || 1;
            const restantes = relacionadas.filter((p) => {
                if (p.mes === mesAntigo && p.id === id) return false;
                return (Number(p.item?.parcelaAtual) || 0) > parcelaOrigNum || p.mes > mesAntigo;
            });

            if (restantes.length > 0) {
                const grupoId = original.grupoParcela || `grp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
                atualizado.grupoParcela = grupoId;

                if (globalUid) {
                    const updates = {};
                    if (mesNovo === mesAntigo) {
                        updates[`${mesAntigo}/${id}`] = atualizado;
                    } else {
                        updates[`${mesAntigo}/${id}`] = null;
                        updates[`${mesNovo}/${id}`] = atualizado;
                    }
                    for (const p of restantes) {
                        updates[`${p.mes}/${p.id}`] = {
                            ...p.item,
                            local,
                            categoria,
                            valor,
                            grupoParcela: grupoId
                        };
                    }
                    await update(ref(db, `financas/${globalUid}/faturas`), updates);
                } else {
                    if (mesNovo === mesAntigo) {
                        atualizarGastoLocal(mesAntigo, id, atualizado);
                    } else {
                        removerGastoLocal(mesAntigo, id);
                        adicionarGastosLocal({ [`${mesNovo}/${id}`]: atualizado });
                    }
                    for (const p of restantes) {
                        atualizarGastoLocal(p.mes, p.id, { local, categoria, valor, grupoParcela: grupoId });
                    }
                }
                propagouParcelas = true;
            }
        }

        if (!propagouParcelas) {
            if (globalUid) {
                if (mesNovo === mesAntigo) {
                    await set(ref(db, `financas/${globalUid}/faturas/${mesAntigo}/${id}`), atualizado);
                } else {
                    await update(ref(db, `financas/${globalUid}/faturas`), {
                        [`${mesAntigo}/${id}`]: null,
                        [`${mesNovo}/${id}`]: atualizado
                    });
                }
            } else {
                if (mesNovo === mesAntigo) {
                    atualizarGastoLocal(mesAntigo, id, atualizado);
                } else {
                    removerGastoLocal(mesAntigo, id);
                    adicionarGastosLocal({ [`${mesNovo}/${id}`]: atualizado });
                }
            }
        }

        if (!ehEntrada && original.contaFixaId && propagar) {
            const fixa = contasFixasAtuais.find((f) => f.id === original.contaFixaId);
            if (fixa) {
                const novaFixa = {
                    nome: local,
                    valor,
                    diaVencimento: fixa.diaVencimento || 1,
                    meio,
                    categoria
                };
                if (globalUid) {
                    await set(ref(db, `financas/${globalUid}/contasFixas/${fixa.id}`), novaFixa);
                } else {
                    salvarContaFixaLocal(fixa.id, novaFixa);
                    carregarContasFixas();
                }
            }

            const todasFaturas = globalUid
                ? ((await get(ref(db, `financas/${globalUid}/faturas`))).val() || {})
                : lerFaturasLocal();
            const updatesFixa = {};
            for (const [m, itens] of Object.entries(todasFaturas)) {
                if (m <= mesAntigo || !itens || typeof itens !== 'object') continue;
                for (const [fid, item] of Object.entries(itens)) {
                    if (item && item.contaFixaId === original.contaFixaId) {
                        if (globalUid) {
                            updatesFixa[`${m}/${fid}`] = { ...item, local, categoria, valor, meio };
                        } else {
                            atualizarGastoLocal(m, fid, { local, categoria, valor, meio });
                        }
                    }
                }
            }
            if (globalUid && Object.keys(updatesFixa).length > 0) {
                await update(ref(db, `financas/${globalUid}/faturas`), updatesFixa);
            }
        }

        fecharModalEdit();
        if (propagouParcelas) atualizarRadarParcelas();
        if (mesNovo !== filtroMes.value) {
            usuarioEscolheuMes = mesNovo !== mesAtualReal();
            filtroMes.value = mesNovo;
            atualizarBotaoHoje(mesNovo);
            carregarDashboard(mesNovo);
        } else if (!globalUid) {
            carregarDashboard(mesNovo);
        }
    } catch {
        alert('ops (｡•́︿•̀｡) não consegui salvar as alterações. confere a conexão?');
    } finally {
        btn.disabled = false;
        btn.textContent = 'salvar alterações ♡';
    }
});

// ---------- Filtros do histórico ----------
$('filtroTipoGroup').addEventListener('click', (e) => {
    const btn = e.target.closest('.filtro-pill');
    if (!btn) return;
    filtroAtivo = btn.dataset.filtro || 'todos';
    document.querySelectorAll('.filtro-pill').forEach((pill) => {
        const ativo = pill === btn;
        pill.classList.toggle('active', ativo);
        pill.setAttribute('aria-selected', String(ativo));
    });
    renderizarTabela(filtroMes.value || mesAtualReal());
});

// ---------- Contas fixas (criar / pagar / excluir) ----------
$('btnToggleCofrinhoForm').addEventListener('click', () => {
    const form = $('cofrinhoForm');
    form.hidden = !form.hidden;
    if (!form.hidden) $('cofrinhoNome').focus();
});

$('cofrinhoForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const nome = $('cofrinhoNome').value.trim();
    const alvo = parseFloat($('cofrinhoAlvo').value);
    const inicialRaw = parseFloat($('cofrinhoInicial').value);
    const taxaRaw = parseFloat($('cofrinhoTaxa').value);
    const guardado = Number.isFinite(inicialRaw) && inicialRaw >= 0 ? inicialRaw : 0;
    const taxaMensal = Number.isFinite(taxaRaw) && taxaRaw > 0 ? taxaRaw : 0;

    if (!nome || !Number.isFinite(alvo) || alvo <= 0) {
        alert('preenche o nome e um valor de meta maior que zero ( ˶ˆ ᗜ ˆ˵ )');
        return;
    }

    const meta = { nome, alvo, guardado, depositado: guardado, taxaMensal };
    try {
        if (globalUid) {
            const chave = push(ref(db, `financas/${globalUid}/cofrinhos`)).key;
            await set(ref(db, `financas/${globalUid}/cofrinhos/${chave}`), meta);
        } else {
            salvarCofrinhoLocal(gerarIdLocal(), meta);
            carregarCofrinhos();
        }
        $('cofrinhoForm').reset();
        $('cofrinhoForm').hidden = true;
    } catch {
        alert('ops (｡•́︿•̀｡) não consegui criar a meta');
    }
});

function atualizarPreviewCofrinho() {
    const el = $('editCofrinhoPreview');
    if (!el) return;
    const guardado = Math.max(parseFloat($('editCofrinhoGuardado').value) || 0, 0);
    const depositado = Math.max(parseFloat($('editCofrinhoDepositado').value) || 0, 0);
    const taxa = Math.max(parseFloat($('editCofrinhoTaxa').value) || 0, 0);
    const rend = Math.max(0, Math.round((guardado - depositado) * 100) / 100);
    const pct = depositado > 0 ? (rend / depositado) * 100 : 0;

    const partes = [];
    if (rend > 0) {
        partes.push(`rendimento acumulado: +${brlReal.format(rend)}${depositado > 0 ? ` (+${formatarPct(pct)})` : ''}`);
    } else {
        partes.push('sem rendimento registrado ainda');
    }
    if (taxa > 0) {
        const est = Math.round(((guardado * taxa) / 100) * 100) / 100;
        partes.push(`previsão: ~+${brlReal.format(est)}/mês`);
    }
    el.textContent = partes.join(' · ');
}

function abrirModalCofrinho(metaRaw) {
    const meta = normalizarCofrinho(metaRaw);
    editandoCofrinhoId = meta.id;
    $('editCofrinhoNome').value = meta.nome;
    $('editCofrinhoAlvo').value = meta.alvo;
    $('editCofrinhoGuardado').value = meta.guardado;
    $('editCofrinhoDepositado').value = meta.depositado;
    $('editCofrinhoTaxa').value = meta.taxaMensal > 0 ? meta.taxaMensal : '';
    atualizarPreviewCofrinho();
    registrarModalNoHistorico('cofrinho');
    cofrinhoModal.classList.add('active');
}

function fecharModalCofrinho(porPopstate = false) {
    cofrinhoModal.classList.remove('active');
    editandoCofrinhoId = null;
    if (!porPopstate) limparModalDoHistorico('cofrinho');
    else if (modalHistoricoAtivo === 'cofrinho') modalHistoricoAtivo = null;
}

['editCofrinhoGuardado', 'editCofrinhoDepositado', 'editCofrinhoTaxa'].forEach((id) => {
    $(id).addEventListener('input', atualizarPreviewCofrinho);
});
$('btnCloseCofrinhoModal').addEventListener('click', () => fecharModalCofrinho());
$('btnCloseCofrinhoModalX').addEventListener('click', () => fecharModalCofrinho());
cofrinhoModal.addEventListener('click', (e) => {
    if (e.target === cofrinhoModal) fecharModalCofrinho();
});

$('editCofrinhoForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!editandoCofrinhoId) return;

    const nome = $('editCofrinhoNome').value.trim();
    const alvo = parseFloat($('editCofrinhoAlvo').value);
    const guardadoRaw = parseFloat($('editCofrinhoGuardado').value);
    const depositadoRaw = parseFloat($('editCofrinhoDepositado').value);
    const taxaRaw = parseFloat($('editCofrinhoTaxa').value);

    const guardado = Number.isFinite(guardadoRaw) && guardadoRaw >= 0 ? Math.round(guardadoRaw * 100) / 100 : NaN;
    const depositado = Number.isFinite(depositadoRaw) && depositadoRaw >= 0 ? Math.round(depositadoRaw * 100) / 100 : NaN;
    const taxaMensal = Number.isFinite(taxaRaw) && taxaRaw > 0 ? taxaRaw : 0;

    if (!nome || !Number.isFinite(alvo) || alvo <= 0 || Number.isNaN(guardado) || Number.isNaN(depositado)) {
        alert('confere os valores da meta direitinho ( ˶ˆ ᗜ ˆ˵ )');
        return;
    }

    const atualizado = { nome, alvo, guardado, depositado, taxaMensal };
    const btn = $('btnEditCofrinhoSubmit');
    btn.disabled = true;
    try {
        if (globalUid) {
            await set(ref(db, `financas/${globalUid}/cofrinhos/${editandoCofrinhoId}`), atualizado);
        } else {
            salvarCofrinhoLocal(editandoCofrinhoId, atualizado);
            carregarCofrinhos();
        }
        fecharModalCofrinho();
    } catch {
        alert('ops (｡•́︿•̀｡) não consegui salvar as alterações da meta');
    } finally {
        btn.disabled = false;
    }
});

$('listaCofrinhos').addEventListener('click', async (e) => {
    const btnEditar = e.target.closest('[data-acao="editar-cofrinho"]');
    if (btnEditar) {
        const meta = cofrinhosAtuais.find((m) => m.id === btnEditar.dataset.id);
        if (meta) abrirModalCofrinho(meta);
        return;
    }

    const btnGuardar = e.target.closest('[data-acao="guardar-cofrinho"]');
    const btnRendeu = e.target.closest('[data-acao="rendimento-cofrinho"]');
    const btnRetirar = e.target.closest('[data-acao="retirar-cofrinho"]');
    if (btnGuardar || btnRendeu || btnRetirar) {
        const id = (btnGuardar || btnRendeu || btnRetirar).dataset.id;
        const metaRaw = cofrinhosAtuais.find((m) => m.id === id);
        if (!metaRaw) return;
        const meta = normalizarCofrinho(metaRaw);

        const msgPrompt = btnGuardar
            ? `quanto você quer guardar em "${meta.nome}"? (r$)`
            : btnRendeu
                ? `quanto rendeu em "${meta.nome}"? (r$)`
                : `quanto você quer retirar de "${meta.nome}"? (r$)`;
        const texto = prompt(msgPrompt);
        if (texto === null) return;
        const valor = parseFloat(texto.trim().replace(',', '.'));
        if (!Number.isFinite(valor) || valor <= 0) {
            alert('digita um valor válido maior que zero ( ˶ˆ ᗜ ˆ˵ )');
            return;
        }

        let novoGuardado = meta.guardado;
        let novoDepositado = meta.depositado;
        if (btnGuardar) {
            novoGuardado = Math.round((meta.guardado + valor) * 100) / 100;
            novoDepositado = Math.round((meta.depositado + valor) * 100) / 100;
        } else if (btnRendeu) {
            novoGuardado = Math.round((meta.guardado + valor) * 100) / 100;
        } else {
            novoGuardado = Math.max(0, Math.round((meta.guardado - valor) * 100) / 100);
            novoDepositado = Math.min(meta.depositado, novoGuardado);
        }

        const atualizado = {
            nome: meta.nome,
            alvo: meta.alvo,
            guardado: novoGuardado,
            depositado: novoDepositado,
            taxaMensal: meta.taxaMensal
        };
        try {
            if (globalUid) {
                await set(ref(db, `financas/${globalUid}/cofrinhos/${id}`), atualizado);
            } else {
                salvarCofrinhoLocal(id, atualizado);
                carregarCofrinhos();
            }
        } catch {
            alert('ops (｡•́︿•̀｡) não consegui atualizar a meta');
        }
        return;
    }

    const btnApagar = e.target.closest('[data-acao="apagar-cofrinho"]');
    if (btnApagar) {
        const id = btnApagar.dataset.id;
        const meta = cofrinhosAtuais.find((m) => m.id === id);
        if (!meta || !confirm(`apagar a meta "${meta.nome}"?`)) return;
        try {
            if (globalUid) {
                await remove(ref(db, `financas/${globalUid}/cofrinhos/${id}`));
            } else {
                removerCofrinhoLocal(id);
                carregarCofrinhos();
            }
        } catch {
            alert('ops (｡•́︿•̀｡) não consegui apagar a meta');
        }
    }
});

$('btnToggleFixaForm').addEventListener('click', () => {
    const form = $('fixaForm');
    if (editandoFixaId !== null) {
        editandoFixaId = null;
        form.reset();
        const btnSalvar = form.querySelector('.btn-fixa-salvar');
        if (btnSalvar) btnSalvar.textContent = 'salvar conta fixa ♡';
    }
    form.hidden = !form.hidden;
    if (!form.hidden) $('fixaNome').focus();
});

$('fixaForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const nome = $('fixaNome').value.trim();
    const valor = parseFloat($('fixaValor').value);
    const diaVencimento = parseInt($('fixaDia').value, 10);
    const meio = $('fixaMeio').value;
    const categoria = $('fixaCat').value;

    if (!nome || !Number.isFinite(valor) || valor <= 0 || !Number.isInteger(diaVencimento) || diaVencimento < 1 || diaVencimento > 31) {
        alert('preenche nome, valor e dia (1 a 31) da conta fixa ( ˶ˆ ᗜ ˆ˵ )');
        return;
    }

    const conta = { nome, valor, diaVencimento, meio, categoria };
    const form = $('fixaForm');
    const btnSalvar = form.querySelector('.btn-fixa-salvar');
    try {
        if (editandoFixaId) {
            const fixaId = editandoFixaId;
            const mesRef = filtroMes.value || mesAtualReal();
            if (globalUid) {
                await set(ref(db, `financas/${globalUid}/contasFixas/${fixaId}`), conta);
            } else {
                salvarContaFixaLocal(fixaId, conta);
            }

            const todasFaturas = globalUid
                ? ((await get(ref(db, `financas/${globalUid}/faturas`))).val() || {})
                : lerFaturasLocal();
            const updates = {};
            for (const [m, itens] of Object.entries(todasFaturas)) {
                if (m < mesRef || !itens || typeof itens !== 'object') continue;
                for (const [fid, item] of Object.entries(itens)) {
                    if (item && item.contaFixaId === fixaId) {
                        if (globalUid) {
                            updates[`${m}/${fid}`] = { ...item, local: nome, categoria, valor, meio };
                        } else {
                            atualizarGastoLocal(m, fid, { local: nome, categoria, valor, meio });
                        }
                    }
                }
            }
            if (globalUid && Object.keys(updates).length > 0) {
                await update(ref(db, `financas/${globalUid}/faturas`), updates);
            }

            editandoFixaId = null;
            if (btnSalvar) btnSalvar.textContent = 'salvar conta fixa ♡';
            if (!globalUid) {
                carregarContasFixas();
                carregarDashboard(mesRef);
            }
        } else {
            if (globalUid) {
                const chave = push(ref(db, `financas/${globalUid}/contasFixas`)).key;
                await set(ref(db, `financas/${globalUid}/contasFixas/${chave}`), conta);
            } else {
                salvarContaFixaLocal(gerarIdLocal(), conta);
                carregarContasFixas();
            }
        }
        form.reset();
        form.hidden = true;
    } catch {
        alert('ops (｡•́︿•̀｡) não consegui salvar a conta fixa');
    }
});

$('listaFixas').addEventListener('click', async (e) => {
    const btnPagar = e.target.closest('[data-acao="pagar-fixa"]');
    if (btnPagar) {
        const fixaId = btnPagar.dataset.fixaId;
        const mes = btnPagar.dataset.mes || filtroMes.value || mesAtualReal();
        const fixa = contasFixasAtuais.find((f) => f.id === fixaId);
        if (!fixa) return;

        const existente = gastosAtuais.find((g) => g.contaFixaId === fixaId);
        try {
            if (existente) {
                const novoPago = !existente.pago;
                if (globalUid) {
                    await update(ref(db, `financas/${globalUid}/faturas/${mes}/${existente.id}`), { pago: novoPago });
                } else {
                    atualizarGastoLocal(mes, existente.id, { pago: novoPago });
                    carregarDashboard(mes);
                }
            } else {
                const [anoStr, mesStr] = mes.split('-');
                const dia = Math.min(fixa.diaVencimento || 1, ultimoDiaDoMes(Number(anoStr), Number(mesStr)));
                const dataFinal = `${anoStr}-${mesStr}-${pad2(dia)}T${horaLocal()}`;
                const chave = globalUid
                    ? push(ref(db, `financas/${globalUid}/faturas/${mes}`)).key
                    : gerarIdLocal();
                const registro = {
                    valor: Number(fixa.valor) || 0,
                    local: fixa.nome,
                    categoria: fixa.categoria || 'contas',
                    data: dataFinal,
                    tipo: 'saida',
                    meio: fixa.meio || 'boleto',
                    pago: true,
                    parcelado: false,
                    parcelaAtual: 1,
                    parcelaTotal: 1,
                    contaFixaId: fixa.id
                };
                if (globalUid) {
                    await set(ref(db, `financas/${globalUid}/faturas/${mes}/${chave}`), registro);
                } else {
                    adicionarGastosLocal({ [`${mes}/${chave}`]: registro });
                    carregarDashboard(mes);
                }
            }
        } catch {
            alert('ops (｡•́︿•̀｡) não consegui atualizar o pagamento');
        }
        return;
    }

    const btnEditar = e.target.closest('[data-acao="editar-fixa"]');
    if (btnEditar) {
        const fixaId = btnEditar.dataset.fixaId;
        const fixa = contasFixasAtuais.find((f) => f.id === fixaId);
        if (!fixa) return;
        editandoFixaId = fixa.id;
        $('fixaNome').value = fixa.nome || '';
        $('fixaValor').value = Number(fixa.valor) || '';
        $('fixaDia').value = fixa.diaVencimento || 1;
        $('fixaMeio').value = fixa.meio || 'boleto';
        $('fixaCat').value = fixa.categoria || 'contas';
        const form = $('fixaForm');
        const btnSalvar = form.querySelector('.btn-fixa-salvar');
        if (btnSalvar) btnSalvar.textContent = 'atualizar conta fixa ♡';
        form.hidden = false;
        $('fixaNome').focus();
        return;
    }

    const btnApagar = e.target.closest('[data-acao="apagar-fixa"]');
    if (btnApagar) {
        const fixaId = btnApagar.dataset.fixaId;
        const fixa = contasFixasAtuais.find((f) => f.id === fixaId);
        if (!fixa || !confirm(`remover "${fixa.nome}" das contas fixas mensais? (os meses já lançados continuam no histórico)`)) return;
        try {
            if (globalUid) {
                await remove(ref(db, `financas/${globalUid}/contasFixas/${fixaId}`));
            } else {
                removerContaFixaLocal(fixaId);
                carregarContasFixas();
            }
        } catch {
            alert('ops (｡•́︿•̀｡) não consegui remover a conta fixa');
        }
    }
});

// ---------- Registrar lançamento (saída / entrada) ----------
function atualizarCamposMeio() {
    const ehSaida = tipoLancamento === 'saida';
    const meio = $('meioPagamento').value;
    $('grupoMeio').hidden = !ehSaida;
    $('containerAtalhos').hidden = !ehSaida;
    $('grupoParcelas').hidden = !(ehSaida && meio === 'credito');
    $('grupoStatusPago').hidden = !(ehSaida && meio !== 'credito');
    if (ehSaida && meio !== 'credito') {
        $('isPago').checked = meio === 'pix';
    }
    if (!ehSaida || meio !== 'credito') {
        $('isParcelado').checked = false;
        $('parcelasDiv').classList.remove('visible');
    }
}

function definirTipoLancamento(tipo) {
    tipoLancamento = tipo === 'entrada' ? 'entrada' : 'saida';
    const ehEntrada = tipoLancamento === 'entrada';

    $('btnTipoSaida').classList.toggle('active', !ehEntrada);
    $('btnTipoSaida').setAttribute('aria-selected', String(!ehEntrada));
    $('btnTipoEntrada').classList.toggle('active', ehEntrada);
    $('btnTipoEntrada').setAttribute('aria-selected', String(ehEntrada));

    $('labelLocal').textContent = ehEntrada ? 'origem / descrição' : 'local / descrição';
    $('local').placeholder = ehEntrada ? 'ex: salário, pix, freela' : 'ex: mercado';
    $('btnRegistrar').textContent = ehEntrada ? 'registrar entrada ⋆｡˚' : 'registrar saída ⋆｡˚';

    const selectCat = $('categoria');
    const lista = ehEntrada ? CATEGORIAS_ENTRADA : CATEGORIAS_SAIDA;
    selectCat.replaceChildren();
    for (const item of lista) {
        const opt = document.createElement('option');
        opt.value = item.value;
        opt.textContent = item.label;
        selectCat.appendChild(opt);
    }

    atualizarCamposMeio();
}

$('btnTipoSaida').addEventListener('click', () => definirTipoLancamento('saida'));
$('btnTipoEntrada').addEventListener('click', () => definirTipoLancamento('entrada'));
$('meioPagamento').addEventListener('change', atualizarCamposMeio);
definirTipoLancamento('saida');

$('isParcelado').addEventListener('change', (e) => {
    $('parcelasDiv').classList.toggle('visible', e.target.checked);
});

financeForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btnSubmit = $('btnRegistrar');

    const valor = parseFloat($('valor').value);
    const local = $('local').value.trim();
    const dataSelecionada = $('dataGasto').value;
    const ehEntrada = tipoLancamento === 'entrada';
    const meio = ehEntrada ? 'pix' : $('meioPagamento').value;
    const isParcelado = !ehEntrada && meio === 'credito' && $('isParcelado').checked;
    const pAtual = isParcelado ? parseInt($('parcelaAtual').value, 10) : 1;
    const pTotal = isParcelado ? parseInt($('parcelaTotal').value, 10) : 1;
    const pago = ehEntrada ? true : (meio === 'credito' ? true : $('isPago').checked);

    if (!Number.isFinite(valor) || valor <= 0 || !local || !dataSelecionada) {
        alert("preenche valor, descrição e data, por favor ( ˶ˆ ᗜ ˆ˵ )");
        return;
    }
    if (isParcelado && (!(pAtual >= 1) || !(pTotal >= pAtual) || pTotal > 120)) {
        alert("confere as parcelas: a atual não pode ser maior que o total (¬_¬)");
        return;
    }

    btnSubmit.disabled = true;
    btnSubmit.innerText = isParcelado ? "calculando parcelas ⋆˚" : "salvando ⋆˚";

    const hora = horaLocal();
    const totalIteracoes = isParcelado ? (pTotal - pAtual + 1) : 1;
    const grupoParcela = isParcelado ? `grp_${Date.now()}_${Math.random().toString(36).slice(2, 8)}` : null;

    try {
        // Todas as parcelas entram numa única escrita: ou salva tudo, ou nada
        const updates = {};
        let primeiroMes = null;

        for (let i = 0; i < totalIteracoes; i++) {
            const dataFinal = `${somarMeses(dataSelecionada, i)}T${hora}`;
            const mesDestino = mesDoLancamento(dataFinal, tipoLancamento, meio);
            if (i === 0) primeiroMes = mesDestino;

            const chave = globalUid
                ? push(ref(db, `financas/${globalUid}/faturas/${mesDestino}`)).key
                : gerarIdLocal();
            const registro = {
                valor,
                local,
                categoria: $('categoria').value,
                data: dataFinal,
                tipo: tipoLancamento,
                meio,
                pago,
                parcelado: isParcelado,
                parcelaAtual: pAtual + i,
                parcelaTotal: pTotal
            };
            if (grupoParcela) registro.grupoParcela = grupoParcela;
            updates[`${mesDestino}/${chave}`] = registro;
        }

        if (globalUid) {
            await update(ref(db, `financas/${globalUid}/faturas`), updates);
        } else {
            adicionarGastosLocal(updates);
        }

        const meioAnterior = $('meioPagamento').value;
        financeForm.reset();
        inputDataGasto.value = hojeLocal();
        $('meioPagamento').value = meioAnterior;
        definirTipoLancamento(tipoLancamento);

        // Se o lançamento caiu em outro mês/ciclo, mostra esse mês para a pessoa ver o que registrou
        if (primeiroMes && primeiroMes !== filtroMes.value) {
            filtroMes.value = primeiroMes;
            carregarDashboard(primeiroMes);
        } else if (!globalUid) {
            carregarDashboard(filtroMes.value || mesAtualReal());
        }

        if (totalIteracoes > 1) {
            alert(`${totalIteracoes} parcelas agendadas nas próximas faturas ⋆｡˚ (˶ᵔ ᵕ ᵔ˶)`);
        }
    } catch (erro) {
        alert("ops (｡•́︿•̀｡) não consegui salvar. confere a conexão e as regras do firebase?");
    } finally {
        btnSubmit.disabled = false;
        btnSubmit.innerText = tipoLancamento === 'entrada' ? "registrar entrada ⋆｡˚" : "registrar saída ⋆｡˚";
    }
});

// ---------- Apagar gasto ----------
function mesmaCompraParcelada(alvo, candidato) {
    if (!candidato || !candidato.parcelado) return false;
    if (alvo.grupoParcela && candidato.grupoParcela) {
        return alvo.grupoParcela === candidato.grupoParcela;
    }
    // Compatibilidade com parcelas antigas salvas sem grupoParcela
    const horaAlvo = typeof alvo.data === 'string' ? alvo.data.split('T')[1] : undefined;
    const horaCand = typeof candidato.data === 'string' ? candidato.data.split('T')[1] : undefined;
    return (
        candidato.local === alvo.local &&
        Number(candidato.valor) === Number(alvo.valor) &&
        candidato.categoria === alvo.categoria &&
        Number(candidato.parcelaTotal) === Number(alvo.parcelaTotal) &&
        horaAlvo === horaCand
    );
}

async function encontrarParcelasRelacionadas(gastoAlvo, mesAlvo, idAlvo) {
    const todasFaturas = globalUid
        ? ((await get(ref(db, `financas/${globalUid}/faturas`))).val() || {})
        : lerFaturasLocal();

    const encontrados = [];
    for (const [mes, itens] of Object.entries(todasFaturas)) {
        if (!itens || typeof itens !== 'object') continue;
        for (const [id, item] of Object.entries(itens)) {
            if ((mes === mesAlvo && id === idAlvo) || mesmaCompraParcelada(gastoAlvo, item)) {
                encontrados.push({ mes, id, item });
            }
        }
    }
    return encontrados.length ? encontrados : [{ mes: mesAlvo, id: idAlvo, item: gastoAlvo }];
}

corpoTabela.addEventListener('click', async (e) => {
    const btnDia = e.target.closest('[data-acao="toggle-dia"]');
    if (btnDia) {
        const grupo = btnDia.closest('.dia-grupo');
        if (grupo) {
            const fechado = grupo.classList.toggle('is-collapsed');
            btnDia.setAttribute('aria-expanded', String(!fechado));
        }
        return;
    }

    const btnEdit = e.target.closest('[data-acao="editar"]');
    if (btnEdit) {
        const mesAlvo = btnEdit.dataset.mes;
        const idAlvo = btnEdit.dataset.id;
        const item = gastosAtuais.find((g) => g.id === idAlvo);
        if (item) abrirModalEdit(item, mesAlvo);
        return;
    }

    const btnPago = e.target.closest('[data-acao="toggle-pago"]');
    if (btnPago) {
        const mesAlvo = btnPago.dataset.mes;
        const idAlvo = btnPago.dataset.id;
        const item = gastosAtuais.find((g) => g.id === idAlvo);
        if (!item) return;
        const novoPago = !item.pago;
        try {
            if (globalUid) {
                await update(ref(db, `financas/${globalUid}/faturas/${mesAlvo}/${idAlvo}`), { pago: novoPago });
            } else {
                atualizarGastoLocal(mesAlvo, idAlvo, { pago: novoPago });
                carregarDashboard(filtroMes.value || mesAtualReal());
            }
        } catch {
            alert("ops (｡•́︿•̀｡) não consegui atualizar o status");
        }
        return;
    }

    const btn = e.target.closest('.btn-delete');
    if (!btn) return;

    const mesAlvo = btn.dataset.mes;
    const idAlvo = btn.dataset.id;
    const gastoAlvo = gastosAtuais.find((g) => g.id === idAlvo);

    try {
        if (gastoAlvo?.parcelado) {
            const parcelas = await encontrarParcelasRelacionadas(gastoAlvo, mesAlvo, idAlvo);
            const msg = parcelas.length > 1
                ? `essa compra é parcelada! apagar todas as ${parcelas.length} parcelas de "${gastoAlvo.local}"? (っ◞‸◟ c)`
                : 'apagar esse gasto? (っ◞‸◟ c)';
            if (!confirm(msg)) return;

            if (globalUid) {
                const remocoes = {};
                for (const { mes, id } of parcelas) {
                    remocoes[`${mes}/${id}`] = null;
                }
                await update(ref(db, `financas/${globalUid}/faturas`), remocoes);
            } else {
                removerGastosLocal(parcelas);
                carregarDashboard(filtroMes.value || mesAtualReal());
            }
            return;
        }

        if (!confirm("apagar esse gasto? (っ◞‸◟ c)")) return;
        if (globalUid) {
            await remove(ref(db, `financas/${globalUid}/faturas/${mesAlvo}/${idAlvo}`));
        } else {
            removerGastoLocal(mesAlvo, idAlvo);
            carregarDashboard(filtroMes.value || mesAtualReal());
        }
    } catch (erro) {
        alert("ops (｡•́︿•̀｡) não consegui excluir");
    }
});

// ---------- Retrospectiva / Fechamento do mês ----------
function calcularMaiorOfensivaCartao(lista, mesIso) {
    const [ano, mes] = String(mesIso || mesAtualReal()).split('-').map(Number);
    if (!ano || !mes) return 0;

    const inicioMes = `${ano}-${pad2(mes)}-01`;
    const fimCalendario = `${ano}-${pad2(mes)}-${pad2(ultimoDiaDoMes(ano, mes))}`;
    const hoje = hojeLocal();
    const limiteFim = mesIso === hoje.slice(0, 7) ? hoje : (mesIso < hoje.slice(0, 7) ? fimCalendario : inicioMes);

    const datasCartao = [...new Set(
        lista
            .filter((g) => g.tipo === 'saida' && g.meio === 'credito' && typeof g.data === 'string')
            .map((g) => g.data.split('T')[0])
            .filter((d) => d >= inicioMes && d <= limiteFim)
    )].sort();

    if (!datasCartao.length) {
        return limiteFim >= inicioMes ? Math.max(0, diasEntre(inicioMes, limiteFim) + 1) : 0;
    }

    let maior = 0;
    // antes da primeira compra no mês
    maior = Math.max(maior, diasEntre(inicioMes, datasCartao[0]));
    // entre compras consecutivas
    for (let i = 1; i < datasCartao.length; i++) {
        maior = Math.max(maior, Math.max(0, diasEntre(datasCartao[i - 1], datasCartao[i]) - 1));
    }
    // depois da última compra até o fim do período observado
    maior = Math.max(maior, Math.max(0, diasEntre(datasCartao[datasCartao.length - 1], limiteFim)));
    return maior;
}

function criarCardRetro(label, valor, detalhe = '') {
    const card = document.createElement('div');
    card.className = 'retro-card';

    const spanLabel = document.createElement('span');
    spanLabel.className = 'retro-label';
    spanLabel.textContent = label;

    const spanVal = document.createElement('strong');
    spanVal.className = 'retro-valor';
    spanVal.textContent = valor;

    card.append(spanLabel, spanVal);
    if (detalhe) {
        const spanDet = document.createElement('span');
        spanDet.className = 'retro-detalhe';
        spanDet.textContent = detalhe;
        card.appendChild(spanDet);
    }
    return card;
}

function abrirModalRetro() {
    const mesIso = filtroMes.value || mesAtualReal();
    const mesLabel = formatarMesCurto(mesIso);

    let totalEntradas = 0;
    let totalSaidas = 0;
    let totalCredito = 0;
    let totalPix = 0;
    let totalBoleto = 0;
    const porCat = {};

    for (const g of gastosAtuais) {
        const val = Number(g.valor) || 0;
        if (g.tipo === 'entrada') {
            totalEntradas += val;
        } else {
            totalSaidas += val;
            if (g.meio === 'credito') totalCredito += val;
            else if (g.meio === 'pix') totalPix += val;
            else if (g.meio === 'boleto') totalBoleto += val;
            const cat = g.categoria || 'outros';
            porCat[cat] = (porCat[cat] || 0) + val;
        }
    }

    const saldo = totalEntradas - totalSaidas;
    const taxaEconomia = totalEntradas > 0 ? Math.round((saldo / totalEntradas) * 100) : null;

    let campeaNome = 'nenhuma ainda';
    let campeaValor = 0;
    let campeaPct = 0;
    for (const [cat, val] of Object.entries(porCat)) {
        if (val > campeaValor) {
            campeaValor = val;
            campeaNome = NOMES_CAT[cat] || cat;
        }
    }
    if (totalSaidas > 0 && campeaValor > 0) {
        campeaPct = Math.round((campeaValor / totalSaidas) * 100);
    }

    const maiorOfensiva = calcularMaiorOfensivaCartao(gastosAtuais, mesIso);

    $('retroModalTitle').textContent = `resumo de ${mesLabel} ⋆˚꩜｡`;

    let humor = 'ainda sem lançamentos neste mês — que tal planejar seus próximos passos? (˶ᵔ ᵕ ᵔ˶)';
    if (totalEntradas > 0 || totalSaidas > 0) {
        if (totalEntradas > 0 && saldo > 0 && taxaEconomia >= 20) {
            humor = `mês incrível! você guardou ${taxaEconomia}% do que entrou — seu ninho está orgulhoso (˶ᵔ ᵕ ᵔ˶)♡`;
        } else if (saldo > 0) {
            humor = `mês no azul! sobrou ${brl.format(saldo)} livre depois de todas as saídas ⋆｡˚`;
        } else if (saldo < 0) {
            humor = `mês apertadinho: as saídas passaram das entradas em ${brl.format(Math.abs(saldo))}. vamos respirar e ajustar no próximo!`;
        } else {
            humor = `mês equilibrado: você gastou exatamente o que entrou ✧`;
        }
    }
    $('retroHumor').textContent = humor;

    const grid = $('retroGrid');
    grid.replaceChildren(
        criarCardRetro(
            'saldo final',
            `${saldo < 0 ? '-' : ''}${brl.format(Math.abs(saldo))}`,
            taxaEconomia !== null ? `taxa de economia: ${taxaEconomia}%` : `entradas: ${brl.format(totalEntradas)}`
        ),
        criarCardRetro(
            'categoria campeã',
            campeaNome,
            campeaValor > 0 ? `${brl.format(campeaValor)} (${campeaPct}%)` : 'sem saídas'
        ),
        criarCardRetro(
            'maior ofensiva',
            `${maiorOfensiva} ${maiorOfensiva === 1 ? 'dia' : 'dias'}`,
            'sem passar o cartão'
        ),
        criarCardRetro(
            'total de saídas',
            brl.format(totalSaidas),
            `meta cartão: ${brl.format(userConfig.limite)}`
        )
    );

    const meios = $('retroMeios');
    meios.replaceChildren();
    const itensMeio = [
        `crédito: ${brl.format(totalCredito)}`,
        `pix/débito: ${brl.format(totalPix)}`,
        `boletos: ${brl.format(totalBoleto)}`
    ];
    for (const texto of itensMeio) {
        const span = document.createElement('span');
        span.textContent = texto;
        meios.appendChild(span);
    }

    textoRetroAtual = [
        `ninho — resumo de ${mesLabel} ⋆˚`,
        `entradas: ${brl.format(totalEntradas)}`,
        `saídas: ${brl.format(totalSaidas)}`,
        `saldo: ${saldo < 0 ? '-' : ''}${brl.format(Math.abs(saldo))}${taxaEconomia !== null ? ` (${taxaEconomia}% de economia)` : ''}`,
        `crédito: ${brl.format(totalCredito)} | pix/débito: ${brl.format(totalPix)} | boletos: ${brl.format(totalBoleto)}`,
        `categoria campeã: ${campeaNome}${campeaValor > 0 ? ` (${brl.format(campeaValor)}, ${campeaPct}%)` : ''}`,
        `maior sequência sem cartão: ${maiorOfensiva} ${maiorOfensiva === 1 ? 'dia' : 'dias'}`
    ].join('\n').toLowerCase();

    const btnCopiar = $('btnCopiarRetro');
    btnCopiar.innerHTML = '<i class="ph ph-copy" aria-hidden="true"></i> copiar resumo ♡';

    registrarModalNoHistorico('retro');
    retroModal.classList.add('active');
}

function fecharModalRetro(porPopstate = false) {
    retroModal.classList.remove('active');
    if (!porPopstate) limparModalDoHistorico('retro');
    else if (modalHistoricoAtivo === 'retro') modalHistoricoAtivo = null;
}

$('btnRetrospectiva').addEventListener('click', abrirModalRetro);
$('btnCloseRetroModal').addEventListener('click', () => fecharModalRetro());
$('btnCloseRetroModalX').addEventListener('click', () => fecharModalRetro());
retroModal.addEventListener('click', (e) => {
    if (e.target === retroModal) fecharModalRetro();
});

$('btnCopiarRetro').addEventListener('click', async () => {
    const btn = $('btnCopiarRetro');
    try {
        await navigator.clipboard.writeText(textoRetroAtual);
        btn.innerHTML = '<i class="ph ph-check" aria-hidden="true"></i> copiado ✓';
        setTimeout(() => {
            btn.innerHTML = '<i class="ph ph-copy" aria-hidden="true"></i> copiar resumo ♡';
        }, 2000);
    } catch {
        alert('não consegui copiar automaticamente (｡•́︿•̀｡)');
    }
});

// ---------- Modo privacidade ----------
const KEY_PRIVACIDADE = 'ninho_privacidade';

function aplicarPrivacidade(ativo) {
    document.documentElement.classList.toggle('privacy-mode', ativo);
    const btn = $('btnPrivacidade');
    const icone = $('iconePrivacidade');
    if (icone) icone.className = ativo ? 'ph ph-eye-slash' : 'ph ph-eye';
    if (btn) {
        btn.setAttribute('aria-pressed', String(ativo));
        btn.title = ativo ? 'mostrar valores' : 'ocultar valores';
        btn.setAttribute('aria-label', ativo ? 'mostrar valores' : 'ocultar valores');
    }
    try {
        localStorage.setItem(KEY_PRIVACIDADE, ativo ? '1' : '0');
    } catch {}
    atualizarGrafico();
    if (ultimoSnapshotDashboard) {
        renderizarDashboard(ultimoSnapshotDashboard.dados, ultimoSnapshotDashboard.mes);
    }
    renderizarCofrinhos();
    if (ultimoRadar) {
        renderizarRadarParcelas();
    }
}

let privacidadeInicial = false;
try {
    privacidadeInicial = localStorage.getItem(KEY_PRIVACIDADE) === '1';
} catch {}
aplicarPrivacidade(privacidadeInicial);

$('btnPrivacidade')?.addEventListener('click', () => {
    aplicarPrivacidade(!document.documentElement.classList.contains('privacy-mode'));
});

$('btnConfigOrcamentos')?.addEventListener('click', () => {
    abrirModalConfig(false);
    const details = $('detailsOrcamentos');
    if (details) {
        details.open = true;
        setTimeout(() => details.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 100);
    }
});

// ---------- Navegação e filtro do resumo diário ----------
$('btnDiaAnterior')?.addEventListener('click', () => {
    const idx = diasNavegaveisAtuais.indexOf(diaSelecionado);
    if (idx > 0) {
        diaSelecionado = diasNavegaveisAtuais[idx - 1];
        const mesRef = mesCarregadoAtual || filtroMes.value || mesAtualReal();
        renderizarResumoDia(mesRef);
        if (filtrarPorDia) renderizarTabela(mesRef);
    }
});

$('btnDiaProximo')?.addEventListener('click', () => {
    const idx = diasNavegaveisAtuais.indexOf(diaSelecionado);
    if (idx >= 0 && idx < diasNavegaveisAtuais.length - 1) {
        diaSelecionado = diasNavegaveisAtuais[idx + 1];
        const mesRef = mesCarregadoAtual || filtroMes.value || mesAtualReal();
        renderizarResumoDia(mesRef);
        if (filtrarPorDia) renderizarTabela(mesRef);
    }
});

$('btnDiaHoje')?.addEventListener('click', () => {
    const mesRef = mesCarregadoAtual || filtroMes.value || mesAtualReal();
    diaSelecionado = hojeLocal();
    renderizarResumoDia(mesRef);
    if (filtrarPorDia) renderizarTabela(mesRef);
});

$('btnFiltrarDia')?.addEventListener('click', () => {
    const mesRef = mesCarregadoAtual || filtroMes.value || mesAtualReal();
    filtrarPorDia = !filtrarPorDia;
    renderizarResumoDia(mesRef);
    renderizarTabela(mesRef);
    if (filtrarPorDia) {
        document.querySelector('.historico-container')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
});