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

const tbody = document.getElementById('users-tbody');
const emptyState = document.getElementById('empty-state');

async function loadUsers() {
    try {
        const response = await fetchWithAuth('/admin/users', { method: 'GET' });

        if (!response.ok) {
            console.error('Falha ao carregar usuários');
            return;
        }

        const { data } = await response.json();
        renderUsers(data);
    } catch (error) {
        console.error('Erro ao carregar usuários:', error);
    }
}

function renderUsers(users) {
    tbody.innerHTML = '';

    if (!users || users.length === 0) {
        emptyState.style.display = 'block';
        return;
    }
    emptyState.style.display = 'none';

    for (const user of users) {
        const tr = document.createElement('tr');

        const dateFormatted = new Date(user.createdAt).toLocaleDateString('pt-BR');
        const confirmedHtml = user.email_confirmed
            ? '<span class="confirmed-yes">Sim</span>'
            : '<span class="confirmed-no">Não</span>';

        tr.innerHTML = `
            <td>${user.id}</td>
            <td>${escapeHtml(user.name)}</td>
            <td>${escapeHtml(user.email)}</td>
            <td>${confirmedHtml}</td>
            <td>${dateFormatted}</td>
            <td>
                <select class="role-select" data-id="${user.id}">
                    <option value="USER" ${user.role === 'USER' ? 'selected' : ''}>USER</option>
                    <option value="ADMIN" ${user.role === 'ADMIN' ? 'selected' : ''}>ADMIN</option>
                </select>
                <span class="saving-hint" style="display:none;">Salvando...</span>
            </td>
            <td>
                <button class="action-btn btn-delete">Excluir</button>
            </td>
        `;

        tbody.appendChild(tr);

        const select = tr.querySelector('.role-select');
        select.addEventListener('change', () => updateUserRole(user.id, select));

        tr.querySelector('.btn-delete').addEventListener('click', () => deleteUser(user.id));
    }
}

function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str ?? '';
    return div.innerHTML;
}

async function updateUserRole(userId, selectEl) {
    const newRole = selectEl.value;
    const hint = selectEl.nextElementSibling;
    hint.style.display = 'inline';
    selectEl.disabled = true;

    try {
        const response = await fetchWithAuth(`/admin/user/${userId}/role`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ role: newRole })
        });

        const data = await response.json();

        if (!response.ok) {
            alert(`Erro: ${data.error || 'Não foi possível atualizar a permissão.'}`);
            loadUsers(); // reverte o select pro valor real do banco
        }
    } catch (error) {
        console.error('Erro ao atualizar permissão:', error);
    } finally {
        hint.style.display = 'none';
        selectEl.disabled = false;
    }
}

async function deleteUser(userId) {
    const confirmed = confirm('Tem certeza que deseja excluir este usuário? Essa ação não pode ser desfeita.');
    if (!confirmed) return;

    try {
        const response = await fetchWithAuth(`/admin/user/${userId}`, { method: 'DELETE' });

        if (response.status === 204) {
            loadUsers();
        } else {
            const data = await response.json().catch(() => ({}));
            alert(`Erro: ${data.error || 'Não foi possível excluir o usuário.'}`);
        }
    } catch (error) {
        console.error('Erro ao excluir usuário:', error);
    }
}

document.addEventListener('DOMContentLoaded', loadUsers);