# podman build --build-arg VERSION=0.1.0 -t simple-darts:0.1.0 .

FROM docker.io/nginxinc/nginx-unprivileged:1.30.6-alpine-slim
USER root
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY public /usr/share/nginx/html
# The version names the offline cache, so phones pick up a new release (sw.js).
ARG VERSION=dev
RUN sed -i "s/^const VERSION = 'dev'/const VERSION = '${VERSION}'/" /usr/share/nginx/html/sw.js
USER 101
EXPOSE 8080
