const db = require('../database/db');
const auth = require('../middleware/auth');

async function cartRoutes(fastify, options) {

    // Serve a página HTML do carrinho
    fastify.get('/', async (request, reply) => {
        return reply.sendFile('cart/cart.html');
    });

    // ---------- LISTAR ITENS DO CARRINHO (do usuário logado) ----------
    fastify.get('/items', { preHandler: auth }, async (request, reply) => {
        const userId = request.user.id;

        try {
            const [rows] = await db.query(`
                SELECT 
                    cart_items.id,
                    cart_items.quantity,
                    products.id AS product_id,
                    products.title,
                    products.price,
                    products.image_url
                FROM cart_items
                JOIN products ON cart_items.product_id = products.id
                WHERE cart_items.user_id = ?
            `, [userId]);

            return reply.status(200).send(rows);

        } catch (error) {
            console.error('Erro ao buscar carrinho:', error);
            return reply.status(500).send({ error: 'Erro ao buscar carrinho' });
        }
    });

    // ---------- ADICIONAR ITEM ----------
    fastify.post('/add', { preHandler: auth }, async (request, reply) => {
        const userId = request.user.id;
        const { productId, quantity } = request.body;

        if (!productId) {
            return reply.status(400).send({ error: 'productId é obrigatório' });
        }

        try {
            await db.query(`
                INSERT INTO cart_items (user_id, product_id, quantity)
                VALUES (?, ?, ?)
                ON DUPLICATE KEY UPDATE quantity = quantity + ?
            `, [userId, productId, quantity || 1, quantity || 1]);

            return reply.status(201).send({ message: 'Produto adicionado ao carrinho' });

        } catch (error) {
            console.error('Erro ao adicionar ao carrinho:', error);
            return reply.status(500).send({ error: 'Erro ao adicionar ao carrinho' });
        }
    });

    // ---------- ATUALIZAR QUANTIDADE ----------
    fastify.post('/update', { preHandler: auth }, async (request, reply) => {
        const userId = request.user.id;
        const { productId, quantity } = request.body;

        if (!productId || quantity === undefined) {
            return reply.status(400).send({ error: 'Dados incompletos' });
        }

        try {
            if (quantity <= 0) {
                await db.query('DELETE FROM cart_items WHERE user_id = ? AND product_id = ?', [userId, productId]);
            } else {
                await db.query(
                    'UPDATE cart_items SET quantity = ? WHERE user_id = ? AND product_id = ?',
                    [quantity, userId, productId]
                );
            }

            return reply.status(200).send({ message: 'Carrinho atualizado' });

        } catch (error) {
            console.error('Erro ao atualizar carrinho:', error);
            return reply.status(500).send({ error: 'Erro ao atualizar carrinho' });
        }
    });
  



fastify.post('/apply-coupon', { preHandler: auth }, async (request, reply) => {
    const { code } = request.body;

    if (!code) {
        return reply.status(400).send({ error: 'Código do cupom é obrigatório' });
    }

    try {
        const [rows] = await db.query(
            'SELECT * FROM coupons WHERE code = ? AND active = 1',
            [code.trim().toUpperCase()]
        );
        const coupon = rows[0];

        if (!coupon) {
            return reply.status(404).send({ error: 'Cupom inválido' });
        }
        if (coupon.expires_at && new Date(coupon.expires_at) < new Date()) {
            return reply.status(400).send({ error: 'Cupom expirado' });
        }
        if (coupon.usage_limit !== null && coupon.times_used >= coupon.usage_limit) {
            return reply.status(400).send({ error: 'Cupom atingiu o limite de uso' });
        }

        // Salva em cookie — vai junto até o checkout, não precisa reenviar toda hora
        reply.setCookie('coupon_code', coupon.code, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'lax',
            path: '/',
            maxAge: 60 * 60 * 2 // 2h
        });

        return reply.send({
            message: 'Cupom aplicado com sucesso',
            code: coupon.code,
            discount_percent: parseFloat(coupon.discount_percent)
        });

    } catch (error) {
        console.error('Erro ao aplicar cupom:', error);
        return reply.status(500).send({ error: 'Erro ao aplicar cupom' });
    }
});

// ---------- REMOVER CUPOM ----------
fastify.post('/remove-coupon', { preHandler: auth }, async (request, reply) => {
    reply.clearCookie('coupon_code', { path: '/' });
    return reply.send({ message: 'Cupom removido' });
});
}

module.exports = cartRoutes;