async function isAdmin(request, reply) {
    if (!request.user || request.user.role !== 'ADMIN') {
        return reply.status(403).send({ error: 'Acesso restrito a administradores' });
    }
}

module.exports = isAdmin;