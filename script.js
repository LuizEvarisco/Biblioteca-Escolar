const API = 'api.php';
let todosLivros = [];

// ===== LIMPEZA DE EMOJIS =====
// Remove emojis de qualquer texto e normaliza espaços
function limpar(texto) {
    return (texto || '')
        .replace(/[\u{1F000}-\u{1FFFF}]/gu, '')
        .replace(/[\u{2600}-\u{27BF}]/gu, '')
        .replace(/[\u{2300}-\u{23FF}]/gu, '')
        .replace(/[\u{2B00}-\u{2BFF}]/gu, '')
        .replace(/[✅✏️🗑️💾]/g, '')
        .replace(/\s+/g, ' ')
        .trim();
}

// Aplica limpeza em todos os nós de texto do documento
function limparEmojisDOM(raiz) {
    const walker = document.createTreeWalker(
        raiz || document.body,
        NodeFilter.SHOW_TEXT,
        { acceptNode: n => {
            const pai = n.parentElement;
            if (!pai) return NodeFilter.FILTER_REJECT;
            if (['SCRIPT','STYLE','INPUT','TEXTAREA'].includes(pai.tagName)) return NodeFilter.FILTER_REJECT;
            if (pai.closest('.modal-overlay') && pai.tagName === 'INPUT') return NodeFilter.FILTER_REJECT;
            return NodeFilter.FILTER_ACCEPT;
        }}
    );
    const nos = [];
    while (walker.nextNode()) nos.push(walker.currentNode);
    nos.forEach(n => {
        const novo = limpar(n.textContent);
        if (novo !== n.textContent) n.textContent = novo;
    });
}

// ===== INICIALIZAR LAYOUT DA NAVBAR =====
function inicializarNavbar() {
    const brand = document.querySelector('.nav-brand');
    if (!brand) return;

    // Esconde o span de emoji
    const iconeSpan = brand.querySelector('.brand-icon');
    if (iconeSpan) iconeSpan.style.display = 'none';

    // Injeta marca verde
    if (!brand.querySelector('.brand-logo-mark')) {
        const mark = document.createElement('div');
        mark.className = 'brand-logo-mark';
        brand.insertBefore(mark, brand.firstChild);
    }
}

// ===== TOAST =====
function toast(msg, tipo = 'ok') {
    const el = document.getElementById('toast');
    el.textContent = limpar(msg);
    el.className = `toast toast-${tipo} show`;
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.remove('show'), 3200);
}

// ===== NAVEGAÇÃO =====
function mostrarTela(id) {
    document.querySelectorAll('.tela').forEach(t => t.classList.remove('ativa'));
    document.querySelectorAll('.nav-links button').forEach(b => b.classList.remove('ativo'));
    document.getElementById(id).classList.add('ativa');
    const btn = document.querySelector(`.nav-links button[data-tela="${id}"]`);
    if (btn) btn.classList.add('ativo');
    if (id === 'tela-dashboard')  carregarDashboard();
    if (id === 'tela-livros')     carregarLivros();
    if (id === 'tela-categorias') carregarCategorias();
}

// ===== MENSAGEM INLINE =====
function mostrarMensagem(elementId, texto, tipo) {
    const el = document.getElementById(elementId);
    if (!el) return;
    el.textContent = texto;
    el.className = `mensagem visivel ${tipo}`;
    clearTimeout(el._t);
    el._t = setTimeout(() => { el.className = 'mensagem'; el.textContent = ''; }, 4500);
}

function marcarErro(inputId, marcar) {
    const el = document.getElementById(inputId);
    if (!el) return;
    marcar ? el.classList.add('erro') : el.classList.remove('erro');
}

// ===== VALIDAÇÕES =====
function validarCategoria(nome) {
    marcarErro('cat-nome', false);
    if (!nome.trim()) { marcarErro('cat-nome', true); return 'O nome da categoria é obrigatório.'; }
    if (nome.trim().length < 2) { marcarErro('cat-nome', true); return 'O nome deve ter pelo menos 2 caracteres.'; }
    return null;
}

