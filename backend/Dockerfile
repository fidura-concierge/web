# syntax=docker/dockerfile:1

ARG GO_VERSION=1.27.3

FROM golang:${GO_VERSION}-alpine AS base
WORKDIR /app

# ---- dev: hot reload with air; source is bind-mounted from the host ----------
FROM base AS dev
ARG UID=1000
ARG GID=1000
ARG AIR_VERSION=v1.67.4
RUN go install github.com/air-verse/air@${AIR_VERSION}
# Run as the host user so files written into the bind mount stay owned by you.
# The cache dirs exist in the image so the named volumes mounted over them
# inherit this ownership.
RUN addgroup -g ${GID} app \
 && adduser -D -u ${UID} -G app app \
 && mkdir -p /home/app/go/pkg/mod /home/app/.cache/go-build \
 && chown -R app:app /home/app
ENV GOPATH=/home/app/go \
    GOMODCACHE=/home/app/go/pkg/mod \
    GOCACHE=/home/app/.cache/go-build
USER app
EXPOSE 8080
CMD ["air", "-c", ".air.toml"]

# ---- build: static binary ----------------------------------------------------
FROM base AS build
COPY go.mod go.sum ./
RUN --mount=type=cache,target=/go/pkg/mod go mod download
COPY . .
RUN --mount=type=cache,target=/go/pkg/mod \
    --mount=type=cache,target=/root/.cache/go-build \
    CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /out/server ./cmd/server

# ---- prod: minimal runtime image ---------------------------------------------
FROM gcr.io/distroless/static-debian13:nonroot AS prod
COPY --from=build /out/server /server
USER nonroot:nonroot
EXPOSE 8080
HEALTHCHECK --interval=10s --timeout=3s --retries=3 CMD ["/server", "healthcheck"]
ENTRYPOINT ["/server"]
