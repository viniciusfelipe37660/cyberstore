const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const db = require('../database/db');
const auth = require('../middleware/auth');
const nodemailer = require('nodemailer'); 

const ACCESS_TOKEN_EXPIRES = '15m';
const REFRESH_TOKEN_EXPIRES_MS = 1000 * 60 * 60 * 24 * 7; // 7 dias


const transporter = nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 465,
    secure: true,
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
    }
});

function generateAccessToken(usuario) {
    return jwt.sign(
        { id: usuario.id, role: usuario.role },
        process.env.JWT_SECRET,
        { expiresIn: ACCESS_TOKEN_EXPIRES }
    );
}

function generateRefreshToken() {
    return crypto.randomBytes(40).toString('hex');
}

function setAuthCookies(reply, accessToken, refreshToken) {
    const secure = process.env.NODE_ENV === 'production';

    reply.setCookie('token', accessToken, {
        httpOnly: true,
        secure,
        sameSite: 'lax',
        path: '/',
        maxAge: 60 * 15 // 15 min
    });

    reply.setCookie('refreshToken', refreshToken, {
        httpOnly: true,
        secure,
        sameSite: 'lax',
        path: '/login/refresh',
        maxAge: REFRESH_TOKEN_EXPIRES_MS / 1000
    });
}

