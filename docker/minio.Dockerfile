# MinIO is AGPL-3.0: https://github.com/minio/minio/blob/RELEASE.2025-09-07T16-13-09Z/LICENSE
FROM alpine:3.22.3
ARG TARGETARCH
RUN apk add --no-cache ca-certificates curl \
    && case "$TARGETARCH" in \
         amd64) expected_sha256=7c5bd8512c6e966455b1d198209358b2d191c77a83ab377c4073281065fb855f ;; \
         arm64) expected_sha256=5c83cd2cf151717ba0243f73e1c7802ff36e272b67144bdd7f1f7d684fd6f03d ;; \
         *) exit 1 ;; \
       esac \
    && curl --fail --show-error --location --retry 3 \
       "https://github.com/minio/minio/releases/download/RELEASE.2025-09-07T16-13-09Z/minio.linux-${TARGETARCH}.RELEASE.2025-09-07T16-13-09Z" \
       --output /usr/local/bin/minio \
    && printf '%s  %s\n' "$expected_sha256" /usr/local/bin/minio | sha256sum --check \
    && chmod +x /usr/local/bin/minio
EXPOSE 9000 9001
ENTRYPOINT ["minio"]
CMD ["server", "/data", "--console-address", ":9001"]
