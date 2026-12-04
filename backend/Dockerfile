# syntax=docker/dockerfile:1
FROM --platform=$BUILDPLATFORM golang:1.26-alpine AS builder
ARG GOPROXY=https://proxy.golang.org,direct
ARG TARGETOS=linux
ARG TARGETARCH=amd64
ENV GOPROXY=${GOPROXY} \
    GOTOOLCHAIN=auto
WORKDIR /src

COPY backend/go.mod backend/go.sum ./
RUN go mod download

COPY backend/ ./
RUN CGO_ENABLED=0 GOOS=${TARGETOS} GOARCH=${TARGETARCH} go build -trimpath -ldflags="-s -w" -o /out/playdock-server ./cmd/server

FROM alpine:3.21
RUN apk add --no-cache ca-certificates tzdata wget
WORKDIR /app

COPY --from=builder /out/playdock-server /app/playdock-server
COPY assets /app/assets
RUN mkdir -p /app/data/uploads/games /app/data/uploads/covers

ENV API_PORT=8090
ENV SANDBOX_PORT=8091
ENV DATA_DIR=/app/data
ENV BUILTIN_ASSETS_DIR=/app/assets

EXPOSE 8090 8091
HEALTHCHECK --interval=10s --timeout=4s --retries=5 CMD wget -qO- http://127.0.0.1:8090/api/health >/dev/null || exit 1
CMD ["/app/playdock-server"]
