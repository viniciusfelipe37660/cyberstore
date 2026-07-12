document.addEventListener("DOMContentLoaded", async () => {
    const container = document.querySelector(".products-grid");

    if (!container) return;

    try {
        const response = await fetch("http://localhost:3000/products");

        if (!response.ok) {
            throw new Error("Erro ao buscar produtos");
        }

       const { data: products } = await response.json();

        container.innerHTML = "";

        products.forEach((product) => {
            const cardHtml = `
                <div class="card-produto">
                    <div class="imagem-wrapper">
                        <img src="${product.image_url}" alt="${product.title}" class="img-produto">
                    </div>
                    <div class="info-produto">
                        <h3>${product.title}</h3>
                        <p class="preco">R$ ${product.price}</p>
                        <button class="btn-comprar" data-product-id="${product.id}">Comprar Agora</button>
                    </div>
                </div>
            `;
            container.innerHTML += cardHtml;
        });

        // Conecta os botões "Comprar Agora" depois de renderizar
        document.querySelectorAll(".btn-comprar").forEach((btn) => {
            btn.addEventListener("click", async () => {
                const user = JSON.parse(localStorage.getItem("user"));

                if (!user) {
                    alert("Você precisa estar logado para comprar.");
                    window.location.href = "/login";
                    return;
                }

                const productId = btn.dataset.productId;
                const originalText = btn.textContent;

                btn.disabled = true;
                btn.textContent = "Adicionando...";

                try {
                    const res = await fetch("/cart/add", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ userId: user.id, productId, quantity: 1 })
                    });

                    if (res.ok) {
                        btn.textContent = "Adicionado ✓";
                        if (window.refreshCartCount) window.refreshCartCount();
                        setTimeout(() => {
                            btn.textContent = originalText;
                            btn.disabled = false;
                        }, 1200);
                    } else {
                        btn.textContent = originalText;
                        btn.disabled = false;
                        alert("Erro ao adicionar ao carrinho.");
                    }
                } catch (err) {
                    console.error(err);
                    btn.textContent = originalText;
                    btn.disabled = false;
                    alert("Erro de conexão.");
                }
            });
        });

    } catch (error) {
        console.error("Erro ao buscar produtos:", error);
        container.innerHTML = '<p style="color:#999;">Não foi possível carregar os produtos.</p>';
    }
});