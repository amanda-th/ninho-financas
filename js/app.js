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
import { NOMES_CAT, desenharGrafico, destruirGrafico } from './grafico.js';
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

// ---------- Estado ----------
const PADRAO = {
    limite: 800.00,
    diaFechamento: 1,
    tema: '', // Ice cream
    atalhos: [
        { nome: 'Mercado', cat: 'mercado' },
        { nome: 'Transporte', cat: 'transporte' },
        { nome: 'Farmácia', cat: 'saude' }
    ]
};
let userConfig = { ...PADRAO };
let globalUid = null;
let usuarioAtual = null;
let modoAuth = 'signup'; // 'signup' | 'login'
let acabouDeLogar = false;
let usuarioEscolheuMes = false;
let tipoLancamento = 'saida'; // 'saida' | 'entrada'
let filtroAtivo = 'todos'; // 'todos' | 'entrada' | 'credito' | 'pix' | 'boleto' | 'pendentes'
let unsubFatura = null;
let unsubConfig = null;
let unsubFixas = null;
let gastosAtuais = [];
let contasFixasAtuais = [];

const CATEGORIAS_SAIDA = [
    { value: 'mercado', label: 'mercado' },
    { value: 'transporte', label: 'transporte' },
    { value: 'alimentacao', label: 'alimentação fora' },
    { value: 'saude', label: 'saúde/beleza' },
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

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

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

    $('spanMesReset').textContent = filtroMes.value || "este mês";
    configModal.classList.add('active');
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
    if (authModal.classList.contains('active')) {
        fecharModalAuth(true);
    } else if (configModal.classList.contains('active') && $('btnCloseModal').style.display !== 'none') {
        fecharModalConfig(true);
    }
});
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        if (authModal.classList.contains('active')) {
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

    const novaConfig = {
        limite,
        diaFechamento,
        tema: obterTemaSelecionado(),
        atalhos: [0, 1, 2].map((i) => ({
            nome: $(`shortcut${i}Name`).value.trim(),
            cat: $(`shortcut${i}Cat`).value
        }))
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
                    const valorAcumulado = Math.min(cotaDiariaOriginal * diasSemGastar, saldoDisponivel);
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
    aiBox.innerHTML = dica;
}

// ---------- Lista de lançamentos e filtros ----------
function criarLinhaGasto(gasto, mes) {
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

    const btn = document.createElement('button');
    btn.className = 'btn-delete';
    btn.type = 'button';
    btn.dataset.id = gasto.id;
    btn.dataset.mes = mes;
    btn.setAttribute('aria-label', `apagar lançamento: ${gasto.local ?? ''}`);
    const icone = document.createElement('i');
    icone.className = 'ph ph-trash';
    btn.appendChild(icone);

    valorWrap.append(valorEl, btn);
    topo.append(tituloWrap, valorWrap);

    // Linha inferior: data · categoria · forma de pagamento · status pago/pendente
    const sub = document.createElement('div');
    sub.className = 'lanc-sub';

    const dataEl = document.createElement('span');
    dataEl.className = 'lanc-data';
    dataEl.textContent = `${dd}/${mm}`;

    const sep = document.createElement('span');
    sep.className = 'lanc-sep';
    sep.textContent = '·';

    const catEl = document.createElement('span');
    catEl.className = 'lanc-cat';
    catEl.textContent = NOMES_CAT[gasto.categoria] || String(gasto.categoria ?? 'outros');

    sub.append(dataEl, sep, catEl);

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

function passaNoFiltro(gasto) {
    if (filtroAtivo === 'todos') return true;
    if (filtroAtivo === 'entrada') return gasto.tipo === 'entrada';
    if (filtroAtivo === 'pendentes') return gasto.tipo === 'saida' && !gasto.pago;
    return gasto.tipo === 'saida' && gasto.meio === filtroAtivo;
}

function renderizarTabela(mesDesejado) {
    corpoTabela.replaceChildren();
    const filtrados = gastosAtuais.filter(passaNoFiltro);

    if (filtrados.length) {
        for (const gasto of filtrados) {
            corpoTabela.appendChild(criarLinhaGasto(gasto, mesDesejado));
        }
    } else {
        const p = document.createElement('p');
        p.className = 'lancamento-vazio';
        p.textContent = filtroAtivo === 'todos'
            ? 'nenhum lançamento por aqui ₍ᐢ•ﻌ•ᐢ₎ ⋆˚'
            : 'nada nesse filtro neste mês ₍ᐢ•ﻌ•ᐢ₎';
        corpoTabela.appendChild(p);
    }
}

// ---------- Contas fixas mensais ----------
function renderizarContasFixas(mesDesejado) {
    const lista = $('listaFixas');
    lista.replaceChildren();

    if (!contasFixasAtuais.length) {
        const p = document.createElement('p');
        p.className = 'fixa-vazia';
        p.textContent = 'cadastre contas que se repetem todo mês (internet, celular, assinaturas...) pra marcar como pago em 1 clique ♡';
        lista.appendChild(p);
        return;
    }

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
        const meta = document.createElement('span');
        meta.className = 'fixa-meta';
        meta.textContent = `dia ${pad2(fixa.diaVencimento || 1)} · ${NOMES_MEIO[fixa.meio] || 'boleto'} · ${brl.format(Number(fixa.valor) || 0)}`;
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

        const btnApagar = document.createElement('button');
        btnApagar.type = 'button';
        btnApagar.className = 'btn-delete';
        btnApagar.dataset.acao = 'apagar-fixa';
        btnApagar.dataset.fixaId = fixa.id;
        btnApagar.setAttribute('aria-label', `remover conta fixa: ${fixa.nome}`);
        const icone = document.createElement('i');
        icone.className = 'ph ph-trash';
        btnApagar.appendChild(icone);

        acoes.append(btnPagar, btnApagar);
        item.append(info, acoes);
        lista.appendChild(item);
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

function renderizarDashboard(dados, mesDesejado) {
    const dadosCategorias = { mercado: 0, transporte: 0, alimentacao: 0, saude: 0, lazer: 0, contas: 0, outros: 0 };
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

    renderizarTabela(mesDesejado);
    renderizarContasFixas(mesDesejado);
    gerarAnaliseInteligente(dadosCategorias, totalSaidas, totalCredito, totalEntradas, mesDesejado, gastosAtuais);
}

function carregarDashboard(mesDesejado) {
    if (unsubFatura) { unsubFatura(); unsubFatura = null; }
    // Sem mês válido o caminho apontaria para TODAS as faturas
    if (!mesDesejado) return;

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
    const qtdGastos = contarGastosLocais();
    const qtdFixas = Object.keys(localFixas).length;

    try {
        const snap = await get(ref(db, `financas/${uid}`));
        if (!snap.exists()) {
            // Conta nova na nuvem: leva direto tudo o que a pessoa já configurou e registrou
            const payload = {
                config: localConfig ? { ...PADRAO, ...localConfig } : { ...PADRAO }
            };
            if (qtdGastos > 0) payload.faturas = localFaturas;
            if (qtdFixas > 0) payload.contasFixas = localFixas;
            await set(ref(db, `financas/${uid}`), payload);
            limparDadosLocais();
            return;
        }

        // Conta já existente na nuvem: só pergunta se houver gastos ou contas fixas locais para mesclar
        if ((qtdGastos > 0 || qtdFixas > 0) && acabouDeLogar) {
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
    carregarDashboard(e.target.value);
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
$('btnToggleFixaForm').addEventListener('click', () => {
    const form = $('fixaForm');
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
    try {
        if (globalUid) {
            const chave = push(ref(db, `financas/${globalUid}/contasFixas`)).key;
            await set(ref(db, `financas/${globalUid}/contasFixas/${chave}`), conta);
        } else {
            salvarContaFixaLocal(gerarIdLocal(), conta);
            carregarContasFixas();
        }
        $('fixaForm').reset();
        $('fixaForm').hidden = true;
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
                encontrados.push({ mes, id });
            }
        }
    }
    return encontrados.length ? encontrados : [{ mes: mesAlvo, id: idAlvo }];
}

corpoTabela.addEventListener('click', async (e) => {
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