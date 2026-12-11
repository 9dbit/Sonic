FROM node:22-alpine
WORKDIR /app
COPY maya/ ./
# Catalog initialization drops to the node UID before serving requests.
ENV PORT=8080
EXPOSE 8080
CMD ["node","server.mjs"]
