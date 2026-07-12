document.addEventListener('DOMContentLoaded', () => {
    // === 1. LÓGICA DE LOGIN (SUA LÓGICA ORIGINAL INTEGRADA) ===
    const loginForm = document.getElementById('login-form');
    
    if (loginForm) {
        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();

            const email = document.getElementById('email').value;
            const senha = document.getElementById('senha').value;
            const errorMsg = document.getElementById('error-msg');

            if (errorMsg) errorMsg.textContent = '';

            try {
                const response = await fetch('/login', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ email, password: senha })
                });

                const data = await response.json();

                if (response.ok) {
                    // Salva o usuário logado no navegador
                    localStorage.setItem('user', JSON.stringify(data.user));

                    // Redireciona para a home
                    window.location.href = '/home';
                } else {
                    if (errorMsg) errorMsg.textContent = data.error || 'Erro ao fazer login';
                }

            } catch (err) {
                console.error(err);
                if (errorMsg) errorMsg.textContent = 'Erro de conexão com o servidor';
            }
        });
    }

    // === 2. LÓGICA DO MODAL "ESQUECEU A SENHA" ===
    const openModalBtn = document.getElementById('open-forgot-modal');
    const forgotModal = document.getElementById('forgot-modal');
    const closeModalBtn = document.querySelector('.close-button');
    const forgotForm = document.getElementById('forgot-form');
    const forgotMessage = document.getElementById('forgot-message');

    // CORREÇÃO ESSENCIAL: Força o modal a sumir da tela assim que o DOM carrega 👈
    if (forgotModal) {
        forgotModal.style.setProperty('display', 'none', 'important');
    }

    // Abrir a caixinha ao clicar no link "Esqueceu a senha?"
    if (openModalBtn && forgotModal) {
        openModalBtn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation(); // Impede o clique de ativar elementos do formulário de trás
            forgotModal.style.setProperty('display', 'flex', 'important');
            if (forgotMessage) forgotMessage.style.display = 'none';
            if (forgotForm) forgotForm.reset();
        });
    }

    // Fechar ao clicar no (X)
    if (closeModalBtn && forgotModal) {
        closeModalBtn.addEventListener('click', (e) => {
            e.preventDefault();
            forgotModal.style.setProperty('display', 'none', 'important');
        });
    }

    // Fechar se o usuário clicar no fundo escuro fora da caixinha
    window.addEventListener('click', (e) => {
        if (forgotModal && e.target === forgotModal) {
            forgotModal.style.setProperty('display', 'none', 'important');
        }
    });

    // Enviar o e-mail de recuperação para a API do Fastify
    if (forgotForm) {
        forgotForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            
            const email = document.getElementById('forgot-email').value;
            const submitBtn = document.getElementById('forgot-submit-btn');
            
            if (!submitBtn || !forgotMessage) return;

            submitBtn.disabled = true;
            submitBtn.textContent = 'Processando...';
            forgotMessage.style.display = 'none';
            
            try {
                const response = await fetch('/login/forgot-password', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({ email })
                });
                
                const data = await response.json();
                
                forgotMessage.style.display = 'block';
                
                if (response.ok) {
                    forgotMessage.style.color = '#2ecc71'; // Cor verde para sucesso
                    forgotMessage.textContent = data.message;
                    forgotForm.reset();
                } else {
                    forgotMessage.style.color = '#e74c3c'; // Cor vermelha para erro
                    forgotMessage.textContent = data.error || 'Ocorreu um erro. Verifique os dados.';
                }
            } catch (error) {
                console.error('Erro de rede na recuperação:', error);
                forgotMessage.style.display = 'block';
                forgotMessage.style.color = '#e74c3c';
                forgotMessage.textContent = 'Não foi possível conectar ao servidor.';
            } finally {
                submitBtn.disabled = false;
                submitBtn.textContent = 'Enviar Instruções';
            }
        });
    }
});
