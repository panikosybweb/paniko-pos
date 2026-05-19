import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../../common/utils/prisma';
import { asyncHandler } from '../../common/utils/asyncHandler';
import { authenticate } from '../../common/middleware/auth';
import { AppError } from '../../common/errors/AppError';
import { checkAndEmitStockAlert } from '../../common/utils/stockAlerts';
import { audit } from '../../common/utils/audit';

const router = Router();
router.use(authenticate);

// === INGREDIENT CATEGORIES ===
router.get('/categories', asyncHandler(async (_req: Request, res: Response) => {
  const categories = await prisma.ingredientCategory.findMany({
    where: { active: true },
    include: { _count: { select: { ingredients: true } } },
    orderBy: { sortOrder: 'asc' },
  });
  res.json({ success: true, data: categories });
}));

router.post('/categories', asyncHandler(async (req: Request, res: Response) => {
  const data = z.object({
    name: z.string().min(1),
    slug: z.string().min(1),
    color: z.string().optional(),
    sortOrder: z.number().int().default(0),
  }).parse(req.body);

  const category = await prisma.ingredientCategory.create({ data });
  res.status(201).json({ success: true, data: category });
}));

router.put('/categories/:id', asyncHandler(async (req: Request, res: Response) => {
  const data = z.object({
    name: z.string().min(1).optional(),
    slug: z.string().min(1).optional(),
    color: z.string().optional(),
    sortOrder: z.number().int().optional(),
    active: z.boolean().optional(),
  }).parse(req.body);

  const category = await prisma.ingredientCategory.update({ where: { id: req.params.id }, data });
  res.json({ success: true, data: category });
}));

// === SUPPLIERS ===
router.get('/suppliers', asyncHandler(async (_req: Request, res: Response) => {
  const suppliers = await prisma.supplier.findMany({
    where: { active: true },
    include: { _count: { select: { ingredients: true } } },
    orderBy: { name: 'asc' },
  });
  res.json({ success: true, data: suppliers });
}));

router.post('/suppliers', asyncHandler(async (req: Request, res: Response) => {
  const data = z.object({
    name: z.string().min(1),
    phone: z.string().optional(),
    email: z.string().optional(),
    address: z.string().optional(),
  }).parse(req.body);

  const supplier = await prisma.supplier.create({ data });
  res.status(201).json({ success: true, data: supplier });
}));

router.put('/suppliers/:id', asyncHandler(async (req: Request, res: Response) => {
  const data = z.object({
    name: z.string().min(1).optional(),
    phone: z.string().optional(),
    email: z.string().optional(),
    address: z.string().optional(),
    active: z.boolean().optional(),
  }).parse(req.body);

  const supplier = await prisma.supplier.update({ where: { id: req.params.id }, data });
  res.json({ success: true, data: supplier });
}));

// === INGREDIENTS ===
router.get('/', asyncHandler(async (req: Request, res: Response) => {
  const { categoryId, supplierId, search, status } = req.query;
  const where: any = { active: true };
  if (categoryId) where.categoryId = categoryId;
  if (supplierId) where.supplierId = supplierId;
  if (search) where.name = { contains: search as string, mode: 'insensitive' };

  const ingredients = await prisma.ingredient.findMany({
    where,
    include: {
      category: true,
      supplier: true,
      _count: { select: { products: true } },
      movements: { orderBy: { createdAt: 'desc' }, take: 3 },
    },
    orderBy: { name: 'asc' },
  });

  let withStatus = ingredients;
  if (status === 'low') withStatus = ingredients.filter(i => i.stock <= i.minStock);
  else if (status === 'out') withStatus = ingredients.filter(i => i.stock === 0);
  else if (status === 'good') withStatus = ingredients.filter(i => i.stock > i.minStock);

  res.json({ success: true, data: withStatus });
}));

router.get('/all', asyncHandler(async (_req: Request, res: Response) => {
  const ingredients = await prisma.ingredient.findMany({
    include: { category: true, supplier: true, _count: { select: { products: true } } },
    orderBy: { name: 'asc' },
  });
  res.json({ success: true, data: ingredients });
}));

router.get('/alerts', asyncHandler(async (_req: Request, res: Response) => {
  const ingredients = await prisma.ingredient.findMany({
    where: { active: true, stock: { lte: prisma.ingredient.fields.minStock } },
    orderBy: { stock: 'asc' },
  });
  res.json({ success: true, data: ingredients });
}));

router.get('/summary', asyncHandler(async (_req: Request, res: Response) => {
  const [ingredients, alertsData] = await Promise.all([
    prisma.ingredient.findMany({ where: { active: true } }),
    prisma.ingredient.findMany({
      where: { active: true, stock: { lte: prisma.ingredient.fields.minStock } },
    }),
  ]);

  const totalValue = ingredients.reduce((s, i) => s + i.stock * i.cost, 0);
  const lowStock = alertsData.filter(i => i.stock > 0).length;
  const outOfStock = ingredients.filter(i => i.stock === 0).length;
  const goodStock = ingredients.filter(i => i.stock > i.minStock).length;

  res.json({
    success: true,
    data: {
      totalIngredients: ingredients.length,
      totalValue,
      lowStock,
      outOfStock,
      goodStock,
      alerts: alertsData,
    },
  });
}));

