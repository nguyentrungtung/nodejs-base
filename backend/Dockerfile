# Build stage
FROM node:20-alpine AS builder

WORKDIR /app

# Copy workspace root files
COPY package.json ./
COPY backend/package.json ./backend/

# Install dependencies
RUN npm ci --workspace=backend --ignore-scripts

# Copy backend source
COPY backend/ ./backend/

# Generate Prisma client
RUN cd backend && npx prisma generate

# Build TypeScript
RUN cd backend && npm run build

# Runtime stage
FROM node:20-alpine AS runtime

RUN apk add --no-cache dumb-init

WORKDIR /app

ENV NODE_ENV=production

# Copy workspace root for npm workspace resolution
COPY package.json ./

# Copy backend package
COPY backend/package.json ./backend/

# Install production dependencies only
RUN npm ci --workspace=backend --omit=dev --ignore-scripts

# Copy built files
COPY --from=builder /app/backend/dist ./backend/dist
COPY --from=builder /app/backend/node_modules/.prisma ./backend/node_modules/.prisma

USER node

EXPOSE 3000

CMD ["dumb-init", "node", "backend/dist/server.js"]
