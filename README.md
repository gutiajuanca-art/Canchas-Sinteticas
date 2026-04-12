# 🏟️ Sistema de Reservas Canchas Sintéticas

MVP completo con NestJS + React + PostgreSQL + Redis + WebSockets.

---

## 📦 Stack

| Servicio | Tecnología |
|---|---|
| Backend | NestJS + Prisma + Socket.IO |
| Frontend | React + Vite + Tailwind CSS |
| Base de datos | PostgreSQL 16 |
| Cache/WS | Redis 7 |
| Proxy | Nginx |
| Contenedores | Docker + Docker Compose |

---

## 🚀 Deploy en VPS (Ubuntu 22.04)

### 1. Requisitos previos

```bash
# Instalar Docker
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker $USER
newgrp docker

# Instalar Docker Compose
sudo apt install docker-compose-plugin -y

# Verificar
docker --version
docker compose version
```

### 2. Clonar / subir proyecto al VPS

```bash
# Desde tu máquina local (WSL):
scp -r ./canchas-project usuario@IP_VPS:/home/usuario/

# En el VPS:
cd /home/usuario/canchas-project
```

### 3. Configurar variables de entorno

Editar `docker-compose.yml` y cambiar:

```yaml
# Backend environment:
JWT_SECRET: "CAMBIA_ESTO_POR_STRING_ALEATORIO_LARGO"
ADMIN_PASSWORD: "tu_password_seguro_aqui"

# Postgres:
POSTGRES_PASSWORD: "password_seguro_postgres"
DATABASE_URL: "postgresql://canchas_user:password_seguro_postgres@postgres:5432/canchas_db"
```

### 4. Configurar dominio en Nginx

Editar `nginx/conf.d/canchas.conf`:

```nginx
server_name canchas.rodosys.com;  # ← tu dominio
```

### 5. Levantar el sistema

```bash
# Primera vez (construye imágenes):
docker compose up -d --build

# Ver logs:
docker compose logs -f

# Ver logs de un servicio específico:
docker compose logs -f backend
docker compose logs -f frontend
```

### 6. Verificar que todo funciona

```bash
# Status de contenedores:
docker compose ps

# Test del backend:
curl http://localhost/api/canchas

# Test del frontend:
curl http://localhost/
```

---

## 🔧 Comandos útiles

```bash
# Reiniciar un servicio:
docker compose restart backend

# Ver logs en vivo:
docker compose logs -f --tail=50

# Detener todo:
docker compose down

# Detener y borrar datos (¡cuidado en producción!):
docker compose down -v

# Ejecutar migraciones manualmente:
docker compose exec backend npx prisma migrate deploy

# Acceder a la base de datos:
docker compose exec postgres psql -U canchas_user -d canchas_db

# Listar reservas:
# SELECT * FROM reservas ORDER BY created_at DESC LIMIT 20;

# Rebuild solo frontend:
docker compose up -d --build frontend
```

---

## 🌐 Configurar SSL con Cloudflare

### Opción A: SSL Flexible (más fácil)
1. En Cloudflare → SSL/TLS → elige **Flexible**
2. Nginx solo necesita escuchar en HTTP (puerto 80)
3. Cloudflare maneja HTTPS automáticamente

### Opción B: SSL Full con Certbot
```bash
# Instalar Certbot
sudo apt install certbot -y

# Obtener certificado (detén nginx temporalmente)
docker compose stop nginx
sudo certbot certonly --standalone -d canchas.rodosys.com

# Copiar certificados
sudo cp /etc/letsencrypt/live/canchas.rodosys.com/fullchain.pem ./nginx/ssl/
sudo cp /etc/letsencrypt/live/canchas.rodosys.com/privkey.pem ./nginx/ssl/

# Descomentar bloques SSL en nginx/conf.d/canchas.conf
# Levantar nginx de nuevo
docker compose start nginx
```

---

## 👤 Acceso al sistema

| Ruta | Descripción |
|---|---|
| `http://tudominio.com/` | App de reservas (clientes) |
| `http://tudominio.com/admin` | Panel administrador |
| `http://tudominio.com/admin/login` | Login admin |

**Credenciales admin por defecto:**
- Password: `admin123` ← ¡cambiar en producción!

---

## 💳 Flujo de reserva

```
Cliente → Selecciona cancha y fecha
       → Elige horario disponible
       → Ingresa nombre y teléfono
       → Ve número Yape del dueño
       → Paga por Yape
       → Sube captura de pantalla
       → Espera confirmación (en tiempo real)

Admin  → Ve notificación de nueva reserva
       → Revisa comprobante
       → Aprueba o rechaza
       → El horario se bloquea automáticamente para todos
```

---

## 🔒 Seguridad

- JWT con expiración 24h para admin
- Validación anti-doble-reserva en backend con query atómica
- Subida de imágenes con validación de tipo y tamaño (5MB máx)
- CORS configurado
- Headers de seguridad via Nginx

---

## 📊 Base de datos

```sql
-- Ver todas las reservas del día:
SELECT r.id, r.cliente_nombre, r.hora_inicio, r.hora_fin, r.estado, c.nombre
FROM reservas r
JOIN canchas c ON c.id = r.cancha_id
WHERE r.fecha = CURRENT_DATE
ORDER BY r.hora_inicio;

-- Reservas pendientes de validar:
SELECT * FROM reservas WHERE estado = 'validando';

-- Ingresos del mes:
SELECT SUM(monto) FROM reservas
WHERE estado = 'confirmada'
AND DATE_TRUNC('month', fecha) = DATE_TRUNC('month', CURRENT_DATE);
```

---

## 🐛 Troubleshooting

**Backend no inicia:**
```bash
docker compose logs backend
# Revisar si postgres está healthy:
docker compose ps postgres
```

**Frontend da error 404:**
```bash
docker compose logs frontend
docker compose logs nginx
```

**WebSockets no conectan:**
- Verificar que `/socket.io/` esté en nginx config
- En Cloudflare activar: Network → WebSockets → ON

**Subida de imágenes falla:**
```bash
# Verificar permisos del volumen
docker compose exec backend ls -la /app/uploads
```

---

## 📁 Estructura del proyecto

```
canchas-project/
├── docker-compose.yml
├── backend/
│   ├── Dockerfile
│   ├── entrypoint.sh
│   ├── package.json
│   ├── prisma/
│   │   ├── schema.prisma
│   │   └── migrations/
│   └── src/
│       ├── main.ts
│       ├── app.module.ts
│       ├── prisma/
│       ├── auth/
│       ├── canchas/
│       ├── reservas/
│       ├── websockets/
│       └── seed.ts
├── frontend/
│   ├── Dockerfile
│   ├── package.json
│   ├── vite.config.js
│   └── src/
│       ├── App.jsx
│       ├── pages/
│       │   ├── Home.jsx
│       │   ├── Horarios.jsx
│       │   ├── Reserva.jsx
│       │   ├── Comprobante.jsx
│       │   ├── Estado.jsx
│       │   ├── AdminLogin.jsx
│       │   └── AdminPanel.jsx
│       ├── components/
│       │   └── Layout.jsx
│       ├── hooks/
│       │   └── useSocket.js
│       └── lib/
│           └── api.js
└── nginx/
    ├── nginx.conf
    └── conf.d/
        └── canchas.conf
```
