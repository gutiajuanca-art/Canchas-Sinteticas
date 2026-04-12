FROM node:20-alpine AS builder

WORKDIR /app

# Install OpenSSL so Prisma can generate query engine binaries
RUN apk add --no-cache openssl openssl-dev

COPY package*.json ./
COPY prisma ./prisma/

RUN npm install

COPY . .

RUN npx prisma generate
RUN npm run build

# Production stage
FROM node:20-alpine AS production

WORKDIR /app

# dumb-init for proper signal handling; openssl required by Prisma at runtime
RUN apk add --no-cache dumb-init openssl

COPY package*.json ./
RUN npm install --omit=dev

COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=builder /app/node_modules/@prisma ./node_modules/@prisma
COPY prisma ./prisma/

RUN mkdir -p /app/uploads

EXPOSE 3000

COPY entrypoint.sh ./
RUN chmod +x entrypoint.sh

ENTRYPOINT ["dumb-init", "--"]
CMD ["./entrypoint.sh"]
