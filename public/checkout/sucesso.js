document.addEventListener('DOMContentLoaded', async () => {
    const loadingState = document.getElementById('loading-state');
    const successBox = document.getElementById('success-box');
    const errorBox = document.getElementById('error-box');
    const infoSession = document.getElementById('info-session');

    // 1. Pega o session_id que o Stripe colocou na barra de endereço (URL)
    const urlParams = new URLSearchParams(window.location.search);
    const sessionId = urlParams.get('session_id');

    // Se o usuário entrou na página direto sem fazer uma compra (sem ID na URL)
    if (!sessionId) {
        loadingState.style.display = 'none';
        errorBox.style.display = 'block';
        return;
    }

    try {
        // 2. Faz uma chamada para o seu backend perguntando o status desse ID
        const response = await fetch(`/payments/verify-session/${sessionId}`, {
            method: 'GET',
            credentials: 'include' // Envia os cookies de login que arrumamos antes
        });

        const data = await response.json();

        // Esconde a mensagem de "Verificando..."
        loadingState.style.display = 'none';

        // 3. Se o banco de dados responder que o pedido está como 'paid' (Pago)
        if (response.ok && data.status === 'paid') {
            infoSession.textContent = data.sessionId; // Mostra o ID na tela
            successBox.style.display = 'block';       // Revela a tela de Sucesso
        } else {
            // Se não encontrou ou o status não for pago, mostra tela de erro
            errorBox.style.display = 'block';
        }

    } catch (error) {
        console.error('Erro ao validar transação:', error);
        loadingState.style.display = 'none';
        errorBox.style.display = 'block';
    }
});
