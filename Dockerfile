FROM node:22-alpine
WORKDIR /app
COPY server.js index.html sw.js manifest.webmanifest ./
COPY icons ./icons
ENV PORT=8080 DATA_DIR=/data
EXPOSE 8080
CMD ["node", "server.js"]