function validarLivro(titulo, autor, anoStr, catId, prefixo = '') {
    ['titulo','autor','ano','categoria'].forEach(f => marcarErro(`${prefixo}livro-${f}`, false));
    if (!titulo.trim()) { marcarErro(`${prefixo}livro-titulo`, true); return 'O título do livro é obrigatório.'; }
    if (!autor.trim())  { marcarErro(`${prefixo}livro-autor`, true);  return 'O nome do autor é obrigatório.'; }
    if (anoStr) {
        const ano = parseInt(anoStr), anoAtual = new Date().getFullYear();
        if (isNaN(ano) || ano < 1000 || ano > anoAtual + 1) {
            marcarErro(`${prefixo}livro-ano`, true);
            return `Ano inválido (entre 1000 e ${anoAtual}).`;
        }
    }
    if (!catId) { marcarErro(`${prefixo}livro-categoria`, true); return 'Selecione uma categoria.'; }
    return null;
}

// ===== DASHBOARD =====
async function carregarDashboard() {
    try {
        const [stats, cats] = await Promise.all([
            fetch(`${API}?action=estatisticas`).then(r => r.json()),
            fetch(`${API}?action=listar_categorias_com_contagem`).then(r => r.json())
        ]);
        renderizarStats(stats);
        renderizarResumoCategorias(cats);
    } catch (e) { console.error(e); }
}

function renderizarStats(s) {
    document.getElementById('stat-livros').textContent = s.total_livros;
    document.getElementById('stat-categorias').textContent = s.total_categorias;
    document.getElementById('stat-maior-cat').textContent = s.categoria_maior
        ? `${s.categoria_maior} (${s.maior_qtd})`
        : '—';
    document.getElementById('stat-ano-medio').textContent = s.ano_medio || '—';
}

function renderizarResumoCategorias(cats) {
    const tbody = document.getElementById('tabela-resumo-body');
    if (!cats.length) {
        tbody.innerHTML = `<tr><td colspan="3"><div class="estado-vazio"><div class="icon"></div><p>Nenhuma categoria cadastrada ainda.</p></div></td></tr>`;
        return;
    }
    const max = Math.max(...cats.map(c => parseInt(c.total_livros) || 0), 1);
    tbody.innerHTML = cats.map(c => {
        const qtd = parseInt(c.total_livros) || 0;
        const pct = Math.round((qtd / max) * 100);
        return `
        <tr>
            <td><strong style="color:var(--text-100)">${escapeHtml(c.nome_categoria)}</strong></td>
            <td style="color:var(--text-400);font-size:0.83rem">${escapeHtml(c.descricao || '—')}</td>
            <td style="text-align:center">
                <span class="qtd-badge">${qtd}</span>
                <span class="resumo-barra-bg">
                    <span class="resumo-barra-fill" style="width:${pct}%"></span>
                </span>
            </td>
        </tr>`;
    }).join('');
}

// ===== CATEGORIAS =====
async function carregarCategorias() {
    try {
        const cats = await fetch(`${API}?action=listar_categorias_com_contagem`).then(r => r.json());
        renderizarTabelaCategorias(cats);
        popularSelectCategorias(cats);
    } catch (e) { console.error(e); }
}

function renderizarTabelaCategorias(cats) {
    const tbody = document.getElementById('tabela-categorias-body');
    document.getElementById('total-categorias').textContent = `${cats.length} registro(s)`;

    if (!cats.length) {
        tbody.innerHTML = `<tr><td colspan="5"><div class="estado-vazio"><div class="icon"></div><p>Nenhuma categoria cadastrada.</p></div></td></tr>`;
        return;
    }
    tbody.innerHTML = cats.map(c => `
        <tr>
            <td style="color:var(--text-400);font-size:0.8rem">${c.id}</td>
            <td><strong style="color:var(--text-100)">${escapeHtml(c.nome_categoria)}</strong></td>
            <td style="color:var(--text-400)">${escapeHtml(c.descricao || '—')}</td>
            <td style="text-align:center"><span class="qtd-badge">${c.total_livros}</span></td>
            <td>
                <div class="btn-group">
                    <button class="btn btn-warning btn-sm" onclick="abrirModalEditarCategoria(${c.id},'${escapeAttr(c.nome_categoria)}','${escapeAttr(c.descricao||'')}')">Editar</button>
                    <button class="btn btn-danger btn-sm" onclick="excluirCategoria(${c.id},'${escapeAttr(c.nome_categoria)}')">Excluir</button>
                </div>
            </td>
        </tr>`).join('');
}

