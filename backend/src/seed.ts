import { PrismaClient } from '@prisma/client';
import * as bcryptjs from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding database...');

  // ─── Canchas ──────────────────────────────────────────────────────────────
  const existingCanchas = await prisma.cancha.count();
  if (existingCanchas === 0) {
    await prisma.cancha.createMany({
      data: [
        {
          nombre: 'Cancha Principal',
          descripcion: 'Cancha de grass sintético de alta calidad, iluminación LED nocturna.',
          capacidad: '10 jugadores (5 vs 5)',
          deportes: 'Fútbol, Fútbol sala',
          dimensiones: '25m x 45m',
          precio_por_hora: 60.00,
          yape_numero: '999888777',
          activa: true,
        },
        {
          nombre: 'Cancha 2',
          descripcion: 'Cancha multiusos con grass sintético y marcaciones para varios deportes.',
          capacidad: '12 jugadores (6 vs 6)',
          deportes: 'Fútbol, Voley, Básket',
          dimensiones: '20m x 40m',
          precio_por_hora: 50.00,
          yape_numero: '999888777',
          activa: true,
        },
      ],
    });
    console.log('✅ Canchas creadas');
  } else {
    console.log('ℹ️ Canchas ya existen, omitiendo');
  }

  // ─── Configuracion (upsert — nunca sobreescribir si ya existe) ────────────
  const hashedPassword = await bcryptjs.hash('100511jcac', 10);

  const configEntries = [
    {
      clave: 'admin_password',
      valor: hashedPassword,
      descripcion: 'Contraseña del administrador (bcrypt hash)',
    },
    {
      clave: 'yape_numero',
      valor: '999888777',
      descripcion: 'Número de Yape para recibir pagos',
    },
    {
      clave: 'yape_nombre',
      valor: 'Canchas Sintéticas',
      descripcion: 'Nombre del titular de Yape',
    },
    {
      clave: 'negocio_nombre',
      valor: 'Canchas Sintéticas Rodosys',
      descripcion: 'Nombre del negocio',
    },
    {
      clave: 'negocio_logo',
      valor: '',
      descripcion: 'URL del logo del negocio',
    },
    {
      clave: 'tema_activo',
      valor: 'verde',
      descripcion: 'Tema visual del sitio (verde, azul, naranja, negro, dorado, indigo)',
    },
  ];

  for (const entry of configEntries) {
    await prisma.configuracion.upsert({
      where: { clave: entry.clave },
      update: {},   // Si ya existe, no lo sobreescribimos (preserva cambios del admin)
      create: entry,
    });
  }
  console.log('✅ Configuración inicializada');
}

main()
  .catch((e) => {
    console.error('Seed error:', e);
    process.exit(0);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
