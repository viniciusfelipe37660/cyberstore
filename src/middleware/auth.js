const jwt = require('jsonwebtoken');

async function auth(request, reply) {
    const token = request.cookies?.token;

    if (!token) {
        return reply.status(401).send({ error: 'Não autenticado' });
    }

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        request.user = decoded; // { id, role, iat, exp }
    } catch (err) {
        return reply.status(401).send({ error: 'Token inválido ou expirado' });
    }
}

module.exports = auth;