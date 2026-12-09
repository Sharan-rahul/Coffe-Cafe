const { z } = require('zod');

const customerSchema = z.object({
  full_name: z.string().trim().min(1).max(120),
  email: z.string().trim().email().max(254),
  phone: z.string().trim().min(1).max(40).optional().or(z.literal('')),
  address: z.string().trim().max(500).optional().or(z.literal(''))
});

const productSchema = z.object({
  slug: z.string().trim().min(1).max(80).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  product_name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(1000).default(''),
  category: z.string().trim().min(1).max(80),
  price: z.number().finite().min(0).max(100000),
  image_url: z.string().trim().url().max(2000).or(z.literal('')).default(''),
  available: z.boolean().default(true)
});

const productUpdateSchema = productSchema.partial().refine(value => Object.keys(value).length > 0);

const orderSchema = z.object({
  customer: customerSchema,
  items: z.array(z.object({
    product_id: z.union([z.string().trim().min(1), z.number().int().positive()]),
    quantity: z.number().int().min(1).max(100)
  })).min(1).max(50),
  payment_method: z.literal('cash'),
  special_instructions: z.string().trim().max(1000).optional().default('')
});

const loginSchema = z.object({
  username: z.string().trim().min(1).max(80),
  password: z.string().min(1).max(200)
});

const statusSchema = z.object({
  status: z.enum(['Pending', 'Confirmed', 'Preparing', 'Ready', 'Completed', 'Cancelled'])
});

module.exports = {
  customerSchema,
  productSchema,
  productUpdateSchema,
  orderSchema,
  loginSchema,
  statusSchema
};
