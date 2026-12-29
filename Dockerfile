FROM node:22.23.4-slim

WORKDIR /app

COPY package.json package-lock.json* ./
RUN npm install --production

ENV USERS_URL=http://users:3003 \
    PAYMENTS_URL=http://payments:3004 \
    MEDIA_URL=http://media:3005 \
    NOTIFICATIONS_URL=http://notifications:3002

COPY . .

# Default: gateway. Override CMD per service in docker-compose.
CMD ["node", "--require", "./tracing.js", "gateway.js"]
