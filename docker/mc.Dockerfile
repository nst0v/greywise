# MinIO Client is AGPL-3.0: https://github.com/minio/mc/blob/RELEASE.2025-08-13T08-35-41Z/LICENSE
FROM alpine:3.22.3
ARG TARGETARCH
RUN apk add --no-cache ca-certificates curl \
    && case "$TARGETARCH" in \
         amd64) expected_sha256=01f866e9c5f9b87c2b09116fa5d7c06695b106242d829a8bb32990c00312e891 ;; \
         arm64) expected_sha256=14c8c9616cfce4636add161304353244e8de383b2e2752c0e9dad01d4c27c12c ;; \
         *) exit 1 ;; \
       esac \
    && curl --fail --show-error --location --retry 3 \
       "https://github.com/minio/mc/releases/download/RELEASE.2025-08-13T08-35-41Z/mc.linux-${TARGETARCH}.RELEASE.2025-08-13T08-35-41Z" \
       --output /usr/local/bin/mc \
    && printf '%s  %s\n' "$expected_sha256" /usr/local/bin/mc | sha256sum --check \
    && chmod +x /usr/local/bin/mc
ENTRYPOINT ["mc"]
