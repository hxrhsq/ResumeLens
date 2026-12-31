FROM node:22-alpine

WORKDIR /app
COPY apps/web/package.json apps/web/package-lock.json ./
RUN npm ci

COPY apps/web/ ./

# `next build` bakes the /api/* rewrite target into the route manifest, so the
# backend URL has to be known at build time (compose passes it as a build arg).
ARG BACKEND_URL=http://backend:8000
ENV BACKEND_URL=$BACKEND_URL
RUN npm run build && chown -R node:node /app

USER node

EXPOSE 3000
CMD ["npm", "run", "start"]
