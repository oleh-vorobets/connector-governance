FROM node:22-bookworm-slim
ARG CODEX_VERSION=0.180.0
RUN apt-get update && apt-get install -y --no-install-recommends git ca-certificates python3 curl strace procps && rm -rf /var/lib/apt/lists/*
RUN npm install -g @openai/codex@${CODEX_VERSION}
RUN useradd -m -s /bin/bash alice && mkdir -p /etc/codex
WORKDIR /lab
