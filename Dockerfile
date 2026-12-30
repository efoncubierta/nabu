# syntax=docker/dockerfile:1
# Nabu's server with everything it needs: Chromium for drawing and ffmpeg for video. The fonts are inside the styles.
FROM --platform=$BUILDPLATFORM golang:1.27-trixie AS build
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY . .
ARG TARGETOS TARGETARCH VERSION=dev
RUN CGO_ENABLED=0 GOOS=$TARGETOS GOARCH=$TARGETARCH go build -trimpath -ldflags="-s -w -X main.version=$VERSION" -o /out/ ./cmd/nabu ./cmd/nabu-server

FROM debian:trixie-slim
RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates chromium ffmpeg tini \
 && rm -rf /var/lib/apt/lists/* /var/log/* /var/cache/* \
 && useradd --uid 10001 --create-home --home-dir /home/nabu nabu \
 && install -d -o nabu -g nabu /data /custom
COPY --from=build /out/ /usr/local/bin/
# /data is what has to last. /custom/packs can have styles of your own, /custom/kits kits for everybody, and /custom/figures sets of figures.
# Containers don't let Chromium make its sandbox. docs/decisions/0008-container.md says why this is all right, and how to have it.
ENV HOME=/tmp NABU_DATA=/data NABU_CHROME_SANDBOX=off
USER 10001:10001
WORKDIR /custom
VOLUME /data
EXPOSE 4322
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s CMD ["nabu-server", "-healthy"]
ENTRYPOINT ["tini", "--", "nabu-server"]
CMD ["-listen", "0.0.0.0:4322"]
