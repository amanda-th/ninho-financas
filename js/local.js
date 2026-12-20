// Armazenamento local (localStorage) para uso livre sem conta.
// Quando a pessoa cria conta ou entra com Google/e-mail, esses dados
// podem ser enviados para o Firebase Realtime Database.

const KEY_CONFIG = 'financas_local_config_v1';
const KEY_FATURAS = 'financas_local_faturas_v1';
const KEY_FIXAS = 'financas_local_fixas_v1';
const KEY_COFRINHOS = 'financas_local_cofrinhos_v1';

function lerJSON(chave, fallback) {
    try {
        const bruto = localStorage.getItem(chave);
        return bruto ? JSON.parse(bruto) : fallback;
    } catch {
        return fallback;
    }
}

function salvarJSON(chave, valor) {
    try {
        localStorage.setItem(chave, JSON.stringify(valor));
        return true;
    } catch {
        return false;
    }
}

export function gerarIdLocal() {
    return `loc_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function lerConfigLocal() {
    return lerJSON(KEY_CONFIG, null);
}

export function salvarConfigLocal(config) {
    return salvarJSON(KEY_CONFIG, config);
}

export function lerFaturasLocal() {
    const dados = lerJSON(KEY_FATURAS, {});
    return dados && typeof dados === 'object' ? dados : {};
}

export function lerFaturaMesLocal(mes) {
    const faturas = lerFaturasLocal();
    return faturas[mes] || null;
}

// Recebe um mapa no mesmo formato do Firebase update(): { "AAAA-MM/id": gasto }
export function adicionarGastosLocal(updates) {
    const faturas = lerFaturasLocal();
    for (const [caminho, gasto] of Object.entries(updates)) {
        const [mes, id] = caminho.split('/');
        if (!mes || !id) continue;
        if (!faturas[mes]) faturas[mes] = {};
        faturas[mes][id] = gasto;
    }
    return salvarJSON(KEY_FATURAS, faturas);
}

export function atualizarGastoLocal(mes, id, campos) {
    const faturas = lerFaturasLocal();
    if (faturas[mes] && faturas[mes][id]) {
        faturas[mes][id] = { ...faturas[mes][id], ...campos };
        salvarJSON(KEY_FATURAS, faturas);
    }
}

export function removerGastoLocal(mes, id) {
    removerGastosLocal([{ mes, id }]);
}

export function removerGastosLocal(itens) {
    const faturas = lerFaturasLocal();
    let mudou = false;
    for (const { mes, id } of itens) {
        if (faturas[mes] && faturas[mes][id]) {
            delete faturas[mes][id];
            if (!Object.keys(faturas[mes]).length) delete faturas[mes];
            mudou = true;
        }
    }
    if (mudou) salvarJSON(KEY_FATURAS, faturas);
}

export function removerMesLocal(mes) {
    const faturas = lerFaturasLocal();
    if (faturas[mes]) {
        delete faturas[mes];
        salvarJSON(KEY_FATURAS, faturas);
    }
}

// ---------- Contas fixas mensais ----------
export function lerContasFixasLocal() {
    const dados = lerJSON(KEY_FIXAS, {});
    return dados && typeof dados === 'object' ? dados : {};
}

export function salvarContaFixaLocal(id, conta) {
    const fixas = lerContasFixasLocal();
    fixas[id] = conta;
    return salvarJSON(KEY_FIXAS, fixas);
}

export function removerContaFixaLocal(id) {
    const fixas = lerContasFixasLocal();
    if (fixas[id]) {
        delete fixas[id];
        salvarJSON(KEY_FIXAS, fixas);
    }
}

// ---------- Cofrinho / Metas de economia ----------
export function lerCofrinhosLocal() {
    const dados = lerJSON(KEY_COFRINHOS, {});
    return dados && typeof dados === 'object' ? dados : {};
}

export function salvarCofrinhoLocal(id, meta) {
    const cofrinhos = lerCofrinhosLocal();
    cofrinhos[id] = meta;
    return salvarJSON(KEY_COFRINHOS, cofrinhos);
}

export function removerCofrinhoLocal(id) {
    const cofrinhos = lerCofrinhosLocal();
    if (cofrinhos[id]) {
        delete cofrinhos[id];
        salvarJSON(KEY_COFRINHOS, cofrinhos);
    }
}

export function contarGastosLocais() {
    const faturas = lerFaturasLocal();
    let total = 0;
    for (const mes of Object.values(faturas)) {
        if (mes && typeof mes === 'object') total += Object.keys(mes).length;
    }
    return total;
}

export function temDadosLocais() {
    return (
        Boolean(lerConfigLocal()) ||
        contarGastosLocais() > 0 ||
        Object.keys(lerContasFixasLocal()).length > 0 ||
        Object.keys(lerCofrinhosLocal()).length > 0
    );
}

export function limparDadosLocais() {
    try {
        localStorage.removeItem(KEY_CONFIG);
        localStorage.removeItem(KEY_FATURAS);
        localStorage.removeItem(KEY_FIXAS);
        localStorage.removeItem(KEY_COFRINHOS);
    } catch {
        // ignora erros de storage indisponível
    }
}
