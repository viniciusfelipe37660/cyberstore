// Rótulos em português pra exibir no <select>, mantendo os valores
// em inglês que já são usados no banco (status = 'paid', etc).
const STATUS_LABELS = {
    pending: 'Pendente',
    paid: 'Pago',
    cancelled: 'Cancelado',
    refunded: 'Estornado'
};

// ===== Helper: fetch com renovação automática de token =====
// ===== Helper: fetch com renovação automática de token =====
async function fetchWithAuth(url, options = {}) {
    // Garante que os cookies sejam enviados em todas as requisições normais
    options.credentials = 'include';
    options.headers = options.headers || {};

    let response = await fetch(url, options);

    if (response.status === 401) {
        console.warn('Sessão expirada. Tentando renovar com o Refresh Cookie...');
        
        // Garante que o cookie de refresh também seja enviado nesta chamada
        const refreshResponse = await fetch('/login/refresh', { 
            method: 'POST',
            credentials: 'include' 
        });

        if (refreshResponse.ok) {
            console.log('Sessão renovada com sucesso!');
            response = await fetch(url, options); // Refaz a requisição original
        } else {
            alert('Sua sessão expirou. Faça login novamente.');
            window.location.href = '/login';
            throw new Error('Sessão expirada');
        }
    }

    return response;
}


const tbody = document.getElementById('orders-tbody');
const emptyState = document.getElementById('empty-state');

async function loadOrders() {
    try {
        const response = await fetchWithAuth('/admin/orders?page=1&limit=50', { method: 'GET' });

        if (!response.ok) {
            console.error('Falha ao carregar pedidos');
            return;
        }

        const { data } = await response.json();
        renderOrders(data);
    } catch (error) {
        console.error('Erro ao carregar pedidos:', error);
    }
}

function renderOrders(orders) {
    tbody.innerHTML = '';

    if (!orders || orders.length === 0) {
        emptyState.style.display = 'block';
        return;
    }
    emptyState.style.display = 'none';

    for (const order of orders) {
        const tr = document.createElement('tr');

        const priceFormatted = parseFloat(order.price_paid).toLocaleString('pt-BR', {
            style: 'currency',
            currency: 'BRL'
        });
        const dateFormatted = new Date(order.createdAt).toLocaleString('pt-BR');
        const customerLabel = order.customer_name || order.customer_email;

        tr.innerHTML = `
            <td>${order.id}</td>
            <td>${escapeHtml(customerLabel)}</td>
            <td>${escapeHtml(order.product_title)}</td>
            <td>${order.quantity}</td>
            <td>${priceFormatted}</td>
            <td>
                <select class="status-select" data-id="${order.id}">
                    ${Object.entries(STATUS_LABELS).map(([value, label]) =>
                        `<option value="${value}" ${order.status === value ? 'selected' : ''}>${label}</option>`
                    ).join('')}
                </select>
                <span class="saving-hint" style="display:none;">Salvando...</span>
            </td>
            <td>${dateFormatted}</td>
        `;

        tbody.appendChild(tr);

        const select = tr.querySelector('.status-select');
        select.addEventListener('change', () => updateOrderStatus(order.id, select));
    }
}

function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str ?? '';
    return div.innerHTML;
}

async function updateOrderStatus(orderId, selectEl) {
    const newStatus = selectEl.value;
    const hint = selectEl.nextElementSibling;
    hint.style.display = 'inline';
    selectEl.disabled = true;

    try {
        const response = await fetchWithAuth(`/admin/order/${orderId}/status`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status: newStatus })
        });

        const data = await response.json();

        if (!response.ok) {
            alert(`Erro: ${data.error || 'Não foi possível atualizar o status.'}`);
            loadOrders(); // recarrega pra voltar o select ao valor real do banco
        }
    } catch (error) {
        console.error('Erro ao atualizar status:', error);
    } finally {
        hint.style.display = 'none';
        selectEl.disabled = false;
    }
}

document.addEventListener('DOMContentLoaded', loadOrders);