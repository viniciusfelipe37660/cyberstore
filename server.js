const path = require('path');
require('dotenv').config();

const fastify = require('fastify')({
    logger: true
});

fastify.register(require('@fastify/cookie'));

fastify.register(require('@fastify/static'), {
    root: path.join(__dirname, 'public')
});

fastify.register(require('./src/routes/register'), { prefix: '/register' });
fastify.register(require('./src/routes/login'), { prefix: '/login' });
fastify.register(require('./src/routes/home'), { prefix: '/home' });
fastify.register(require('./src/routes/products'), { prefix: '/products' });
fastify.register(require('./src/routes/cart'), { prefix: '/cart' });
fastify.register(require('./src/routes/payments'), { prefix: '/payments' });
fastify.register(require('./src/routes/admin'), { prefix: '/admin' });

// Rota de sucesso do checkout
fastify.get('/checkout/sucesso', async (request, reply) => {
    reply.type('text/html');
    return reply.sendFile('checkout/sucesso.html');
});

// Rota de cancelamento do checkout
fastify.get('/checkout/cancelado', async (request, reply) => {
    reply.type('text/html');
    return reply.sendFile('checkout/cancelamento.html');
});

// Parser de JSON, com exceção pro webhook do Stripe (que precisa do buffer cru)
fastify.addContentTypeParser('application/json', { parseAs: 'buffer' }, function (req, body, done) {
    if (req.raw.url === '/payments/webhook') {
        done(null, body);
        return;
    }

    try {
        const json = body.length ? JSON.parse(body) : {};
        done(null, json);
    } catch (err) {
        err.statusCode = 400;
        done(err, undefined);
    }
});

const start = async () => {
    try {
        await fastify.listen({ port: 3000 });
        console.log("Servidor rodando com sucesso na porta 3000!");
    } catch (err) {
        fastify.log.error(err);
        process.exit(1);
    }
};

start();
