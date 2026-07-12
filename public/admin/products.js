// Mapa id -> nome, preenchido dinamicamente a partir de /admin/categories.
let CATEGORY_NAMES = {};

async function loadCategoryMap() {
    try {
        const response = await fetchWithAuth('/admin/categories', { method: 'GET' });
        if (!response.ok) return;

        const { data } = await response.json();

        CATEGORY_NAMES = {};
        const select = document.getElementById('edit-category');
        select.innerHTML = '';

        for (const category of data) {
            CATEGORY_NAMES[category.id] = category.name;

            const option = document.createElement('option');
            option.value = category.id;
            option.textContent = category.name;
            select.appendChild(option);
        }
    } catch (error) {
        console.error('Erro ao carregar categorias:', error);
    }
}

// ===== Helper: fetch com renovação automática de token =====
// Mesma lógica usada no admin.js do dashboard.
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

const tbody = document.getElementById('products-tbody');
const emptyState = document.getElementById('empty-state');
const modal = document.getElementById('edit-modal');
const editForm = document.getElementById('edit-form');

// ===== Carregar lista de produtos =====
async function loadProducts() {
    try {
        const response = await fetchWithAuth('/admin/products?page=1&limit=50', { method: 'GET' });

        if (!response.ok) {
            console.error('Falha ao carregar produtos');
            return;
        }

        const { data } = await response.json();
        renderProducts(data);
    } catch (error) {
        console.error('Erro ao carregar produtos:', error);
    }
}

function renderProducts(products) {
    tbody.innerHTML = '';

    if (!products || products.length === 0) {
        emptyState.style.display = 'block';
        return;
    }
    emptyState.style.display = 'none';

    for (const product of products) {
        const tr = document.createElement('tr');

        const priceFormatted = parseFloat(product.price).toLocaleString('pt-BR', {
            style: 'currency',
            currency: 'BRL'
        });
        const categoryName = CATEGORY_NAMES[product.category_id] || '—';

        tr.innerHTML = `
            <td>${product.id}</td>
            <td>${escapeHtml(product.title)}</td>
            <td>${priceFormatted}</td>
            <td>${product.stock}</td>
            <td>${categoryName}</td>
            <td>
                <button class="action-btn btn-edit" data-id="${product.id}">Editar</button>
                <button class="action-btn btn-delete" data-id="${product.id}">Excluir</button>
            </td>
        `;

        tbody.appendChild(tr);

        tr.querySelector('.btn-edit').addEventListener('click', () => openEditModal(product));
        tr.querySelector('.btn-delete').addEventListener('click', () => deleteProduct(product.id));
    }
}

// Evita que título/descrição do produto quebrem o HTML da tabela
// caso contenham caracteres como < ou > por engano.
function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str ?? '';
    return div.innerHTML;
}

// ===== Editar produto =====
function openEditModal(product) {
    document.getElementById('edit-id').value = product.id;
    document.getElementById('edit-title').value = product.title;
    document.getElementById('edit-description').value = product.description ?? '';
    document.getElementById('edit-price').value = product.price;
    document.getElementById('edit-category').value = product.category_id ?? 1;
    document.getElementById('edit-stock').value = product.stock;

    modal.classList.add('open');
}

document.getElementById('cancel-edit').addEventListener('click', () => {
    modal.classList.remove('open');
});

editForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    const id = document.getElementById('edit-id').value;
    const body = {
        title: document.getElementById('edit-title').value,
        description: document.getElementById('edit-description').value,
        price: parseFloat(document.getElementById('edit-price').value),
        category_id: parseInt(document.getElementById('edit-category').value),
        stock: parseInt(document.getElementById('edit-stock').value)
    };

    try {
        const response = await fetchWithAuth(`/admin/product/${id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
        });

        const data = await response.json();

        if (response.ok) {
            modal.classList.remove('open');
            loadProducts();
        } else {
            alert(`Erro: ${data.error || 'Não foi possível salvar as alterações.'}`);
        }
    } catch (error) {
        console.error('Erro ao editar produto:', error);
    }
});

// ===== Excluir produto =====
async function deleteProduct(id) {
    const confirmed = confirm('Tem certeza que deseja excluir este produto? Essa ação não pode ser desfeita.');
    if (!confirmed) return;

    try {
        const response = await fetchWithAuth(`/admin/product/${id}`, { method: 'DELETE' });

        if (response.status === 204) {
            loadProducts();
        } else {
            const data = await response.json().catch(() => ({}));
            alert(`Erro: ${data.error || 'Não foi possível excluir o produto.'}`);
        }
    } catch (error) {
        console.error('Erro ao excluir produto:', error);
    }
}

document.addEventListener('DOMContentLoaded', async () => {
    await loadCategoryMap();
    loadProducts();
});