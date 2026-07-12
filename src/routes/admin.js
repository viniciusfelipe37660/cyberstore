const pool = require('../database/db');
const auth = require('../middleware/auth');
const isAdmin = require('../middleware/isAdmin'); // <-- ajuste o caminho/nome se o seu arquivo for diferente
const { createProductSchema, updateProductSchema } = require('../schemas/products.schema');

async function adminRoutes(fastify, options) {

    // Guard reutilizável: precisa estar logado (auth) E ser admin (isAdmin)
    const adminGuard = { preHandler: [auth, isAdmin] };

    // ========== DASHBOARD STATS ==========
    // Antes estava só com [auth] -> qualquer usuário logado via as estatísticas.
    // Agora exige admin também.
    fastify.get('/stats', adminGuard, async (request, reply) => {
        try {
            const [revenueRow] = await pool.query(
                `SELECT SUM(price_paid * quantity) AS total_revenue FROM orders WHERE status = 'paid'`
            );

            const [salesRow] = await pool.query(
                `SELECT SUM(quantity) AS total_sales FROM orders WHERE status = 'paid'`
            );

            const [productsRow] = await pool.query(
                'SELECT COUNT(*) AS total_products FROM products'
            );

            const revenue = revenueRow[0]?.total_revenue || 0;
            const sales = salesRow[0]?.total_sales || 0;
            const products = productsRow[0]?.total_products || 0;

            return reply.send({
                revenue: parseFloat(revenue).toFixed(2),
                sales: parseInt(sales),
                products: parseInt(products)
            });

        } catch (error) {
            console.error('Erro ao buscar estatísticas do painel:', error);
            return reply.status(500).send({ error: 'Erro ao processar dados do painel' });
        }
    });

    // ========== CREATE PRODUCT ==========
    fastify.post('/product', adminGuard, async (request, reply) => {
        try {
            const data = createProductSchema.parse(request.body);

            const [result] = await pool.query(
                `INSERT INTO products (title, description, price, category_id, image_url, stock)
                 VALUES (?, ?, ?, ?, ?, ?)`,
                [data.title, data.description, data.price, data.category_id, data.image_url ?? null, data.stock]
            );

            return reply.status(201).send({
                id: result.insertId,
                ...data
            });
        } catch (error) {
            if (error.name === 'ZodError') {
                return reply.status(400).send({ error: 'Dados inválidos', details: error.errors });
            }
            console.error('Erro ao criar produto:', error);
            return reply.status(500).send({ error: 'Erro ao criar produto' });
        }
    });

    // ========== LIST PRODUCTS (admin, com paginação) ==========
    fastify.get('/products', adminGuard, async (request, reply) => {
        try {
            const page = parseInt(request.query.page) || 1;
            const limit = parseInt(request.query.limit) || 20;
            const offset = (page - 1) * limit;

            const [rows] = await pool.query(
                `SELECT * FROM products ORDER BY id DESC LIMIT ? OFFSET ?`,
                [limit, offset]
            );

            const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total FROM products`);

            return reply.send({ data: rows, page, limit, total });
        } catch (error) {
            console.error('Erro ao listar produtos:', error);
            return reply.status(500).send({ error: 'Erro ao listar produtos' });
        }
    });

    // ========== UPDATE PRODUCT ==========
    fastify.patch('/product/:id', adminGuard, async (request, reply) => {
        try {
            const { id } = request.params;
            const data = updateProductSchema.parse(request.body);

            const fields = Object.keys(data);
            if (fields.length === 0) {
                return reply.status(400).send({ error: 'Nenhum campo para atualizar' });
            }

            const setClause = fields.map(field => `${field} = ?`).join(', ');
            const values = fields.map(field => data[field]);

            const [result] = await pool.query(
                `UPDATE products SET ${setClause} WHERE id = ?`,
                [...values, id]
            );

            if (result.affectedRows === 0) {
                return reply.status(404).send({ error: 'Produto não encontrado' });
            }

            return reply.send({ id, ...data });
        } catch (error) {
            if (error.name === 'ZodError') {
                return reply.status(400).send({ error: 'Dados inválidos', details: error.errors });
            }
            console.error('Erro ao atualizar produto:', error);
            return reply.status(500).send({ error: 'Erro ao atualizar produto' });
        }
    });

    // ========== DELETE PRODUCT ==========
    fastify.delete('/product/:id', adminGuard, async (request, reply) => {
        try {
            const { id } = request.params;

            const [result] = await pool.query(
                `DELETE FROM products WHERE id = ?`,
                [id]
            );

            if (result.affectedRows === 0) {
                return reply.status(404).send({ error: 'Produto não encontrado' });
            }

            return reply.status(204).send();
        } catch (error) {
            console.error('Erro ao deletar produto:', error);
            return reply.status(500).send({ error: 'Erro ao deletar produto' });
        }
    });

    // ========== LIST ORDERS (com dados do cliente e do produto) ==========
    fastify.get('/orders', adminGuard, async (request, reply) => {
        try {
            const page = parseInt(request.query.page) || 1;
            const limit = parseInt(request.query.limit) || 20;
            const offset = (page - 1) * limit;

            const [rows] = await pool.query(
                `SELECT 
                    o.id,
                    o.quantity,
                    o.price_paid,
                    o.status,
                    o.createdAt,
                    u.name AS customer_name,
                    u.email AS customer_email,
                    p.title AS product_title
                 FROM orders o
                 JOIN users u ON u.id = o.account_id
                 JOIN products p ON p.id = o.product_id
                 ORDER BY o.id DESC
                 LIMIT ? OFFSET ?`,
                [limit, offset]
            );

            const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total FROM orders`);

            return reply.send({ data: rows, page, limit, total });
        } catch (error) {
            console.error('Erro ao listar pedidos:', error);
            return reply.status(500).send({ error: 'Erro ao listar pedidos' });
        }
    });

    // ========== UPDATE ORDER STATUS ==========
    const ALLOWED_STATUSES = ['pending', 'paid', 'cancelled', 'refunded'];

    fastify.patch('/order/:id/status', adminGuard, async (request, reply) => {
        try {
            const { id } = request.params;
            const { status } = request.body;

            if (!ALLOWED_STATUSES.includes(status)) {
                return reply.status(400).send({
                    error: `Status inválido. Use um destes: ${ALLOWED_STATUSES.join(', ')}`
                });
            }

            const [result] = await pool.query(
                `UPDATE orders SET status = ? WHERE id = ?`,
                [status, id]
            );

            if (result.affectedRows === 0) {
                return reply.status(404).send({ error: 'Pedido não encontrado' });
            }

            return reply.send({ id, status });
        } catch (error) {
            console.error('Erro ao atualizar status do pedido:', error);
            return reply.status(500).send({ error: 'Erro ao atualizar status do pedido' });
        }
    });

    // ========== CATEGORIES: LIST ==========
    fastify.get('/categories', adminGuard, async (request, reply) => {
        try {
            const [rows] = await pool.query(
                `SELECT id, name, created_at FROM categories ORDER BY name ASC`
            );
            return reply.send({ data: rows });
        } catch (error) {
            console.error('Erro ao listar categorias:', error);
            return reply.status(500).send({ error: 'Erro ao listar categorias' });
        }
    });

    // ========== CATEGORIES: CREATE ==========
    fastify.post('/category', adminGuard, async (request, reply) => {
        try {
            const { name } = request.body;

            if (!name || typeof name !== 'string' || name.trim().length < 2) {
                return reply.status(400).send({ error: 'Nome da categoria deve ter pelo menos 2 caracteres' });
            }

            const [result] = await pool.query(
                `INSERT INTO categories (name) VALUES (?)`,
                [name.trim()]
            );

            return reply.status(201).send({ id: result.insertId, name: name.trim() });
        } catch (error) {
            if (error.code === 'ER_DUP_ENTRY') {
                return reply.status(409).send({ error: 'Já existe uma categoria com esse nome' });
            }
            console.error('Erro ao criar categoria:', error);
            return reply.status(500).send({ error: 'Erro ao criar categoria' });
        }
    });

    // ========== CATEGORIES: UPDATE ==========
    fastify.patch('/category/:id', adminGuard, async (request, reply) => {
        try {
            const { id } = request.params;
            const { name } = request.body;

            if (!name || typeof name !== 'string' || name.trim().length < 2) {
                return reply.status(400).send({ error: 'Nome da categoria deve ter pelo menos 2 caracteres' });
            }

            const [result] = await pool.query(
                `UPDATE categories SET name = ? WHERE id = ?`,
                [name.trim(), id]
            );

            if (result.affectedRows === 0) {
                return reply.status(404).send({ error: 'Categoria não encontrada' });
            }

            return reply.send({ id, name: name.trim() });
        } catch (error) {
            if (error.code === 'ER_DUP_ENTRY') {
                return reply.status(409).send({ error: 'Já existe uma categoria com esse nome' });
            }
            console.error('Erro ao atualizar categoria:', error);
            return reply.status(500).send({ error: 'Erro ao atualizar categoria' });
        }
    });

    // ========== CATEGORIES: DELETE ==========
    fastify.delete('/category/:id', adminGuard, async (request, reply) => {
        try {
            const { id } = request.params;

            const [result] = await pool.query(
                `DELETE FROM categories WHERE id = ?`,
                [id]
            );

            if (result.affectedRows === 0) {
                return reply.status(404).send({ error: 'Categoria não encontrada' });
            }

            return reply.status(204).send();
        } catch (error) {
            // Se algum produto ainda referencia essa categoria (FK), o MySQL bloqueia o DELETE
            if (error.code === 'ER_ROW_IS_REFERENCED_2' || error.code === 'ER_ROW_IS_REFERENCED') {
                return reply.status(409).send({
                    error: 'Não é possível excluir: existem produtos cadastrados nessa categoria'
                });
            }
            console.error('Erro ao excluir categoria:', error);
            return reply.status(500).send({ error: 'Erro ao excluir categoria' });
        }
    });

    // ========== USERS: LIST ==========
    // Nunca retorna a coluna password.
    fastify.get('/users', adminGuard, async (request, reply) => {
        try {
            const [rows] = await pool.query(
                `SELECT id, name, email, role, email_confirmed, createdAt 
                 FROM users ORDER BY id DESC`
            );
            return reply.send({ data: rows });
        } catch (error) {
            console.error('Erro ao listar usuários:', error);
            return reply.status(500).send({ error: 'Erro ao listar usuários' });
        }
    });

    // ========== USERS: CHANGE ROLE (promover/rebaixar) ==========
    const ALLOWED_ROLES = ['USER', 'ADMIN'];

    fastify.patch('/user/:id/role', adminGuard, async (request, reply) => {
        try {
            const { id } = request.params;
            const { role } = request.body;

            if (!ALLOWED_ROLES.includes(role)) {
                return reply.status(400).send({
                    error: `Role inválida. Use um destes: ${ALLOWED_ROLES.join(', ')}`
                });
            }

            // Impede que o admin logado rebaixe a própria conta sem querer,
            // o que poderia trancá-lo pra fora do painel.
            if (parseInt(id) === request.user.id && role !== 'ADMIN') {
                return reply.status(400).send({
                    error: 'Você não pode remover sua própria permissão de administrador'
                });
            }

            const [result] = await pool.query(
                `UPDATE users SET role = ? WHERE id = ?`,
                [role, id]
            );

            if (result.affectedRows === 0) {
                return reply.status(404).send({ error: 'Usuário não encontrado' });
            }

            return reply.send({ id, role });
        } catch (error) {
            console.error('Erro ao atualizar permissão do usuário:', error);
            return reply.status(500).send({ error: 'Erro ao atualizar permissão do usuário' });
        }
    });

    // ========== USERS: DELETE ==========
    fastify.delete('/user/:id', adminGuard, async (request, reply) => {
        try {
            const { id } = request.params;

            if (parseInt(id) === request.user.id) {
                return reply.status(400).send({ error: 'Você não pode excluir sua própria conta' });
            }

            const [result] = await pool.query(`DELETE FROM users WHERE id = ?`, [id]);

            if (result.affectedRows === 0) {
                return reply.status(404).send({ error: 'Usuário não encontrado' });
            }

            return reply.status(204).send();
        } catch (error) {
            // Se o usuário tiver pedidos associados (FK em orders.account_id), o MySQL bloqueia
            if (error.code === 'ER_ROW_IS_REFERENCED_2' || error.code === 'ER_ROW_IS_REFERENCED') {
                return reply.status(409).send({
                    error: 'Não é possível excluir: este usuário possui pedidos registrados'
                });
            }
            console.error('Erro ao excluir usuário:', error);
            return reply.status(500).send({ error: 'Erro ao excluir usuário' });
        }
    });

    // ========== COUPONS: LIST ==========
    fastify.get('/coupons', adminGuard, async (request, reply) => {
        try {
            const [rows] = await pool.query(
                `SELECT * FROM coupons ORDER BY id DESC`
            );
            return reply.send({ data: rows });
        } catch (error) {
            console.error('Erro ao listar cupons:', error);
            return reply.status(500).send({ error: 'Erro ao listar cupons' });
        }
    });

    // ========== COUPONS: CREATE ==========
    fastify.post('/coupon', adminGuard, async (request, reply) => {
        try {
            const { code, discount_percent, expires_at, usage_limit } = request.body;

            if (!code || typeof code !== 'string' || code.trim().length < 3) {
                return reply.status(400).send({ error: 'Código deve ter pelo menos 3 caracteres' });
            }
            const discount = parseFloat(discount_percent);
            if (isNaN(discount) || discount <= 0 || discount > 100) {
                return reply.status(400).send({ error: 'Desconto deve ser um número entre 1 e 100' });
            }

            const [result] = await pool.query(
                `INSERT INTO coupons (code, discount_percent, expires_at, usage_limit)
                 VALUES (?, ?, ?, ?)`,
                [
                    code.trim().toUpperCase(),
                    discount,
                    expires_at || null,
                    usage_limit ? parseInt(usage_limit) : null
                ]
            );

            return reply.status(201).send({ id: result.insertId, code: code.trim().toUpperCase() });
        } catch (error) {
            if (error.code === 'ER_DUP_ENTRY') {
                return reply.status(409).send({ error: 'Já existe um cupom com esse código' });
            }
            console.error('Erro ao criar cupom:', error);
            return reply.status(500).send({ error: 'Erro ao criar cupom' });
        }
    });

    // ========== COUPONS: UPDATE (editar ou ativar/desativar) ==========
    fastify.patch('/coupon/:id', adminGuard, async (request, reply) => {
        try {
            const { id } = request.params;
            const { code, discount_percent, active, expires_at, usage_limit } = request.body;

            const fields = [];
            const values = [];

            if (code !== undefined) {
                if (typeof code !== 'string' || code.trim().length < 3) {
                    return reply.status(400).send({ error: 'Código deve ter pelo menos 3 caracteres' });
                }
                fields.push('code = ?');
                values.push(code.trim().toUpperCase());
            }
            if (discount_percent !== undefined) {
                const discount = parseFloat(discount_percent);
                if (isNaN(discount) || discount <= 0 || discount > 100) {
                    return reply.status(400).send({ error: 'Desconto deve ser um número entre 1 e 100' });
                }
                fields.push('discount_percent = ?');
                values.push(discount);
            }
            if (active !== undefined) {
                fields.push('active = ?');
                values.push(active ? 1 : 0);
            }
            if (expires_at !== undefined) {
                fields.push('expires_at = ?');
                values.push(expires_at || null);
            }
            if (usage_limit !== undefined) {
                fields.push('usage_limit = ?');
                values.push(usage_limit ? parseInt(usage_limit) : null);
            }

            if (fields.length === 0) {
                return reply.status(400).send({ error: 'Nenhum campo para atualizar' });
            }

            const [result] = await pool.query(
                `UPDATE coupons SET ${fields.join(', ')} WHERE id = ?`,
                [...values, id]
            );

            if (result.affectedRows === 0) {
                return reply.status(404).send({ error: 'Cupom não encontrado' });
            }

            return reply.send({ id, updated: true });
        } catch (error) {
            if (error.code === 'ER_DUP_ENTRY') {
                return reply.status(409).send({ error: 'Já existe um cupom com esse código' });
            }
            console.error('Erro ao atualizar cupom:', error);
            return reply.status(500).send({ error: 'Erro ao atualizar cupom' });
        }
    });

    // ========== COUPONS: DELETE ==========
    fastify.delete('/coupon/:id', adminGuard, async (request, reply) => {
        try {
            const { id } = request.params;

            const [result] = await pool.query(`DELETE FROM coupons WHERE id = ?`, [id]);

            if (result.affectedRows === 0) {
                return reply.status(404).send({ error: 'Cupom não encontrado' });
            }

            return reply.status(204).send();
        } catch (error) {
            console.error('Erro ao excluir cupom:', error);
            return reply.status(500).send({ error: 'Erro ao excluir cupom' });
        }
    });
}

module.exports = adminRoutes;