async function routes(fastify, options) {
    fastify.get("/", (request, reply) => {
       reply.sendFile("home/home.html"); // Caminho relativo ao diretório 'public'
    });
}

module.exports = routes;