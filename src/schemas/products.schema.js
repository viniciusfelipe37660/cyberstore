const { z } = require('zod');

const createProductSchema = z.object({
    title: z.string().min(3).max(150),
    description: z.string().min(10),
    price: z.number().positive(),
    category_id: z.number().int().positive(),
    image_url: z.string().url().optional(),
    stock: z.number().int().nonnegative().optional().default(0)
});

// no update, todos os campos são opcionais
const updateProductSchema = createProductSchema.partial();

module.exports = { createProductSchema, updateProductSchema };