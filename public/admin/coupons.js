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

const tbody = document.getElementById('coupons-tbody');
const emptyState = document.getElementById('empty-state');
const form = document.getElementById('coupon-form');

async function loadCoupons() {
    try {
        const response = await fetchWithAuth('/admin/coupons', { method: 'GET' });

        if (!response.ok) {
            console.error('Falha ao carregar cupons');
            return;
        }

        const { data } = await response.json();
        renderCoupons(data);
    } catch (error) {
        console.error('Erro ao carregar cupons:', error);
    }
}

function renderCoupons(coupons) {
    tbody.innerHTML = '';

    if (!coupons || coupons.length === 0) {
        emptyState.style.display = 'block';
        return;
    }
    emptyState.style.display = 'none';

    for (const coupon of coupons) {
        const tr = document.createElement('tr');

        const expiresFormatted = coupon.expires_at
            ? new Date(coupon.expires_at).toLocaleDateString('pt-BR')
            : 'Sem validade';
        const usageFormatted = coupon.usage_limit
            ? `${coupon.times_used} / ${coupon.usage_limit}`
            : `${coupon.times_used} / ∞`;
        const activeHtml = coupon.active
            ? '<span class="active-yes">Sim</span>'
            : '<span class="active-no">Não</span>';

        tr.innerHTML = `
            <td>${coupon.id}</td>
            <td>${escapeHtml(coupon.code)}</td>
            <td>${parseFloat(coupon.discount_percent)}%</td>
            <td>${expiresFormatted}</td>
            <td>${usageFormatted}</td>
            <td>${activeHtml}</td>
            <td>
                <button class="action-btn btn-toggle">${coupon.active ? 'Desativar' : 'Ativar'}</button>
                <button class="action-btn btn-delete">Excluir</button>
            </td>
        `;

        tbody.appendChild(tr);

        tr.querySelector('.btn-toggle').addEventListener('click', () => toggleActive(coupon));
        tr.querySelector('.btn-delete').addEventListener('click', () => deleteCoupon(coupon.id));
    }
}

function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str ?? '';
    return div.innerHTML;
}

async function toggleActive(coupon) {
    try {
        const response = await fetchWithAuth(`/admin/coupon/${coupon.id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ active: !coupon.active })
        });

        const data = await response.json();

        if (response.ok) {
            loadCoupons();
        } else {
            alert(`Erro: ${data.error || 'Não foi possível atualizar o cupom.'}`);
        }
    } catch (error) {
        console.error('Erro ao atualizar cupom:', error);
    }
}

async function deleteCoupon(id) {
    const confirmed = confirm('Excluir este cupom? Essa ação não pode ser desfeita.');
    if (!confirmed) return;

    try {
        const response = await fetchWithAuth(`/admin/coupon/${id}`, { method: 'DELETE' });

        if (response.status === 204) {
            loadCoupons();
        } else {
            const data = await response.json().catch(() => ({}));
            alert(`Erro: ${data.error || 'Não foi possível excluir o cupom.'}`);
        }
    } catch (error) {
        console.error('Erro ao excluir cupom:', error);
    }
}

// ===== Criar novo cupom =====
form.addEventListener('submit', async (e) => {
    e.preventDefault();

    const code = document.getElementById('code').value;
    const discount_percent = document.getElementById('discount_percent').value;
    const expires_at = document.getElementById('expires_at').value; // formato YYYY-MM-DD ou vazio
    const usage_limit = document.getElementById('usage_limit').value;

    try {
        const response = await fetchWithAuth('/admin/coupon', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                code,
                discount_percent,
                expires_at: expires_at || null,
                usage_limit: usage_limit || null
            })
        });

        const data = await response.json();

        if (response.ok) {
            form.reset();
            loadCoupons();
        } else {
            alert(`Erro: ${data.error || 'Não foi possível criar o cupom.'}`);
        }
    } catch (error) {
        console.error('Erro ao criar cupom:', error);
    }
});

document.addEventListener('DOMContentLoaded', loadCoupons);