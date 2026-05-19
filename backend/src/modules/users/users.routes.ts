import { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../../common/utils/prisma';
import { asyncHandler } from '../../common/utils/asyncHandler';
import { authenticate, authorize } from '../../common/middleware/auth';
import { AppError } from '../../common/errors/AppError';
import { UserRole } from '../../common/utils/enums';

const router = Router();

const createUserSchema = z.object({
  name: z.string().min(1),
  email: z.string().email(),
  password: z.string().min(6),
  role: z.nativeEnum(UserRole),
  pinCode: z.string().length(4).optional(),
});

router.use(authenticate);
router.use(authorize(UserRole.ADMIN));

router.get('/', asyncHandler(async (_req: Request, res: Response) => {
  const users = await prisma.user.findMany({
    select: { id: true, name: true, email: true, role: true, active: true, createdAt: true },
    orderBy: { createdAt: 'desc' },
  });
  res.json({ success: true, data: users });
}));

router.post('/', asyncHandler(async (req: Request, res: Response) => {
  const data = createUserSchema.parse(req.body);
  const exists = await prisma.user.findUnique({ where: { email: data.email } });
  if (exists) throw new AppError('Email already in use', 409);

  const hashedPassword = await bcrypt.hash(data.password, 12);
  const user = await prisma.user.create({
    data: { ...data, password: hashedPassword },
    select: { id: true, name: true, email: true, role: true, active: true },
  });

  res.status(201).json({ success: true, data: user });
}));

router.put('/:id', asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const data = z.object({
    name: z.string().min(1).optional(),
    email: z.string().email().optional(),
    password: z.string().min(6).optional(),
    role: z.nativeEnum(UserRole).optional(),
    pinCode: z.string().length(4).optional().nullable(),
    active: z.boolean().optional(),
  }).parse(req.body);

  const updateData: any = { ...data };
  if (data.password) {
    updateData.password = await bcrypt.hash(data.password, 12);
  }

  const user = await prisma.user.update({
    where: { id },
    data: updateData,
    select: { id: true, name: true, email: true, role: true, active: true },
  });

  res.json({ success: true, data: user });
}));

router.delete('/:id', asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  await prisma.user.update({ where: { id }, data: { active: false } });
  res.json({ success: true, data: null });
}));

export default router;