function popularSelectCategorias(cats) {
    document.querySelectorAll('.select-categoria, #filtro-categoria').forEach(sel => {
        const isFilter = sel.id === 'filtro-categoria';
        const valorAtual = sel.value;
        sel.innerHTML = (isFilter
            ? '<option value="">Todas as categorias</option>'
            : '<option value="">Selecione a categoria</option>') +
            cats.map(c => `<option value="${c.id}" ${valorAtual == c.id ? 'selected' : ''}>${escapeHtml(c.nome_categoria)}</option>`).join('');
    });
}

async function cadastrarCategoria(e) {
    e.preventDefault();
    const nome = document.getElementById('cat-nome').value;
    const desc = document.getElementById('cat-desc').value;
    const err = validarCategoria(nome);
    if (err) { mostrarMensagem('msg-categoria', err, 'erro'); return; }

    const btn = document.getElementById('btn-cadastrar-cat');
    btn.disabled = true;
    btn.innerHTML = '<span class="loading"></span> Salvando...';

    try {
        const dados = await fetch(`${API}?action=cadastrar_categoria`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ nome_categoria: nome, descricao: desc })
        }).then(r => r.json());

        if (dados.sucesso) {
            document.getElementById('form-categoria').reset();
            toast('Categoria cadastrada com sucesso.', 'ok');
            carregarCategorias();
        } else {
            mostrarMensagem('msg-categoria', dados.erro || 'Erro ao cadastrar.', 'erro');
        }
    } catch (e) { mostrarMensagem('msg-categoria', 'Erro de conexão.', 'erro'); }

    btn.disabled = false;
    btn.textContent = 'Cadastrar Categoria';
}

function abrirModalEditarCategoria(id, nome, desc) {
    document.getElementById('edit-cat-id').value  = id;
    document.getElementById('edit-cat-nome').value = nome;
    document.getElementById('edit-cat-desc').value = desc;
    document.getElementById('msg-edit-cat').className = 'mensagem';
    document.getElementById('modal-edit-categoria').classList.add('visivel');
    document.getElementById('edit-cat-nome').focus();
}

function fecharModalCategoria() {
    document.getElementById('modal-edit-categoria').classList.remove('visivel');
}

async function salvarEdicaoCategoria() {
    const id   = document.getElementById('edit-cat-id').value;
    const nome = document.getElementById('edit-cat-nome').value;
    const desc = document.getElementById('edit-cat-desc').value;
    if (!nome.trim()) { mostrarMensagem('msg-edit-cat', 'O nome é obrigatório.', 'erro'); return; }

    try {
        const dados = await fetch(`${API}?action=atualizar_categoria`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id, nome_categoria: nome, descricao: desc })
        }).then(r => r.json());

        if (dados.sucesso) {
            fecharModalCategoria();
            toast('Categoria atualizada com sucesso.', 'ok');
            carregarCategorias();
        } else { mostrarMensagem('msg-edit-cat', dados.erro || 'Erro.', 'erro'); }
    } catch (e) { mostrarMensagem('msg-edit-cat', 'Erro de conexão.', 'erro'); }
}

async function excluirCategoria(id, nome) {
    if (!confirm(`Excluir a categoria "${nome}"?\n\nNão é possível excluir se houver livros vinculados.`)) return;

    try {
        const dados = await fetch(`${API}?action=excluir_categoria`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id })
        }).then(r => r.json());

        if (dados.sucesso) { toast('Categoria excluída.', 'ok'); carregarCategorias(); }
        else { mostrarMensagem('msg-categoria', dados.erro || 'Erro.', 'erro'); }
    } catch (e) { mostrarMensagem('msg-categoria', 'Erro de conexão.', 'erro'); }
}

