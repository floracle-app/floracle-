FROM node:22-bullseye

# Expo SDK 57 requires Node 22.13.x or newer (per docs.expo.dev/versions/v57.0.0/),
# not the Node 20 used in the ../Dockerfile template this was based on.

WORKDIR /app

# No COPY of package.json here on purpose: app source is bind-mounted at
# runtime via compose.deploy.yml, not baked into the image. This keeps
# rebuilds fast and lets you edit code on the host with live reload.

EXPOSE 8081

CMD ["sh", "-c", "npm install && npx expo start --web --port 8081"]
