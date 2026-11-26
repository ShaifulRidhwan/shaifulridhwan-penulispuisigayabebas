#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
OUT="${1:?provide payload output directory}"
REPO="${GITHUB_REPOSITORY:?}"
TAG="${AKSARA_KALI_RELEASE_TAG:?}"
mkdir -p "$OUT"
OUT="$(cd "$OUT" && pwd)"
BRAND="$ROOT/android-native/scripts/linux"
ASSETS="$ROOT/android-native/app/src/main/assets/linux"
image="docker.io/kalilinux/kali-rolling:latest"
docker pull --platform linux/arm64 "$image"
image_id="$(docker image inspect --format '{{.Id}}' "$image")"
docker image inspect --format '{{index .RepoDigests 0}}' "$image" > "$OUT/kali-base-image.txt"
container=""
cleanup() { if [ -n "$container" ]; then docker rm -f "$container" >/dev/null 2>&1 || true; fi; }
trap cleanup EXIT
container="$(docker create --platform linux/arm64 "$image_id" /bin/bash /tmp/aksara-kali-provision.sh)"
cat > "$OUT/provision.sh" <<'PROVISION'
#!/bin/bash
set -euo pipefail
export DEBIAN_FRONTEND=noninteractive
export PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin
test "$(dpkg --print-architecture)" = arm64
. /etc/os-release
test "$ID" = kali
# Official signed Kali repository. Minimal image may not yet have CA certificates.
# APT validates InRelease with the distribution keyring even over HTTP.
test -s /usr/share/keyrings/kali-archive-keyring.gpg
: > /etc/apt/sources.list
mkdir -p /etc/apt/sources.list.d
cat > /etc/apt/sources.list.d/kali.sources <<'SOURCES'
Types: deb
URIs: http://http.kali.org/kali/
Suites: kali-rolling
Components: main contrib non-free non-free-firmware
Signed-By: /usr/share/keyrings/kali-archive-keyring.gpg
SOURCES

# Prevent service startup in the container. Do not relax apt signature checks.
printf '#!/bin/sh\nexit 101\n' > /usr/sbin/policy-rc.d
chmod 755 /usr/sbin/policy-rc.d
apt-get -o Acquire::Retries=3 -o APT::Update::Error-Mode=any update
apt-get -o Acquire::Retries=3 install -y --no-install-recommends ca-certificates
sed -i 's|URIs: http://|URIs: https://|' /etc/apt/sources.list.d/kali.sources
apt-get -o Acquire::Retries=3 -o APT::Update::Error-Mode=any update
apt-get -o Acquire::Retries=3 install -y --no-install-recommends \
 bash zsh busybox coreutils findutils grep sed gawk tar gzip zip unzip less nano vim man-db \
 ca-certificates curl wget openssl dnsutils iproute2 netcat-openbsd git openssh-client openssh-server \
 build-essential binutils make cmake ninja-build pkgconf autoconf automake libtool clang llvm lld \
 python3 python3-pip python3-venv nodejs npm rustc cargo golang-go default-jdk-headless \
 sqlite3 libsqlite3-dev jq cloc ripgrep file htop procps fastfetch gdb strace ffmpeg tmux \
 nmap ncat ffuf nikto sqlmap john hydra tshark tcpdump
mkdir -p /usr/local/bin /usr/share/aksara /etc/profile.d /workspace /tmp
for item in aksara-fetch aksara-security aksara-linux-smoke aksara-linux-benchmark; do
 install -m 755 "/tmp/$item.sh" "/usr/local/bin/$item"
done
install -m 644 /tmp/90-aksara-intro.sh /etc/profile.d/90-aksara-intro.sh
for item in aksara-logo.txt fastfetch-wide.jsonc fastfetch-compact.jsonc; do
 install -m 644 "/tmp/$item" "/usr/share/aksara/$item"
done
for cmd in sh apt dpkg git python3 gcc g++ clang cmake make ninja node npm rustc cargo go java javac sqlite3 cloc ffmpeg ffprobe tmux fastfetch nmap ncat ffuf nikto sqlmap openssl john hydra tshark tcpdump; do
 command -v "$cmd" >/dev/null || { echo "Missing command: $cmd" >&2; exit 1; }
done
/usr/local/bin/aksara-linux-smoke --ci
/usr/local/bin/aksara-security --check
timeout 15 fastfetch --config /usr/share/aksara/fastfetch-wide.jsonc --pipe >/dev/null
timeout 15 fastfetch --config /usr/share/aksara/fastfetch-compact.jsonc --pipe >/dev/null
dpkg-query -W > /etc/aksara-preinstalled-packages.txt
printf '%s\n' 'Aksara Kali Linux ARM64 Developer Environment / Kali Rolling' > /etc/aksara-package-profile
apt-get clean
rm -rf /var/lib/apt/lists/* /var/cache/apt/archives/*.deb
rm -f /usr/sbin/policy-rc.d
chmod 1777 /tmp
PROVISION
docker cp "$OUT/provision.sh" "$container:/tmp/aksara-kali-provision.sh"
for item in aksara-fetch.sh aksara-security.sh aksara-linux-smoke.sh aksara-linux-benchmark.sh 90-aksara-intro.sh aksara-logo.txt fastfetch-wide.jsonc fastfetch-compact.jsonc; do
 docker cp "$BRAND/$item" "$container:/tmp/$item"
done
docker start -a "$container"
docker export "$container" | gzip -9 > "$OUT/kali-arm64.bundle"
# GitHub release assets must be less than 2 GiB. Fail instead of publishing a broken URL.
test "$(stat -c %s "$OUT/kali-arm64.bundle")" -lt 2147483648
python3 - "$OUT/kali-arm64.bundle" "$ASSETS/kali-payload.properties" "$REPO" "$TAG" <<'PY'
import hashlib, pathlib, sys, tarfile
archive, manifest = map(pathlib.Path, sys.argv[1:3])
repo, tag = sys.argv[3:5]
count = size = 0
seen = set()
with tarfile.open(archive, "r:gz") as tar:
    for member in tar:
        count += 1
        size += member.size if member.isfile() else 0
        name = member.name.removeprefix("./").lstrip("/")
        assert ".." not in pathlib.PurePosixPath(name).parts, name
        seen.add(name)
assert 0 < count <= 800000 and 0 < size <= 12 * 1024**3, (count,size)
for name in ("usr/bin/sh","usr/bin/apt","usr/bin/dpkg","usr/bin/gcc","usr/bin/python3","usr/bin/ffmpeg","var/lib/dpkg/status","etc/aksara-preinstalled-packages.txt"):
    assert name in seen, name
with archive.open("rb") as f:
    digest = hashlib.file_digest(f,"sha256").hexdigest()
manifest.write_text(f"architecture=arm64\ndistribution=kali\nurl=https://github.com/{repo}/releases/download/{tag}/kali-arm64.bundle\nsha256={digest}\nbytes={archive.stat().st_size}\nentries={count}\nexpanded={size}\n")
print(f"Verified archive: {count} entries, {size} expanded bytes, SHA256 {digest}")
PY
cp "$ASSETS/kali-payload.properties" "$OUT/kali-payload.properties"
