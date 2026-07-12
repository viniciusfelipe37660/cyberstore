const bcrypt = require('bcrypt');
const crypto = require('crypto');
const nodemailer = require('nodemailer');
const db = require('../database/db');

const transporter = nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 465,
    secure: true,
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
    }
});

async function registerRoutes(fastify, options) {

    // Serve a página HTML de cadastro
    fastify.get('/', async (request, reply) => {
        return reply.sendFile('register/register.html');
    });

    // ---------- CADASTRO ----------
    fastify.post('/', async (request, reply) => {
        const { name, email, password } = request.body;

        if (!name || !email || !password) {
            return reply.status(400).send({ error: 'Todos os campos são obrigatórios' });
        }

        if (password.length < 6) {
            return reply.status(400).send({ error: 'A senha deve ter pelo menos 6 caracteres' });
        }

        try {
            // Corrigido: tabela "users" (era "accounts", que não é usada em nenhum outro lugar do sistema)
            const [existing] = await db.query('SELECT id FROM users WHERE email = ?', [email]);

            if (existing.length > 0) {
                return reply.status(409).send({ error: 'Este e-mail já está cadastrado' });
            }

            const hashedPassword = await bcrypt.hash(password, 10);

            // Token de confirmação de e-mail (mesmo padrão do reset de senha)
            const confirmToken = crypto.randomBytes(32).toString('hex');
            const confirmExpires = new Date(Date.now() + 1000 * 60 * 60 * 24); // 24h pra confirmar

            const [result] = await db.query(
                `INSERT INTO users (name, email, password, role, email_confirmed, confirm_token, confirm_token_expires)
                 VALUES (?, ?, ?, 'USER', 0, ?, ?)`,
                [name, email, hashedPassword, confirmToken, confirmExpires]
            );

            const confirmLink = `http://localhost:3000/register/confirm-email?token=${confirmToken}`;

            const mailOptions = {
                from: `"CyberStore" <${process.env.EMAIL_USER}>`,
                to: email,
                subject: 'Confirme seu e-mail - CyberStore',
                html: `
                    <div style="font-family: sans-serif; max-width: 500px; padding: 20px; border: 1px solid #ddd; border-radius: 8px;">
                        <h2>Bem-vindo(a), ${name}!</h2>
                        <p>Falta só um passo pra ativar sua conta na CyberStore.</p>
                        <p>Clique no botão abaixo para confirmar seu e-mail. Este link expira em 24 horas.</p>
                        <div style="text-align: center; margin: 30px 0;">
                            <a href="${confirmLink}" style="background-color: #6c5ce7; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold; display: inline-block;">Confirmar E-mail</a>
                        </div>
                        <p style="color: #666; font-size: 0.85rem;">Se você não criou essa conta, pode ignorar este e-mail.</p>
                    </div>
                `
            };

            await transporter.sendMail(mailOptions);
            console.log('E-mail de confirmação enviado para:', email);

            return reply.status(201).send({
                message: 'Conta criada com sucesso! Verifique seu e-mail para confirmar o cadastro.',
                id: result.insertId
            });

        } catch (error) {
            console.error('Erro ao criar conta:', error);
            return reply.status(500).send({ error: 'Erro interno do servidor' });
        }
    });

    // ---------- CONFIRMAR E-MAIL ----------
    fastify.get('/confirm-email', async (request, reply) => {
        const { token } = request.query;

        if (!token) {
            return reply.status(400).send('Token ausente.');
        }

        try {
            const [rows] = await db.query(
                'SELECT id, confirm_token_expires FROM users WHERE confirm_token = ?',
                [token]
            );
            const usuario = rows[0];

            if (!usuario || new Date(usuario.confirm_token_expires) < new Date()) {
                return reply.status(400).send('Token inválido ou expirado. Solicite um novo cadastro ou fale com o suporte.');
            }

            await db.query(
                'UPDATE users SET email_confirmed = 1, confirm_token = NULL, confirm_token_expires = NULL WHERE id = ?',
                [usuario.id]
            );

            // Redireciona pro login já confirmado
            return reply.redirect('/login?confirmed=1');

        } catch (error) {
            console.error('Erro ao confirmar e-mail:', error);
            return reply.status(500).send('Erro interno ao confirmar e-mail.');
        }
    });
}

module.exports = registerRoutes;