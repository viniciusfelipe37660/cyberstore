document.getElementById('register-form').addEventListener('submit', async (e) => {
    e.preventDefault();

    const name = document.getElementById('name').value;
    const email = document.getElementById('email').value;
    const password = document.getElementById('password').value;
    const confirmPassword = document.getElementById('confirm-password').value;
    const errorMsg = document.getElementById('error-msg');
    const successMsg = document.getElementById('success-msg');

    errorMsg.textContent = '';
    successMsg.textContent = '';

    if (password !== confirmPassword) {
        errorMsg.textContent = 'As senhas não coincidem';
        return;
    }

    try {
        const response = await fetch('http://localhost:3000/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, email, password })
        });

        const data = await response.json();

        if (response.ok) {
            successMsg.textContent = 'Conta criada com sucesso! Redirecionando...';
            setTimeout(() => {
                window.location.href = '/login';
            }, 1500);
        } else {
            errorMsg.textContent = data.error || 'Erro ao criar conta';
        }

    } catch (err) {
        console.error(err);
        errorMsg.textContent = 'Erro de conexão com o servidor';
    }
});