// ===== LIVROS =====
async function carregarLivros() {
    try {
        const [livros, cats] = await Promise.all([
            fetch(`${API}?action=listar_livros`).then(r => r.json()),
            fetch(`${API}?action=listar_categorias`).then(r => r.json())
        ]);
        todosLivros = livros;
        popularSelectCategorias(cats);
        filtrarLivros();
    } catch (e) { console.error(e); }
}

function filtrarLivros() {
    const busca     = document.getElementById('busca-livro').value.toLowerCase().trim();
    const catFiltro = document.getElementById('filtro-categoria').value;
    const btnLimpar = document.getElementById('btn-limpar-busca');

    btnLimpar.classList.toggle('visivel', busca.length > 0);

    let filtrados = todosLivros;
    if (busca)     filtrados = filtrados.filter(l => l.titulo.toLowerCase().includes(busca) || l.autor.toLowerCase().includes(busca));
    if (catFiltro) filtrados = filtrados.filter(l => l.categoria_id == catFiltro);

    renderizarTabelaLivros(filtrados, busca);
}

function limparBusca() {
    document.getElementById('busca-livro').value = '';
    document.getElementById('btn-limpar-busca').classList.remove('visivel');
    filtrarLivros();
    document.getElementById('busca-livro').focus();
}

function destacar(texto, busca) {
    if (!busca) return escapeHtml(texto);
    const re = new RegExp(`(${busca.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')})`, 'gi');
    return escapeHtml(texto).replace(re, '<mark class="mark">$1</mark>');
}

function renderizarTabelaLivros(livros, busca = '') {
    const tbody = document.getElementById('tabela-livros-body');
    document.getElementById('total-livros').textContent = `${livros.length} registro(s)`;

    if (!livros.length) {
        const msg = todosLivros.length === 0
            ? 'Nenhum livro cadastrado. Comece adicionando um livro acima.'
            : 'Nenhum resultado para essa busca.';
        tbody.innerHTML = `<tr><td colspan="6"><div class="estado-vazio"><div class="icon"></div><p>${msg}</p></div></td></tr>`;
        return;
    }
    tbody.innerHTML = livros.map(l => `
        <tr>
            <td style="color:var(--text-400);font-size:0.78rem">${l.id}</td>
            <td><strong style="color:var(--text-100)">${destacar(l.titulo, busca)}</strong></td>
            <td>${destacar(l.autor, busca)}</td>
            <td>${l.ano_publicacao || '<span style="color:var(--text-500)">—</span>'}</td>
            <td><span class="badge-categoria">${escapeHtml(l.nome_categoria)}</span></td>
            <td>
                <div class="btn-group">
                    <button class="btn btn-warning btn-sm" onclick="abrirModalEditarLivro(${l.id},'${escapeAttr(l.titulo)}','${escapeAttr(l.autor)}','${l.ano_publicacao||''}',${l.categoria_id})">Editar</button>
                    <button class="btn btn-danger btn-sm" onclick="excluirLivro(${l.id},'${escapeAttr(l.titulo)}')">Excluir</button>
                </div>
            </td>
        </tr>`).join('');
}

async function cadastrarLivro(e) {
    e.preventDefault();
    const titulo = document.getElementById('livro-titulo').value;
    const autor  = document.getElementById('livro-autor').value;
    const ano    = document.getElementById('livro-ano').value;
    const catId  = document.getElementById('livro-categoria').value;
    const err = validarLivro(titulo, autor, ano, catId);
    if (err) { mostrarMensagem('msg-livro', err, 'erro'); return; }

    const btn = document.getElementById('btn-cadastrar-livro');
    btn.disabled = true;
    btn.innerHTML = '<span class="loading"></span> Salvando...';

    try {
        const dados = await fetch(`${API}?action=cadastrar_livro`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ titulo, autor, ano_publicacao: ano ? parseInt(ano) : null, categoria_id: parseInt(catId) })
        }).then(r => r.json());

        if (dados.sucesso) {
            document.getElementById('form-livro').reset();
            toast('Livro cadastrado com sucesso.', 'ok');
            carregarLivros();
        } else { mostrarMensagem('msg-livro', dados.erro || 'Erro.', 'erro'); }
    } catch (e) { mostrarMensagem('msg-livro', 'Erro de conexão.', 'erro'); }

    btn.disabled = false;
    btn.textContent = 'Cadastrar Livro';
}

