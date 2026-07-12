document.addEventListener('DOMContentLoaded', () => {
    const resetForm = document.getElementById('reset-password-form');
    const errorMsg = document.getElementById('reset-error-msg');
    const successMsg = document.getElementById('reset-success-msg');
    const submitBtn = document.getElementById('reset-submit-btn');

    // 1. Captura o token de redefinição direto da barra de endereço (URL)
    const urlParams = new URLSearchParams(window.location.search);
    const token = urlParams.get('token');

    // Se não houver token na URL, bloqueia o formulário por segurança
    if (!token) {
        errorMsg.textContent = 'Token de recuperação ausente ou inválido.';
        submitBtn.disabled = true;
        return;
    }

    if (resetForm) {
        resetForm.addEventListener('submit', async (e) => {
            e.preventDefault();

            const newPassword = document.getElementById('new-password').value;
            const confirmPassword = document.getElementById('confirm-password').value;

            errorMsg.textContent = '';
            successMsg.textContent = '';

            // 2. Validação simples no Frontend para confirmar se as senhas batem
            if (newPassword !== confirmPassword) {
                errorMsg.textContent = 'As senhas informadas não coincidem.';
                return;
            }

            submitBtn.disabled = true;
            submitBtn.textContent = 'Salvando nova senha...';

            try {
                // Rota correspondente ao fastify.post('/reset-password') no arquivo de login
                const response = await fetch('/login/reset-password', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ token, newPassword })
                });

                const data = await response.json();

                if (response.ok) {
                    successMsg.textContent = 'Senha redefinida com sucesso! Redirecionando...';
                    resetForm.reset();
                    
                    // Redireciona o usuário para a tela principal de login após 3 segundos
                    setTimeout(() => {
                        window.location.href = '/login';
                    }, 3000);
                } else {
                    errorMsg.textContent = data.error || 'Erro ao processar alteração.';
                    submitBtn.disabled = false;
                    submitBtn.textContent = 'Atualizar Senha';
                }

            } catch (err) {
                console.error('Erro de conexão:', err);
                errorMsg.textContent = 'Erro de conexão com o servidor.';
                submitBtn.disabled = false;
                submitBtn.textContent = 'Atualizar Senha';
            }
        });
    }
});
