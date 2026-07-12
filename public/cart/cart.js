const user = JSON.parse(localStorage.getItem('user'));
const container = document.getElementById('cart-items-container');
const totalEl = document.getElementById('cart-total');

let currentDiscountPercent = 0;

if (!user) {
    window.location.href = '/login';
}

async function loadCart() {
    try {
        const response = await fetch('/cart/items', { credentials: 'include' });

        if (!response.ok) {
            throw new Error(`Erro ${response.status} ao buscar carrinho`);
        }

        const items = await response.json();

        if (items.length === 0) {
            container.innerHTML = '<p class="cart-empty">Seu carrinho está vazio.</p>';
            updateTotals(0);
            updateHeaderCount(0);
            return;
        }

        let total = 0;
        let totalQuantity = 0;

        container.innerHTML = items.map(item => {
            const subtotal = item.price * item.quantity;
            total += subtotal;
            totalQuantity += item.quantity;

            return `
                <div class="cart-item" data-product-id="${item.product_id}">
                    <img src="${item.image_url}" alt="${item.title}">
                    <div class="cart-item-info">
                        <h3>${item.title}</h3>
                        <p class="cart-item-price">R$ ${Number(item.price).toFixed(2)}</p>
                    </div>
                    <div class="cart-item-controls">
                        <button class="qty-btn decrease">-</button>
                        <span class="qty-value">${item.quantity}</span>
                        <button class="qty-btn increase">+</button>
                        <button class="remove-btn">Remover</button>
                    </div>
                </div>
            `;
        }).join('');

        updateTotals(total);
        updateHeaderCount(totalQuantity);
        attachEvents();

    } catch (error) {
        console.error('Erro ao carregar carrinho:', error);
        container.innerHTML = '<p class="cart-empty">Erro ao carregar o carrinho.</p>';
    }
}

function updateTotals(subtotal) {
    const subtotalEl = document.getElementById('cart-subtotal');
    const discountRow = document.getElementById('cart-discount-row');
    const discountEl = document.getElementById('cart-discount');

    subtotalEl.textContent = `R$ ${subtotal.toFixed(2)}`;

    if (currentDiscountPercent > 0 && subtotal > 0) {
        const discountValue = subtotal * currentDiscountPercent / 100;
        const finalTotal = subtotal - discountValue;
        discountRow.style.display = 'block';
        discountEl.textContent = `- R$ ${discountValue.toFixed(2)} (${currentDiscountPercent}%)`;
        totalEl.textContent = `R$ ${finalTotal.toFixed(2)}`;
    } else {
        discountRow.style.display = 'none';
        totalEl.textContent = `R$ ${subtotal.toFixed(2)}`;
    }
}

function attachEvents() {
    document.querySelectorAll('.cart-item').forEach(itemEl => {
        const productId = itemEl.dataset.productId;
        const qtyValue = itemEl.querySelector('.qty-value');

        itemEl.querySelector('.increase').addEventListener('click', async () => {
            const newQty = parseInt(qtyValue.textContent) + 1;
            await updateQuantity(productId, newQty);
            loadCart();
        });

        itemEl.querySelector('.decrease').addEventListener('click', async () => {
            const newQty = parseInt(qtyValue.textContent) - 1;
            await updateQuantity(productId, newQty);
            loadCart();
        });

        itemEl.querySelector('.remove-btn').addEventListener('click', async () => {
            await fetch('/cart/remove', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify({ productId })
            });
            loadCart();
        });
    });
}

async function updateQuantity(productId, quantity) {
    await fetch('/cart/update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ productId, quantity })
    });
}

function updateHeaderCount(count) {
    const cartCountEls = document.querySelectorAll('.cart-count');
    cartCountEls.forEach(el => el.textContent = count);
}

// ---------- CUPOM ----------
document.getElementById('apply-coupon-btn').addEventListener('click', async () => {
    const code = document.getElementById('coupon-input').value.trim();
    const msgEl = document.getElementById('coupon-msg');

    if (!code) return;

    try {
        const response = await fetch('/cart/apply-coupon', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({ code })
        });

        const data = await response.json();

        if (response.ok) {
            currentDiscountPercent = data.discount_percent;
            msgEl.textContent = `Cupom "${data.code}" aplicado! ${data.discount_percent}% de desconto.`;
            msgEl.style.color = '#2ecc71';
            loadCart();
        } else {
            currentDiscountPercent = 0;
            msgEl.textContent = data.error || 'Cupom inválido';
            msgEl.style.color = '#e74c3c';
        }
    } catch (error) {
        console.error('Erro ao aplicar cupom:', error);
        msgEl.textContent = 'Erro de conexão';
        msgEl.style.color = '#e74c3c';
    }
});

// ---------- CHECKOUT ----------
document.getElementById('checkout-btn').addEventListener('click', async () => {
    if (totalEl.textContent === 'R$ 0,00') {
        alert('Seu carrinho está vazio!');
        return;
    }

    try {
        const response = await fetch('/payments/checkout', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include'
        });

        const data = await response.json();

        if (response.ok) {
            window.location.href = data.checkoutUrl;
        } else {
            alert(`Erro ao finalizar: ${data.error || 'Tente novamente.'}`);
        }
    } catch (error) {
        console.error('Erro ao finalizar compra:', error);
        alert('Erro de conexão com o servidor.');
    }
});

loadCart();