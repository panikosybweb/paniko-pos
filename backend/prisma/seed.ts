import { PrismaClient, UserRole } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  const password = await bcrypt.hash('admin123', 12);

  // ── Users ──
  const admin = await prisma.user.upsert({
    where: { email: 'admin@paniko.com' },
    update: {},
    create: {
      name: 'Admin PANIKO',
      email: 'admin@paniko.com',
      password,
      role: UserRole.ADMIN,
      pinCode: '1234',
    },
  });

  await prisma.user.upsert({
    where: { email: 'cajero@paniko.com' },
    update: {},
    create: {
      name: 'Cajero Principal',
      email: 'cajero@paniko.com',
      password,
      role: UserRole.CASHIER,
      pinCode: '2345',
    },
  });

  await prisma.user.upsert({
    where: { email: 'cocina@paniko.com' },
    update: {},
    create: {
      name: 'Cocina PANIKO',
      email: 'cocina@paniko.com',
      password,
      role: UserRole.KITCHEN,
      pinCode: '3456',
    },
  });

  // ── Categories ──
  const cats: Record<string, string> = {};
  const categoryData = [
    { name: 'Sandwiches', slug: 'sandwiches', sortOrder: 1 },
    { name: 'Fries Panink', slug: 'fries-panink', sortOrder: 2 },
    { name: 'Boneless', slug: 'boneless', sortOrder: 3 },
    { name: 'Entradas', slug: 'entradas', sortOrder: 4 },
    { name: 'Postres', slug: 'postres', sortOrder: 5 },
    { name: 'Bebidas', slug: 'bebidas', sortOrder: 6 },
    { name: 'Combos', slug: 'combos', sortOrder: 7 },
  ];

  for (const c of categoryData) {
    const created = await prisma.category.upsert({
      where: { slug: c.slug },
      update: {},
      create: c,
    });
    cats[c.slug] = created.id;
  }

  // ── SANDWICHES ──
  const sandwiches = [
    { name: 'PANIKO V-KA', price: 24900, description: 'Milanesa de pollo en salsa vodka con queso fundido y rúgula.' },
    { name: 'PANIKO MEATBALL', price: 26800, description: 'Tres albóndigas en salsa brutal, queso derretido y pan ciabatta.' },
    { name: 'CUBANIK', price: 31500, description: 'Cerdo de cocción lenta durante 8 horas, mozzarella, trozos de costilla ahumada, jamón, pepinillos y mostaza.' },
    { name: 'ROASTEEK', price: 32500, description: 'Roast beef caliente cortado finamente, cheddar cremoso, vegetales frescos y salsa de la casa.' },
    { name: 'PARRIK', price: 34000, description: 'Lomo fino a la parrilla, mayochimichurri, queso fundido y vegetales frescos.' },
  ];

  for (const s of sandwiches) {
    const slug = s.name.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
    const existing = await prisma.product.findFirst({ where: { name: s.name } });
    if (!existing) {
      await prisma.product.create({
        data: {
          name: s.name,
          description: s.description,
          price: s.price,
          cost: Math.round(s.price * 0.5),
          categoryId: cats['sandwiches'],
        },
      });
    }
  }

  // ── FRIES PANINK ──
  const fries = [
    { name: 'MEATBALL FRIES', price: 22900, description: '300gr de papa francesa, albóndigas, mozzarella y salsa brutal.' },
    { name: 'V-KA FRIES', price: 22900, description: '300gr de papa francesa, trozos de milanesa de pollo en salsa vodka, mozzarella y aderezo de la casa.' },
    { name: 'CUBANIK FRIES', price: 24500, description: '300gr de papa francesa, cerdo mechado, trozos de costilla, pepinillos y mozzarella.' },
  ];

  for (const f of fries) {
    const existing = await prisma.product.findFirst({ where: { name: f.name } });
    if (!existing) {
      await prisma.product.create({
        data: {
          name: f.name,
          description: f.description,
          price: f.price,
          cost: Math.round(f.price * 0.5),
          categoryId: cats['fries-panink'],
        },
      });
    }
  }

  // ── BONELESS ──
  const salsaExtras = [
    { name: 'Salsa Mostaza de uchuva', price: 0 },
    { name: 'Salsa Miel mostaza', price: 0 },
    { name: 'Salsa Maracuyá dulce', price: 0 },
    { name: 'Salsa BBQ Panik', price: 0 },
    { name: 'Salsa Lemon Pepper', price: 0 },
    { name: 'Salsa Búfalo', price: 0 },
    { name: 'Salsa Red Paniko', price: 0 },
  ];

  const aderezoExtras = [
    { name: 'Aderezo Ranch', price: 0 },
    { name: 'Aderezo Ranch tocineta', price: 0 },
    { name: 'Aderezo Favorita Panik', price: 0 },
    { name: 'Aderezo Cheddar', price: 0 },
  ];

  const bonelessPaidExtras = [
    { name: 'Dipper tamaño max', price: 11000 },
    { name: 'Aderezo extra', price: 4000 },
    { name: 'Paniko Fries 150gr', price: 5000 },
  ];

  const bonelessPersonalExtraIds: string[] = [];
  const bonelessDobleExtraIds: string[] = [];

  // PERSONAL
  let existingPersonal = await prisma.product.findFirst({ where: { name: 'BONELESS PERSONAL' } });
  if (!existingPersonal) {
    existingPersonal = await prisma.product.create({
      data: {
        name: 'BONELESS PERSONAL',
        description: '200gr de boneless y 150gr de papa francesa bañados en salsa.',
        price: 26900,
        cost: 13450,
        categoryId: cats['boneless'],
      },
    });
  } else {
    await prisma.productExtra.deleteMany({ where: { productId: existingPersonal.id } });
  }

  // Create extras for PERSONAL (salsas + aderezos + paid)
  for (const e of [...salsaExtras, ...aderezoExtras, ...bonelessPaidExtras]) {
    const created = await prisma.productExtra.create({
      data: { name: e.name, price: e.price, productId: existingPersonal.id },
    });
    bonelessPersonalExtraIds.push(created.id);
  }

  // DOBLE
  let existingDoble = await prisma.product.findFirst({ where: { name: 'BONELESS DOBLE' } });
  if (!existingDoble) {
    existingDoble = await prisma.product.create({
      data: {
        name: 'BONELESS DOBLE',
        description: '450gr de boneless y 150gr de papa francesa bañados en salsa.',
        price: 45500,
        cost: 22750,
        categoryId: cats['boneless'],
      },
    });
  } else {
    await prisma.productExtra.deleteMany({ where: { productId: existingDoble.id } });
  }

  for (const e of [...salsaExtras, ...aderezoExtras, ...bonelessPaidExtras]) {
    const created = await prisma.productExtra.create({
      data: { name: e.name, price: e.price, productId: existingDoble.id },
    });
    bonelessDobleExtraIds.push(created.id);
  }

  // ── ENTRADAS ──
  const entradas = [
    { name: 'BITES DE JALAPEÑO (6)', price: 12000, description: 'Jalapeños apanados.' },
    { name: 'AROS DE CEBOLLA APANADA (8)', price: 12000, description: 'Aros de cebolla apanados.' },
    { name: 'DEDITOS DE MOZARELLA (4)', price: 12000, description: 'Dedos de mozzarella apanados.' },
  ];

  for (const e of entradas) {
    const existing = await prisma.product.findFirst({ where: { name: e.name } });
    if (!existing) {
      await prisma.product.create({
        data: {
          name: e.name,
          description: e.description,
          price: e.price,
          cost: Math.round(e.price * 0.5),
          categoryId: cats['entradas'],
        },
      });
    }
  }

  // ── POSTRES ──
  const churros = await prisma.product.findFirst({ where: { name: 'CHURROS' } });
  if (!churros) {
    const created = await prisma.product.create({
      data: {
        name: 'CHURROS',
        description: 'Churros acompañados de chocolate o arequipe.',
        price: 11000,
        cost: 5500,
        categoryId: cats['postres'],
      },
    });

    await prisma.productVariant.createMany({
      data: [
        { name: 'Chocolate', price: 11000, productId: created.id },
        { name: 'Arequipe', price: 11000, productId: created.id },
      ],
    });
  }

  // ── BEBIDAS ──
  const bebidas = [
    { name: 'TORONIKA', price: 9500, description: 'Soda de toronja fresca con limón, óleo de chile morita y escarcha de sal de Jamaica.' },
    { name: 'MARACUYANIK', price: 9500, description: 'Soda de maracuyá natural con hierbabuena macerada.' },
    { name: 'PIÑA SPICY', price: 9500, description: 'Soda de piña especiada con jalapeño, semillas de cilantro y limón.' },
    { name: 'LIMONADA DE JAMAICA', price: 5500, description: null },
    { name: 'COCACOLA 350ml', price: 5500, description: null },
    { name: 'JUGOS NATURALES', price: 7000, description: null },
    { name: 'REFILL', price: 9000, description: 'Refill de limonada.' },
  ];

  for (const b of bebidas) {
    const existing = await prisma.product.findFirst({ where: { name: b.name } });
    if (!existing) {
      await prisma.product.create({
        data: {
          name: b.name,
          description: b.description,
          price: b.price,
          cost: Math.round(b.price * 0.5),
          categoryId: cats['bebidas'],
        },
      });
    }
  }

  // ── COMBO UPSEL ──
  // Create a "HAZLO COMBO" product in Combos category
  const comboSandwich = await prisma.product.findFirst({ where: { name: 'HAZLO COMBO' } });
  if (!comboSandwich) {
    await prisma.product.create({
      data: {
        name: 'HAZLO COMBO',
        description: 'Agrega papas francesas + Limonada refill o Coca Cola mini a cualquier sandwich.',
        price: 8000,
        cost: 3000,
        categoryId: cats['combos'],
      },
    });
  }

  const comboBoneless = await prisma.product.findFirst({ where: { name: 'COMBO BONELESS' } });
  if (!comboBoneless) {
    await prisma.product.create({
      data: {
        name: 'COMBO BONELESS',
        description: 'Agrega papas francesas + Limonada refill o Coca Cola mini a cualquier Boneless.',
        price: 8000,
        cost: 3000,
        categoryId: cats['combos'],
      },
    });
  }

  // ── TABLES ──
  await prisma.table.deleteMany();
  const tableLayout = [
    { number: 1, capacity: 4, x: 0, y: 0, shape: 'rectangle' },
    { number: 2, capacity: 4, x: 0, y: 0, shape: 'rectangle' },
    { number: 3, capacity: 4, x: 0, y: 0, shape: 'rectangle' },
    { number: 101, capacity: 6, x: 0, y: 0, shape: 'rectangle' },
  ];

  for (const t of tableLayout) {
    await prisma.table.create({ data: t });
  }
  console.log(`   Created ${tableLayout.length} mesas`);

  // ── INVENTORY (vacío — el usuario lo carga manual desde la UI) ──
  await prisma.ingredient.deleteMany();
  console.log(`   Inventario vacio — listo para carga manual`);

  console.log('✅ Seed completed successfully');
  console.log(`   Admin: admin@paniko.com / admin123`);
  console.log(`   Cashier PIN: 2345`);
  console.log(`   Kitchen PIN: 3456`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
