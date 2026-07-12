fetch('/header/header.html')
    .then(res => res.text())
    .then(html => {
        document.getElementById('header-placeholder').innerHTML = html;

        const user = JSON.parse(localStorage.getItem('user'));
        const loggedOutNav = document.getElementById('nav-logged-out');
        const loggedInNav = document.getElementById('nav-logged-in');

        if (user) {
            loggedOutNav.style.display = 'none';
            loggedInNav.style.display = 'flex';
            document.getElementById('user-name').textContent = user.name;

            document.getElementById('logout-btn').addEventListener('click', (e) => {
                e.preventDefault();
                localStorage.removeItem('user');
                window.location.href = '/login';
            });

            // Busca a quantidade de itens no carrinho assim que o header carrega
            refreshCartCount();
        }
    })
    .catch(err => console.error('Erro ao carregar o header:', err));

async function refreshCartCount() {
    const user = JSON.parse(localStorage.getItem('user'));
    if (!user) return;

    try {
        const response = await fetch('/cart/items', { credentials: 'include' });

        if (!response.ok) {
            throw new Error(`Erro ${response.status} ao buscar carrinho`);
        }

        const items = await response.json();
        const totalQuantity = items.reduce((sum, item) => sum + item.quantity, 0);

        document.querySelectorAll('.cart-count').forEach(el => {
            el.textContent = totalQuantity;
        });
    } catch (err) {
        console.error('Erro ao buscar quantidade do carrinho:', err);
    }
}

// Disponibiliza globalmente pra outros scripts (ex: home.js) chamarem depois de adicionar um item
window.refreshCartCount = refreshCartCount;