function abrirModalEditarLivro(id, titulo, autor, ano, catId) {
    document.getElementById('edit-livro-id').value     = id;
    document.getElementById('edit-livro-titulo').value  = titulo;
    document.getElementById('edit-livro-autor').value   = autor;
    document.getElementById('edit-livro-ano').value     = ano;
    document.getElementById('msg-edit-livro').className = 'mensagem';

    fetch(`${API}?action=listar_categorias`).then(r => r.json()).then(cats => {
        const sel = document.getElementById('edit-livro-categoria');
        sel.innerHTML = '<option value="">Selecione</option>' +
            cats.map(c => `<option value="${c.id}" ${c.id == catId ? 'selected' : ''}>${escapeHtml(c.nome_categoria)}</option>`).join('');
        document.getElementById('modal-edit-livro').classList.add('visivel');
        document.getElementById('edit-livro-titulo').focus();
    });
}

function fecharModalLivro() {
    document.getElementById('modal-edit-livro').classList.remove('visivel');
}

async function salvarEdicaoLivro() {
    const id     = document.getElementById('edit-livro-id').value;
    const titulo = document.getElementById('edit-livro-titulo').value;
    const autor  = document.getElementById('edit-livro-autor').value;
    const ano    = document.getElementById('edit-livro-ano').value;
    const catId  = document.getElementById('edit-livro-categoria').value;

    const err = validarLivro(titulo, autor, ano, catId, 'edit-');
    if (err) { mostrarMensagem('msg-edit-livro', err, 'erro'); return; }

    try {
        const dados = await fetch(`${API}?action=atualizar_livro`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id, titulo, autor, ano_publicacao: ano ? parseInt(ano) : null, categoria_id: parseInt(catId) })
        }).then(r => r.json());

        if (dados.sucesso) {
            fecharModalLivro();
            toast('Livro atualizado com sucesso.', 'ok');
            carregarLivros();
        } else { mostrarMensagem('msg-edit-livro', dados.erro || 'Erro.', 'erro'); }
    } catch (e) { mostrarMensagem('msg-edit-livro', 'Erro de conexão.', 'erro'); }
}

async function excluirLivro(id, titulo) {
    if (!confirm(`Excluir o livro "${titulo}"?`)) return;

    try {
        const dados = await fetch(`${API}?action=excluir_livro`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id })
        }).then(r => r.json());

        if (dados.sucesso) { toast('Livro excluído.', 'ok'); carregarLivros(); }
        else { mostrarMensagem('msg-livro', dados.erro || 'Erro.', 'erro'); }
    } catch (e) { mostrarMensagem('msg-livro', 'Erro de conexão.', 'erro'); }
}

// ===== UTILITÁRIOS =====
function escapeHtml(t) {
    const d = document.createElement('div');
    d.appendChild(document.createTextNode(t || ''));
    return d.innerHTML;
}
function escapeAttr(t) {
    return (t || '').replace(/\\/g,'\\\\').replace(/'/g,"\\'").replace(/"/g,'&quot;');
}

// ===== EVENTOS GLOBAIS =====
document.addEventListener('click', e => {
    if (e.target.classList.contains('modal-overlay')) {
        fecharModalCategoria();
        fecharModalLivro();
    }
});

document.addEventListener('keydown', e => {
    if (e.key === 'Escape') { fecharModalCategoria(); fecharModalLivro(); }
});

// ===== INICIALIZAÇÃO =====
document.addEventListener('DOMContentLoaded', () => {
    inicializarNavbar();
    limparEmojisDOM(document.body);
    mostrarTela('tela-dashboard');
});