router.post('/', asyncHandler(async (req: Request, res: Response) => {
  const data = z.object({
    name: z.string().min(1),
    stock: z.number().min(0).default(0),
    minStock: z.number().min(0).default(0),
    unit: z.string().default('units'),
    cost: z.number().min(0).default(0),
    supplierId: z.string().optional(),
    categoryId: z.string().optional(),
  }).parse(req.body);

  const ingredient = await prisma.ingredient.create({ data });
  res.status(201).json({ success: true, data: ingredient });
}));

router.put('/:id', asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const data = z.object({
    name: z.string().min(1).optional(),
    stock: z.number().min(0).optional(),
    minStock: z.number().min(0).optional(),
    unit: z.string().optional(),
    cost: z.number().min(0).optional(),
    supplierId: z.string().optional().nullable(),
    categoryId: z.string().optional().nullable(),
    active: z.boolean().optional(),
  }).parse(req.body);

  const ingredient = await prisma.ingredient.update({ where: { id }, data });
  res.json({ success: true, data: ingredient });
}));

// === STOCK MOVEMENTS ===
router.post('/:id/movements', asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const data = z.object({
    type: z.enum(['IN', 'OUT', 'ADJUSTMENT', 'PURCHASE', 'LOSS', 'CORRECTION']),
    quantity: z.number().positive('La cantidad debe ser positiva'),
    description: z.string().optional(),
  }).parse(req.body);

  const [updated, movement] = await prisma.$transaction(async (tx) => {
    const ingredient = await tx.ingredient.findUnique({ where: { id } });
    if (!ingredient) throw new AppError('Ingrediente no encontrado', 404);

    const previousStock = ingredient.stock;
    let newStock = previousStock;
    switch (data.type) {
      case 'IN': case 'PURCHASE': newStock = previousStock + data.quantity; break;
      case 'OUT': case 'LOSS': newStock = Math.max(0, previousStock - data.quantity); break;
      case 'ADJUSTMENT': case 'CORRECTION': newStock = data.quantity; break;
    }

    const upd = await tx.ingredient.update({ where: { id }, data: { stock: newStock } });
    const mov = await tx.inventoryMovement.create({
      data: {
        type: data.type, quantity: data.quantity,
        previousStock, newStock,
        description: data.description, ingredientId: id, userId: req.user!.userId,
      },
    });

    await checkAndEmitStockAlert(id, newStock, previousStock, tx);
    return [upd, mov];
  });

  await audit({
    action: 'STOCK_MOVEMENT',
    userId: req.user!.userId,
    details: `${data.type} de ${data.quantity} ${updated.unit} en "${updated.name}" — stock: ${movement.previousStock} -> ${movement.newStock}`,
    entity: 'ingredient',
    entityId: id,
    metadata: { type: data.type, quantity: data.quantity, previousStock: movement.previousStock, newStock: movement.newStock, description: data.description },
    req,
  });

  res.json({ success: true, data: { ingredient: updated, movement } });
}));

router.get('/movements', asyncHandler(async (req: Request, res: Response) => {
  const { ingredientId, type, limit = 100 } = req.query;
  const where: any = {};
  if (ingredientId) where.ingredientId = ingredientId;
  if (type) where.type = type;

  const movements = await prisma.inventoryMovement.findMany({
    where,
    include: {
      ingredient: true,
      user: { select: { id: true, name: true } },
    },
    orderBy: { createdAt: 'desc' },
    take: parseInt(limit as string),
  });
  res.json({ success: true, data: movements });
}));

// === RECIPES (product-ingredient connections) ===
router.get('/:id/recipes', asyncHandler(async (req: Request, res: Response) => {
  const recipes = await prisma.recipe.findMany({
    where: { ingredientId: req.params.id },
    include: { product: { select: { id: true, name: true } } },
  });
  res.json({ success: true, data: recipes });
}));

// === ALERTS ===
router.get('/alerts/all', asyncHandler(async (_req: Request, res: Response) => {
  const alerts = await prisma.inventoryAlert.findMany({
    where: { acknowledged: false },
    include: { ingredient: true },
    orderBy: { createdAt: 'desc' },
  });
  res.json({ success: true, data: alerts });
}));

router.put('/alerts/:id/acknowledge', asyncHandler(async (req: Request, res: Response) => {
  const alert = await prisma.inventoryAlert.update({
    where: { id: req.params.id },
    data: { acknowledged: true, acknowledgedBy: req.user!.userId, acknowledgedAt: new Date() },
  });
  res.json({ success: true, data: alert });
}));

router.put('/alerts/acknowledge-all', asyncHandler(async (req: Request, res: Response) => {
  const alerts = await prisma.inventoryAlert.updateMany({
    where: { acknowledged: false },
    data: { acknowledged: true, acknowledgedBy: req.user!.userId, acknowledgedAt: new Date() },
  });
  res.json({ success: true, data: { count: alerts.count } });
}));

router.get('/alerts/live', asyncHandler(async (_req: Request, res: Response) => {
  const alerts = await prisma.inventoryAlert.findMany({
    where: { acknowledged: false },
    include: { ingredient: { select: { id: true, name: true, stock: true, minStock: true, unit: true } } },
    orderBy: { createdAt: 'desc' },
    take: 50,
  });
  res.json({ success: true, data: alerts });
}));

export default router;