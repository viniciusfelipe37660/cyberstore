const { z } = require('zod');

const forgotPasswordSchema = z.object({
    email: z.string().email('E-mail inválido')
});

const resetPasswordSchema = z.object({
    token: z.string().min(1, 'Token é obrigatório'),
    newPassword: z.string().min(8, 'A senha deve ter pelo menos 8 caracteres')
});

module.exports = { forgotPasswordSchema, resetPasswordSchema };