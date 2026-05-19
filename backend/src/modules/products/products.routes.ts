import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../../common/utils/prisma';
import { asyncHandler } from '../../common/utils/asyncHandler';
import { authenticate } from '../../common/middleware/auth';
import { AppError } from '../../common/errors/AppError';

const router = Router();
router.use(authenticate);

router.get('/', asyncHandler(async (req: Request, res: Response) => {
  const { categoryId, search, active } = req.query;
  const where: any = {};
  if (categoryId) where.categoryId = categoryId;
  if (search) where.name = { contains: search as string, mode: 'insensitive' };
  if (active !== undefined) where.active = active === 'true';

  const products = await prisma.product.findMany({
    where,
    include: {
      category: true,
      variants: { where: { active: true } },
      extras: { where: { active: true } },
      recipes: { where: { active: true }, include: { ingredient: true } },
    },
    orderBy: { name: 'asc' },
  });
  res.json({ success: true, data: products });
}));

router.get('/:id', asyncHandler(async (req: Request, res: Response) => {
  const product = await prisma.product.findUnique({
    where: { id: req.params.id },
    include: {
      category: true,
      variants: { where: { active: true } },
      extras: { where: { active: true } },
      recipes: { where: { active: true }, include: { ingredient: true } },
    },
  });
  if (!product) throw new AppError('Producto no encontrado', 404);
  res.json({ success: true, data: product });
}));

router.post('/', asyncHandler(async (req: Request, res: Response) => {
  const data = z.object({
    name: z.string().min(1),
    description: z.string().optional(),
    price: z.number().positive(),
    cost: z.number().min(0).default(0),
    image: z.string().optional(),
    categoryId: z.string(),
    variants: z.array(z.object({ name: z.string(), price: z.number() })).optional(),
    extras: z.array(z.object({ name: z.string(), price: z.number().default(0) })).optional(),
    recipes: z.array(z.object({ ingredientId: z.string(), quantity: z.number().positive(), unit: z.string().default('units') })).optional(),
  }).parse(req.body);

  const product = await prisma.product.create({
    data: {
      name: data.name,
      description: data.description,
      price: data.price,
      cost: data.cost,
      image: data.image,
      categoryId: data.categoryId,
      variants: data.variants ? { create: data.variants } : undefined,
      extras: data.extras ? { create: data.extras } : undefined,
      recipes: data.recipes ? { create: data.recipes } : undefined,
    },
    include: { variants: true, extras: true, recipes: { include: { ingredient: true } }, category: true },
  });
  res.status(201).json({ success: true, data: product });
}));

router.put('/:id', asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const data = z.object({
    name: z.string().min(1).optional(),
    description: z.string().optional().nullable(),
    price: z.number().positive().optional(),
    cost: z.number().min(0).optional(),
    image: z.string().optional().nullable(),
    categoryId: z.string().optional(),
    isAvailable: z.boolean().optional(),
    active: z.boolean().optional(),
  }).parse(req.body);

  const product = await prisma.product.update({ where: { id }, data });
  res.json({ success: true, data: product });
}));

router.delete('/:id', asyncHandler(async (req: Request, res: Response) => {
  await prisma.product.update({ where: { id: req.params.id }, data: { active: false } });
  res.json({ success: true, data: null });
}));

// === RECIPES ===
router.post('/:id/recipes', asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params as { id: string };
  const data = z.object({
    ingredientId: z.string(),
    quantity: z.number().positive(),
    unit: z.string().default('units'),
  }).parse(req.body);

  const existing = await prisma.recipe.findFirst({
    where: { productId: id, ingredientId: data.ingredientId },
  });
  if (existing) throw new AppError('Este ingrediente ya está en la receta', 400);

  const recipe = await prisma.recipe.create({
    data: { productId: id, ...data },
    include: { ingredient: true },
  });
  res.status(201).json({ success: true, data: recipe });
}));

router.put('/:id/recipes/:recipeId', asyncHandler(async (req: Request, res: Response) => {
  const data = z.object({
    quantity: z.number().positive().optional(),
    unit: z.string().optional(),
    active: z.boolean().optional(),
  }).parse(req.body);

  const recipe = await prisma.recipe.update({ where: { id: req.params.recipeId }, data });
  res.json({ success: true, data: recipe });
}));

router.delete('/:id/recipes/:recipeId', asyncHandler(async (req: Request, res: Response) => {
  await prisma.recipe.update({
    where: { id: req.params.recipeId },
    data: { active: false },
  });
  res.json({ success: true, data: null });
}));

// Check recipe availability (products that would be affected by running out of an ingredient)
router.get('/recipes/check-availability', asyncHandler(async (req: Request, res: Response) => {
  const affected = await prisma.recipe.findMany({
    where: { active: true },
    include: { ingredient: true, product: { select: { id: true, name: true, isAvailable: true } } },
  });

  const unavailable = affected
    .filter(r => r.ingredient.stock < r.quantity)
    .map(r => ({
      productId: r.product.id,
      productName: r.product.name,
      ingredientId: r.ingredient.id,
      ingredientName: r.ingredient.name,
      required: r.quantity,
      available: r.ingredient.stock,
      deficit: r.quantity - r.ingredient.stock,
    }));

  res.json({ success: true, data: unavailable });
}));

// Variants
router.post('/:id/variants', asyncHandler(async (req: Request, res: Response) => {
  const data = z.object({ name: z.string(), price: z.number() }).parse(req.body);
  const variant = await prisma.productVariant.create({
    data: { ...data, productId: req.params.id },
  });
  res.status(201).json({ success: true, data: variant });
}));

router.put('/variants/:id', asyncHandler(async (req: Request, res: Response) => {
  const data = z.object({ name: z.string().optional(), price: z.number().optional(), active: z.boolean().optional() }).parse(req.body);
  const variant = await prisma.productVariant.update({ where: { id: req.params.id }, data });
  res.json({ success: true, data: variant });
}));

// Extras
router.post('/:id/extras', asyncHandler(async (req: Request, res: Response) => {
  const data = z.object({ name: z.string(), price: z.number().default(0) }).parse(req.body);
  const extra = await prisma.productExtra.create({
    data: { ...data, productId: req.params.id },
  });
  res.status(201).json({ success: true, data: extra });
}));

router.put('/extras/:id', asyncHandler(async (req: Request, res: Response) => {
  const data = z.object({ name: z.string().optional(), price: z.number().optional(), active: z.boolean().optional() }).parse(req.body);
  const extra = await prisma.productExtra.update({ where: { id: req.params.id }, data });
  res.json({ success: true, data: extra });
}));

export default router;