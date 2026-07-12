const pool = require("../database/db");
const auth = require('../middleware/auth');
const isAdmin = require('../middleware/isAdmin');
const { createProductSchema, updateProductSchema } = require('../schemas/products.schema');

async function routes(fastify, options) {

    // ---------- LISTAR PRODUTOS (público) ----------
    // Query params: category, minPrice, maxPrice, search, sort, page, limit
    fastify.get("/", async (request, reply) => {
        try {
            const {
                category,
                minPrice,
                maxPrice,
                search,
                sort = 'newest',
                page = 1,
                limit = 12
            } = request.query;

            const where = [];
            const params = [];

            if (category) {
                where.push('p.category_id = ?');
                params.push(category);
            }
            if (minPrice) {
                where.push('p.price >= ?');
                params.push(Number(minPrice));
            }
            if (maxPrice) {
                where.push('p.price <= ?');
                params.push(Number(maxPrice));
            }
            if (search) {
                where.push('p.title LIKE ?');
                params.push(`%${search}%`);
            }

            const whereClause = where.length ? `WHERE ${where.join(' AND ')}` : '';

            const sortMap = {
                price_asc: 'p.price ASC',
                price_desc: 'p.price DESC',
                popularity: 'p.sales_count DESC',
                newest: 'p.createdAt DESC'
            };
            const orderBy = sortMap[sort] || sortMap.newest;

            const pageNum = Math.max(1, Number(page));
            const limitNum = Math.min(50, Math.max(1, Number(limit)));
            const offset = (pageNum - 1) * limitNum;

            const [rows] = await pool.query(
                `SELECT p.*, c.name AS category_name
                 FROM products p
                 LEFT JOIN categories c ON c.id = p.category_id
                 ${whereClause}
                 ORDER BY ${orderBy}
                 LIMIT ? OFFSET ?`,
                [...params, limitNum, offset]
            );

            const [[{ total }]] = await pool.query(
                `SELECT COUNT(*) AS total FROM products p ${whereClause}`,
                params
            );

            return reply.send({
                data: rows,
                pagination: {
                    page: pageNum,
                    limit: limitNum,
                    total,
                    totalPages: Math.ceil(total / limitNum)
                }
            });
        } catch (err) {
            request.log.error(err);
            return reply.status(500).send({ error: "Erro ao buscar produtos" });
        }
    });

    // ---------- PRODUTO INDIVIDUAL (público) ----------
    fastify.get("/:id", async (request, reply) => {
        const { id } = request.params;

        try {
            const [productRows] = await pool.query(
                `SELECT p.*, c.name AS category_name
                 FROM products p
                 LEFT JOIN categories c ON c.id = p.category_id
                 WHERE p.id = ?`,
                [id]
            );

            if (!productRows.length) {
                return reply.status(404).send({ error: "Produto não encontrado" });
            }

            const [images] = await pool.query('SELECT url FROM images WHERE product_id = ?', [id]);
            const [reviews] = await pool.query(
                `SELECT r.rating, r.comment, r.created_at, a.name AS user_name
                 FROM reviews r JOIN accounts a ON a.id = r.user_id
                 WHERE r.product_id = ? ORDER BY r.created_at DESC`,
                [id]
            );
            const [questions] = await pool.query(
                `SELECT q.id, q.question, q.created_at, a.name AS user_name, ans.answer
                 FROM questions q
                 JOIN accounts a ON a.id = q.user_id
                 LEFT JOIN answers ans ON ans.question_id = q.id
                 WHERE q.product_id = ? ORDER BY q.created_at DESC`,
                [id]
            );

            return reply.send({
                ...productRows[0],
                images: images.map(i => i.url),
                reviews,
                questions
            });
        } catch (err) {
            request.log.error(err);
            return reply.status(500).send({ error: "Erro ao buscar produto" });
        }
    });

    // ---------- CRIAR PRODUTO (admin) ----------
    fastify.post("/", { preHandler: [auth, isAdmin] }, async (request, reply) => {
        const parsed = createProductSchema.safeParse(request.body);
        if (!parsed.success) {
            return reply.status(400).send({ error: parsed.error.flatten() });
        }

        const { title, description, price, category_id, image_url, stock } = parsed.data;

        try {
            const [result] = await pool.query(
                `INSERT INTO products (title, description, price, category_id, image_url, stock, createdAt)
                 VALUES (?, ?, ?, ?, ?, ?, NOW())`,
                [title, description, price, category_id, image_url || null, stock]
            );

            return reply.status(201).send({
                message: "Produto criado com sucesso!",
                id: result.insertId
            });
        } catch (err) {
            request.log.error(err);
            return reply.status(500).send({ error: "Erro ao criar produto" });
        }
    });

    // ---------- ATUALIZAR PRODUTO (admin) ----------
    fastify.patch("/:id", { preHandler: [auth, isAdmin] }, async (request, reply) => {
        const { id } = request.params;
        const parsed = updateProductSchema.safeParse(request.body);
        if (!parsed.success) {
            return reply.status(400).send({ error: parsed.error.flatten() });
        }

        const fields = Object.keys(parsed.data);
        if (!fields.length) {
            return reply.status(400).send({ error: "Nenhum campo para atualizar" });
        }

        const setClause = fields.map(f => `${f} = ?`).join(', ');
        const values = fields.map(f => parsed.data[f]);

        try {
            const [result] = await pool.query(
                `UPDATE products SET ${setClause} WHERE id = ?`,
                [...values, id]
            );

            if (result.affectedRows === 0) {
                return reply.status(404).send({ error: "Produto não encontrado" });
            }

            return reply.send({ message: "Produto atualizado com sucesso" });
        } catch (err) {
            request.log.error(err);
            return reply.status(500).send({ error: "Erro ao atualizar produto" });
        }
    });

    // ---------- DELETAR PRODUTO (admin) ----------
    fastify.delete("/:id", { preHandler: [auth, isAdmin] }, async (request, reply) => {
        const { id } = request.params;

        try {
            const [result] = await pool.query('DELETE FROM products WHERE id = ?', [id]);

            if (result.affectedRows === 0) {
                return reply.status(404).send({ error: "Produto não encontrado" });
            }

            return reply.send({ message: "Produto removido com sucesso" });
        } catch (err) {
            request.log.error(err);
            return reply.status(500).send({ error: "Erro ao remover produto" });
        }
    });
}

module.exports = routes;