async function loginRoutes(fastify, options) {

    fastify.get('/', async (request, reply) => {
        return reply.sendFile('login/login.html');
    });

    // ---------- LOGIN ----------
    fastify.post('/', async (request, reply) => {
        const { email, password } = request.body;
        if (!email || !password) {
            return reply.status(400).send({ error: 'Email e senha são obrigatórios' });
        }

        try {
            const [rows] = await db.query('SELECT * FROM users WHERE email = ?', [email]);
            const usuario = rows[0];

            if (!usuario) {
                return reply.status(401).send({ error: 'Email ou senha inválidos' });
            }

            const passwordMatch = await bcrypt.compare(password, usuario.password);
            if (!passwordMatch) {
                return reply.status(401).send({ error: 'Email ou senha inválidos' });
            }

            if (!usuario.email_confirmed) {
                return reply.status(403).send({ error: 'Confirme seu e-mail antes de fazer login' });
            }

            const accessToken = generateAccessToken(usuario);
            const refreshToken = generateRefreshToken();

            await db.query(
                'INSERT INTO sessions (user_id, refresh_token, expires_at) VALUES (?, ?, ?)',
                [usuario.id, refreshToken, new Date(Date.now() + REFRESH_TOKEN_EXPIRES_MS)]
            );

            setAuthCookies(reply, accessToken, refreshToken);

            return reply.status(200).send({
                message: 'Login bem-sucedido',
                user: { id: usuario.id, name: usuario.name, email: usuario.email, role: usuario.role }
            });

        } catch (error) {
            console.error('Erro ao realizar login:', error);
            return reply.status(500).send({ error: 'Erro interno do servidor' });
        }
    });

    // ---------- LOGOUT ----------
    fastify.post('/logout', async (request, reply) => {
        const refreshToken = request.cookies?.refreshToken;

        try {
            if (refreshToken) {
                await db.query('DELETE FROM sessions WHERE refresh_token = ?', [refreshToken]);
            }

            reply.clearCookie('token', { path: '/' });
            reply.clearCookie('refreshToken', { path: '/login/refresh' });

            return reply.status(200).send({ message: 'Logout realizado com sucesso' });
        } catch (error) {
            console.error('Erro ao realizar logout:', error);
            return reply.status(500).send({ error: 'Erro interno do servidor' });
        }
    });

    // ---------- REFRESH TOKEN ----------
    fastify.post('/refresh', async (request, reply) => {
        const refreshToken = request.cookies?.refreshToken;
        if (!refreshToken) {
            return reply.status(401).send({ error: 'Refresh token ausente' });
        }

        try {
            const [rows] = await db.query(
                'SELECT s.*, a.role FROM sessions s JOIN users a ON a.id = s.user_id WHERE s.refresh_token = ?',
                [refreshToken]
            );
            const session = rows[0];

            if (!session || new Date(session.expires_at) < new Date()) {
                if (session) await db.query('DELETE FROM sessions WHERE id = ?', [session.id]);
                reply.clearCookie('refreshToken', { path: '/login/refresh' });
                return reply.status(401).send({ error: 'Refresh token inválido ou expirado' });
            }

            const newAccessToken = generateAccessToken({ id: session.user_id, role: session.role });

            reply.setCookie('token', newAccessToken, {
                httpOnly: true,
                secure: process.env.NODE_ENV === 'production',
                sameSite: 'lax',
                path: '/',
                maxAge: 60 * 15
            });

            return reply.status(200).send({ message: 'Token renovado' });
        } catch (error) {
            console.error('Erro ao renovar token:', error);
            return reply.status(500).send({ error: 'Erro interno do servidor' });
        }
    });

    // ---------- ESQUECI A SENHA (ATUALIZADO COM ENVIO DE E-MAIL) ----------
    fastify.post('/forgot-password', async (request, reply) => {
        const { email } = request.body;
        if (!email) {
            return reply.status(400).send({ error: 'Email é obrigatório' });
        }

        try {
            const [rows] = await db.query('SELECT id, name FROM users WHERE email = ?', [email]);
            const usuario = rows[0];

            if (usuario) {
                const resetToken = crypto.randomBytes(32).toString('hex');
                const expires = new Date(Date.now() + 1000 * 60 * 30); // 30 min

                await db.query(
                    'UPDATE users SET reset_token = ?, reset_token_expires = ? WHERE id = ?',
                    [resetToken, expires, usuario.id]
                );

               
                const resetLink = `http://localhost:3000/login/resetpassword.html?token=${resetToken}`;

                const mailOptions = {
                    from: `"CyberStore" <${process.env.EMAIL_USER}>`,
                    to: email,
                    subject: 'Recuperação de Senha - CyberStore',
                    html: `
                        <div style="font-family: sans-serif; max-width: 500px; padding: 20px; border: 1px solid #ddd; border-radius: 8px;">
                            <h2>Olá, ${usuario.name || 'Usuário'}!</h2>
                            <p>Recebemos uma solicitação para redefinir a senha da sua conta na CyberStore.</p>
                            <p>Para escolher uma nova senha, clique no botão abaixo. Este link expira em 30 minutos.</p>
                            <div style="text-align: center; margin: 30px 0;">
                                <a href="${resetLink}" style="background-color: #6c5ce7; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold; display: inline-block;">Redefinir Minha Senha</a>
                            </div>
                            <p style="color: #666; font-size: 0.85rem;">Se você não solicitou essa mudança, pode ignorar este e-mail.</p>
                        </div>
                    `
                };

                await transporter.sendMail(mailOptions);
                console.log('E-mail de recuperação enviado para:', email);
            }

            return reply.status(200).send({ message: 'Se o e-mail existir, enviamos as instruções de recuperação.' });
        } catch (error) {
            console.error('Erro ao solicitar redefinição:', error);
            return reply.status(500).send({ error: 'Erro interno do servidor' });
        }
    });

    // ---------- REDEFINIR SENHA (CORRIGIDO E FECHADO) ----------
    fastify.post('/reset-password', async (request, reply) => {
        const { token, newPassword } = request.body;
        if (!token || !newPassword) {
            return reply.status(400).send({ error: 'Token e nova senha são obrigatórios' });
        }
        if (newPassword.length < 8) {
            return reply.status(400).send({ error: 'A senha deve ter pelo menos 8 caracteres' });
        }

        try {
            const [rows] = await db.query(
                'SELECT id, reset_token_expires FROM users WHERE reset_token = ?',
                [token]
            );
            const usuario = rows[0];

            if (!usuario || new Date(usuario.reset_token_expires) < new Date()) {
                return reply.status(400).send({ error: 'Token inválido ou expirado' });
            }

            const hashedPassword = await bcrypt.hash(newPassword, 10);

            await db.query(
                'UPDATE users SET password = ?, reset_token = NULL, reset_token_expires = NULL WHERE id = ?',
                [hashedPassword, usuario.id]
            );

            await db.query('DELETE FROM sessions WHERE user_id = ?', [usuario.id]);

            return reply.status(200).send({ message: 'Senha redefinida com sucesso' });
        } catch (error) {
            console.error('Erro ao redefinir senha:', error);
            return reply.status(500).send({ error: 'Erro interno do servidor' });
        }
    });
}

module.exports = loginRoutes;
