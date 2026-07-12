// ===== Helper: fetch com renovação automática de token =====
async function fetchWithAuth(url, options = {}) {
    let response = await fetch(url, options);

    if (response.status === 401) {
        const refreshResponse = await fetch('/login/refresh', { method: 'POST' });

        if (refreshResponse.ok) {
            response = await fetch(url, options);
        } else {
            alert('Sua sessão expirou. Faça login novamente.');
            window.location.href = '/login';
            throw new Error('Sessão expirada');
        }
    }

    return response;
}

const tbody = document.getElementById('categories-tbody');
const emptyState = document.getElementById('empty-state');
const form = document.getElementById('category-form');

// ===== Carregar categorias =====
async function loadCategories() {
    try {
        const response = await fetchWithAuth('/admin/categories', { method: 'GET' });

        if (!response.ok) {
            console.error('Falha ao carregar categorias');
            return;
        }

        const { data } = await response.json();
        renderCategories(data);
    } catch (error) {
        console.error('Erro ao carregar categorias:', error);
    }
}

function renderCategories(categories) {
    tbody.innerHTML = '';

    if (!categories || categories.length === 0) {
        emptyState.style.display = 'block';
        return;
    }
    emptyState.style.display = 'none';

    for (const category of categories) {
        const tr = document.createElement('tr');
        tr.dataset.id = category.id;
        tr.innerHTML = viewRowHtml(category);
        tbody.appendChild(tr);
        attachViewHandlers(tr, category);
    }
}

function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str ?? '';
    return div.innerHTML;
}

// ===== Modo visualização (padrão) =====
function viewRowHtml(category) {
    return `
        <td>${category.id}</td>
        <td class="name-cell">${escapeHtml(category.name)}</td>
        <td>
            <button class="action-btn btn-edit">Editar</button>
            <button class="action-btn btn-delete">Excluir</button>
        </td>
    `;
}

function attachViewHandlers(tr, category) {
    tr.querySelector('.btn-edit').addEventListener('click', () => enterEditMode(tr, category));
    tr.querySelector('.btn-delete').addEventListener('click', () => deleteCategory(category.id));
}

// ===== Modo edição inline =====
function enterEditMode(tr, category) {
    tr.innerHTML = `
        <td>${category.id}</td>
        <td>
            <input type="text" class="inline-edit-input" value="${escapeHtml(category.name)}" minlength="2" required>
        </td>
        <td>
            <button class="action-btn btn-save-inline">Salvar</button>
            <button class="action-btn btn-cancel-inline">Cancelar</button>
        </td>
    `;

    const input = tr.querySelector('.inline-edit-input');
    input.focus();

    tr.querySelector('.btn-cancel-inline').addEventListener('click', () => {
        tr.innerHTML = viewRowHtml(category);
        attachViewHandlers(tr, category);
    });

    tr.querySelector('.btn-save-inline').addEventListener('click', () => saveEdit(tr, category, input.value));
}

async function saveEdit(tr, category, newName) {
    if (!newName || newName.trim().length < 2) {
        alert('O nome precisa ter pelo menos 2 caracteres.');
        return;
    }

    try {
        const response = await fetchWithAuth(`/admin/category/${category.id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: newName.trim() })
        });

        const data = await response.json();

        if (response.ok) {
            loadCategories();
        } else {
            alert(`Erro: ${data.error || 'Não foi possível salvar.'}`);
        }
    } catch (error) {
        console.error('Erro ao editar categoria:', error);
    }
}

// ===== Excluir categoria =====
async function deleteCategory(id) {
    const confirmed = confirm('Excluir esta categoria? Produtos vinculados a ela podem impedir a exclusão.');
    if (!confirmed) return;

    try {
        const response = await fetchWithAuth(`/admin/category/${id}`, { method: 'DELETE' });

        if (response.status === 204) {
            loadCategories();
        } else {
            const data = await response.json().catch(() => ({}));
            alert(`Erro: ${data.error || 'Não foi possível excluir a categoria.'}`);
        }
    } catch (error) {
        console.error('Erro ao excluir categoria:', error);
    }
}

// ===== Criar nova categoria =====
form.addEventListener('submit', async (e) => {
    e.preventDefault();

    const nameInput = document.getElementById('name');
    const name = nameInput.value.trim();

    try {
        const response = await fetchWithAuth('/admin/category', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name })
        });

        const data = await response.json();

        if (response.ok) {
            nameInput.value = '';
            loadCategories();
        } else {
            alert(`Erro: ${data.error || 'Não foi possível criar a categoria.'}`);
        }
    } catch (error) {
        console.error('Erro ao criar categoria:', error);
    }
});

document.addEventListener('DOMContentLoaded', loadCategories);