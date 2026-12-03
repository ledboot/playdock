FROM golang:1.26-alpine AS builder
WORKDIR /src

COPY backend/go.mod backend/go.sum ./
RUN go mod download

COPY backend/ ./
RUN CGO_ENABLED=0 GOOS=linux go build -trimpath -ldflags="-s -w" -o /out/playdock-server ./cmd/server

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
CMD ["/app/playdock-server"]
