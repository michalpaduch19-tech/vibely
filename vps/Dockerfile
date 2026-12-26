FROM node:22-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build

ENV NODE_ENV=production
ENV PORT=3000
ENV BACKEND_PROVIDER=vps
ENV UPLOADS_DIR=/var/lib/vibely/uploads

RUN mkdir -p /var/lib/vibely/uploads

EXPOSE 3000

CMD ["npx", "tsx", "server.ts"]
