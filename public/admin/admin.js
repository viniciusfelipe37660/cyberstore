// ===== Helper: fetch com renovação automática de token =====
// Se a requisição tomar 401 (token expirado), tenta renovar via /login/refresh
// e repete a requisição original UMA vez. Se o refresh também falhar,
// manda o usuário de volta pro login.
async function fetchWithAuth(url, options = {}) {
    let response = await fetch(url, options);

    if (response.status === 401) {
        const refreshResponse = await fetch('/login/refresh', { method: 'POST' });

        if (refreshResponse.ok) {
            // token renovado -> repete a requisição original
            response = await fetch(url, options);
        } else {
            // refresh token também expirou/inválido -> precisa logar de novo
            alert('Sua sessão expirou. Faça login novamente.');
            window.location.href = '/login';
            throw new Error('Sessão expirada');
        }
    }

    return response;
}

// ===== Popular o select de categorias dinamicamente =====
async function loadCategoryOptions() {
    const select = document.getElementById('category');
    try {
        const response = await fetchWithAuth('/admin/categories', { method: 'GET' });
        if (!response.ok) return;

        const { data } = await response.json();

        // mantém a primeira opção ("Selecione uma categoria") e adiciona o resto
        select.innerHTML = '<option value="" disabled selected>Selecione uma categoria</option>';
        for (const category of data) {
            const option = document.createElement('option');
            option.value = category.id;
            option.textContent = category.name;
            select.appendChild(option);
        }
    } catch (error) {
        console.error('Erro ao carregar categorias:', error);
    }
}

// ===== Cadastro de produto =====
document.getElementById('product-form').addEventListener('submit', async (e) => {
    e.preventDefault();

    const title = document.getElementById('title').value;
    const description = document.getElementById('description').value;
    const price = parseFloat(document.getElementById('price').value);
    const category_id = parseInt(document.getElementById('category').value);
    const stock = parseInt(document.getElementById('stock').value);

    try {
        const response = await fetchWithAuth('/admin/product', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ title, description, price, category_id, stock })
        });

        const data = await response.json();

        if (response.ok) {
            alert('Produto adicionado com sucesso!');
            document.getElementById('product-form').reset();
            loadDashboardStats(); // atualiza os cards (ex: contagem de produtos)
        } else {
            alert(`Erro: ${data.error || 'Não foi possível cadastrar.'}`);
        }
    } catch (error) {
        console.error('Erro na requisição:', error);
    }
});

// ===== Estatísticas do dashboard =====
async function loadDashboardStats() {
    try {
        const response = await fetchWithAuth('/admin/stats', { method: 'GET' });

        if (response.ok) {
            const data = await response.json();

            document.getElementById('total-revenue').innerText =
                `R$ ${parseFloat(data.revenue).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`;
            document.getElementById('total-sales').innerText = data.sales;
            document.getElementById('total-products').innerText = data.products;
        } else {
            console.error('Falha ao carregar métricas administrativas');
        }
    } catch (error) {
        console.error('Erro de conexão ao carregar dashboard:', error);
    }
}

document.addEventListener('DOMContentLoaded', () => {
    loadDashboardStats();
    loadCategoryOptions();
});