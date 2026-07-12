const Stripe = require('stripe');
const pool = require('../database/db');
const auth = require('../middleware/auth');

const stripe = Stripe(process.env.STRIPE_SECRET_KEY);

async function paymentsRoutes(fastify, options) {

    // ---------- CRIAR CHECKOUT (usuário logado) ----------
    fastify.post('/checkout', { preHandler: auth }, async (request, reply) => {
        const userId = request.user.id;
        const connection = await pool.getConnection();

        try {
            const [cartItems] = await connection.query(
                `SELECT ci.product_id, ci.quantity, p.title, p.price, p.stock
                 FROM cart_items ci
                 JOIN products p ON p.id = ci.product_id
                 WHERE ci.user_id = ?`,
                [userId]
            );

            if (!cartItems.length) {
                connection.release();
                return reply.status(400).send({ error: 'Carrinho vazio' });
            }

            for (const item of cartItems) {
                if (item.quantity > item.stock) {
                    connection.release();
                    return reply.status(400).send({
                        error: `Estoque insuficiente para "${item.title}"`
                    });
                }
            }

            // Revalida o cupom (nunca confia no que a tela mostrou)
            let discountPercent = 0;
            let appliedCouponCode = null;

            const couponCode = request.cookies?.coupon_code;
            if (couponCode) {
                const [couponRows] = await connection.query(
                    'SELECT * FROM coupons WHERE code = ? AND active = 1',
                    [couponCode]
                );
                const coupon = couponRows[0];

                const isValid = coupon &&
                    (!coupon.expires_at || new Date(coupon.expires_at) >= new Date()) &&
                    (coupon.usage_limit === null || coupon.times_used < coupon.usage_limit);

                if (isValid) {
                    discountPercent = parseFloat(coupon.discount_percent);
                    appliedCouponCode = coupon.code;
                }
            }

            const applyDiscount = (price) => {
                if (!discountPercent) return price;
                return price - (price * discountPercent / 100);
            };

            const session = await stripe.checkout.sessions.create({
                mode: 'payment',
                payment_method_types: ['card'],
                line_items: cartItems.map(item => ({
                    price_data: {
                        currency: 'brl',
                        product_data: { name: item.title },
                        unit_amount: Math.round(applyDiscount(item.price) * 100)
                    },
                    quantity: item.quantity
                })),
                success_url: `${process.env.FRONTEND_URL}/checkout/sucesso?session_id={CHECKOUT_SESSION_ID}`,
                cancel_url: `${process.env.FRONTEND_URL}/checkout/cancelado`,
                metadata: {
                    user_id: userId,
                    coupon_code: appliedCouponCode || ''
                }
            });

            await connection.beginTransaction();

            for (const item of cartItems) {
                const finalPrice = applyDiscount(item.price);
                await connection.query(
                    `INSERT INTO orders (account_id, product_id, price_paid, quantity, status, checkout_session_id, createdAt)
                     VALUES (?, ?, ?, ?, 'pending', ?, NOW())`,
                    [userId, item.product_id, finalPrice, item.quantity, session.id]
                );
            }

            await connection.commit();
            connection.release();

            return reply.status(201).send({ checkoutUrl: session.url });

        } catch (error) {
            await connection.rollback();
            connection.release();
            console.error('Erro ao criar checkout:', error);
            return reply.status(500).send({ error: 'Erro ao processar checkout' });
        }
    });

    // ---------- WEBHOOK DO STRIPE ----------
    fastify.post('/webhook', async (request, reply) => {
        const sig = request.headers['stripe-signature'];
        let event;

        try {
            event = stripe.webhooks.constructEvent(
                request.body,
                sig,
                process.env.STRIPE_WEBHOOK_SECRET
            );
        } catch (err) {
            console.error('Assinatura do webhook inválida:', err.message);
            return reply.status(400).send(`Webhook Error: ${err.message}`);
        }

        try {
            switch (event.type) {
                case 'checkout.session.completed': {
                    const session = event.data.object;

                    await pool.query(
                        `UPDATE orders SET status = 'paid', stripe_payment_id = ? WHERE checkout_session_id = ?`,
                        [session.payment_intent, session.id]
                    );

                    const [items] = await pool.query(
                        'SELECT product_id, quantity FROM orders WHERE checkout_session_id = ?',
                        [session.id]
                    );
                    for (const item of items) {
                        await pool.query(
                            'UPDATE products SET stock = stock - ?, sales_count = sales_count + ? WHERE id = ?',
                            [item.quantity, item.quantity, item.product_id]
                        );
                    }

                    if (session.metadata.coupon_code) {
                        await pool.query(
                            'UPDATE coupons SET times_used = times_used + 1 WHERE code = ?',
                            [session.metadata.coupon_code]
                        );
                    }

                    await pool.query('DELETE FROM cart_items WHERE user_id = ?', [session.metadata.user_id]);
                    break;
                }

                case 'checkout.session.expired': {
                    const session = event.data.object;
                    await pool.query(
                        `UPDATE orders SET status = 'cancelled' WHERE checkout_session_id = ?`,
                        [session.id]
                    );
                    break;
                }

                case 'charge.refunded': {
                    const charge = event.data.object;
                    await pool.query(
                        `UPDATE orders SET status = 'refunded' WHERE stripe_payment_id = ?`,
                        [charge.payment_intent]
                    );
                    break;
                }

                default:
                    break;
            }

            return reply.status(200).send({ received: true });
        } catch (error) {
            console.error('Erro ao processar webhook:', error);
            return reply.status(500).send({ error: 'Erro ao processar webhook' });
        }
    });

    // ---------- LISTAR PEDIDOS DO USUÁRIO ----------
    fastify.get('/orders', { preHandler: auth }, async (request, reply) => {
        try {
            const [orders] = await pool.query(
                `SELECT o.id, o.product_id, p.title, o.quantity, o.price_paid, o.status, o.createdAt
                 FROM orders o
                 JOIN products p ON p.id = o.product_id
                 WHERE o.account_id = ?
                 ORDER BY o.createdAt DESC`,
                [request.user.id]
            );
            return reply.send(orders);
        } catch (error) {
            console.error('Erro ao buscar pedidos:', error);
            return reply.status(500).send({ error: 'Erro ao buscar pedidos' });
        }
    });

    // ---------- VERIFICAR SESSÃO DO STRIPE ----------
    fastify.get('/verify-session/:sessionId', { preHandler: auth }, async (request, reply) => {
        const { sessionId } = request.params;
        const userId = request.user.id;

        try {
            const [rows] = await pool.query(
                `SELECT status, checkout_session_id 
                 FROM orders 
                 WHERE checkout_session_id = ? AND account_id = ?`,
                [sessionId, userId]
            );

            if (!rows.length) {
                return reply.status(404).send({ error: 'Sessão de pagamento não encontrada.' });
            }

            const order = rows[0];

            return reply.send({
                status: order.status,
                sessionId: order.checkout_session_id
            });

        } catch (error) {
            console.error('Erro ao verificar sessão do Stripe no banco:', error);
            return reply.status(500).send({ error: 'Erro interno ao validar pagamento.' });
        }
    });

    // ---------- DETALHE DE UM PEDIDO ----------
    fastify.get('/orders/:id', { preHandler: auth }, async (request, reply) => {
        const { id } = request.params;

        try {
            const [rows] = await pool.query(
                `SELECT o.*, p.title
                 FROM orders o
                 JOIN products p ON p.id = o.product_id
                 WHERE o.id = ? AND o.account_id = ?`,
                [id, request.user.id]
            );

            if (!rows.length) {
                return reply.status(404).send({ error: 'Pedido não encontrado' });
            }

            return reply.send(rows[0]);
        } catch (error) {
            console.error('Erro ao buscar pedido:', error);
            return reply.status(500).send({ error: 'Erro ao buscar pedido' });
        }
    });
}

module.exports = paymentsRoutes;

