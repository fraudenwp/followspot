# The website. The library itself is on npm.
FROM node:24-alpine AS build
WORKDIR /app
RUN npm install -g pnpm@12
COPY . .
RUN pnpm install --frozen-lockfile --filter followspot --filter site
RUN pnpm build && pnpm --filter site build

FROM nginx:alpine
# Relative redirects, since https ends at the proxy in front of this.
RUN printf 'absolute_redirect off;\ncharset utf-8;\ntypes { text/plain md; }\ngzip on;\ngzip_types text/plain text/css text/javascript application/javascript image/svg+xml;\n' > /etc/nginx/conf.d/site.conf
COPY --from=build /app/site/dist /usr/share/nginx/html
