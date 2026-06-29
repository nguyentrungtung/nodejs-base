#!/usr/bin/env bash
# Storage Switch Test Suite
# Tests: local upload → switch to minio → old file still accessible → new file on minio → switch back
#
# Usage: bash backend/scripts/test-storage-switch.sh
# Requires: backend API running at localhost:3000, minio at localhost:9000

set -uo pipefail

API="http://localhost:3000/api/v1"
MINIO="http://localhost:9000"
BUCKET="myapp-uploads"
PASS=0; FAIL=0

# ── colours ─────────────────────────────────────────────────────────────────
GREEN='\033[0;32m'; RED='\033[0;31m'; YELLOW='\033[1;33m'; NC='\033[0m'
ok()   { echo -e "${GREEN}[PASS]${NC} $1"; PASS=$((PASS + 1)); }
fail() { echo -e "${RED}[FAIL]${NC} $1"; FAIL=$((FAIL + 1)); }
info() { echo -e "${YELLOW}[INFO]${NC} $1"; }

# ── helpers ──────────────────────────────────────────────────────────────────
get_token() {
  curl -s -X POST "$API/auth/login" \
    -H "Content-Type: application/json" \
    -d '{"email":"admin@example.com","password":"Admin@123"}' \
    | python3 -c "import sys,json; d=json.load(sys.stdin); print(d['data']['accessToken'])"
}

update_setting() {
  local key="$1" value="$2"
  curl -s -X PATCH "$API/settings/$key" \
    -H "Content-Type: application/json" \
    -H "Authorization: Bearer $TOKEN" \
    -d "{\"value\":\"$value\"}" > /dev/null
}

# ── setup ────────────────────────────────────────────────────────────────────
echo ""
echo "============================================================"
echo "  Storage Switch Test Suite"
echo "============================================================"
echo ""

info "Obtaining admin token ..."
TOKEN=$(get_token)
[ -n "$TOKEN" ] && ok "Login successful" || { fail "Cannot obtain token — is backend running?"; exit 1; }

# Create a temp PNG for upload (1x1 white pixel)
TMP_PNG=$(mktemp /tmp/test-upload-XXXX.png)
printf '\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01\x08\x02\x00\x00\x00\x90wS\xde\x00\x00\x00\x0cIDATx\x9cc\xf8\x0f\x00\x00\x01\x01\x00\x05\x18\xd8N\x00\x00\x00\x00IEND\xaeB`\x82' > "$TMP_PNG"
TMP_TXT=$(mktemp /tmp/test-upload-XXXX.txt)
echo "hello minio" > "$TMP_TXT"

cleanup() {
  rm -f "$TMP_PNG" "$TMP_TXT"
  info "Temp files cleaned up."
}
trap cleanup EXIT

# ── ensure starting state is local ───────────────────────────────────────────
info "Resetting provider to local ..."
update_setting "storage.provider" "local"
sleep 1

echo ""
echo "────────────────────────────────────────────────────────────"
echo "  PHASE 1 — Upload with LOCAL provider"
echo "────────────────────────────────────────────────────────────"

# T1: Upload file on local
UPLOAD_LOCAL=$(curl -s -X POST "$API/files/upload" \
  -H "Authorization: Bearer $TOKEN" \
  -F "file=@$TMP_PNG;type=image/png")
LOCAL_STATUS=$(echo "$UPLOAD_LOCAL" | python3 -c "import sys,json; d=json.load(sys.stdin); print('ok' if d.get('success') else 'fail')" 2>/dev/null)
if [ "$LOCAL_STATUS" = "ok" ]; then
  ok "T1: Upload PNG on local → 201"
else
  fail "T1: Upload PNG on local failed — $UPLOAD_LOCAL"
fi

LOCAL_FILE_ID=$(echo "$UPLOAD_LOCAL" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d['data']['id'])" 2>/dev/null)
LOCAL_PUBLIC_URL=$(echo "$UPLOAD_LOCAL" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d['data']['publicUrl'] or '')" 2>/dev/null)
LOCAL_PROVIDER=$(echo "$UPLOAD_LOCAL" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d['data']['provider'])" 2>/dev/null)
info "  File ID: $LOCAL_FILE_ID"
info "  Provider: $LOCAL_PROVIDER"
info "  URL: $LOCAL_PUBLIC_URL"

# T2: provider = local
[ "$LOCAL_PROVIDER" = "local" ] && ok "T2: provider field = 'local'" || fail "T2: Expected provider=local, got '$LOCAL_PROVIDER'"

# T3: publicUrl is accessible
if [ -n "$LOCAL_PUBLIC_URL" ]; then
  HTTP_CODE=$(curl -s -o /dev/null -w "%{http_code}" "$LOCAL_PUBLIC_URL")
  [ "$HTTP_CODE" = "200" ] && ok "T3: Local file URL accessible (HTTP $HTTP_CODE)" || fail "T3: Local file URL returned HTTP $HTTP_CODE — $LOCAL_PUBLIC_URL"
else
  fail "T3: publicUrl is empty for local upload"
fi

echo ""
echo "────────────────────────────────────────────────────────────"
echo "  PHASE 2 — Switch to MINIO"
echo "────────────────────────────────────────────────────────────"

# T4: Minio health check
MINIO_HEALTH=$(curl -s -o /dev/null -w "%{http_code}" "$MINIO/minio/health/live" 2>/dev/null)
[ "$MINIO_HEALTH" = "200" ] && ok "T4: MinIO health check OK" || { fail "T4: MinIO not reachable ($MINIO_HEALTH) — is minio running?"; echo ""; echo "Run: bash backend/scripts/start-minio.sh"; exit 1; }

# Switch settings to minio
info "Switching storage.provider → minio ..."
update_setting "storage.provider" "minio"
update_setting "storage.bucket" "$BUCKET"
update_setting "storage.endpoint" "$MINIO"
update_setting "storage.access_key" "minioadmin"
update_setting "storage.secret_key" "minioadmin"
update_setting "storage.region" "us-east-1"
sleep 2   # wait for Redis cache TTL (1 min default; dev shortcut via invalidation)

# T5: Old local file still accessible after switch
if [ -n "$LOCAL_PUBLIC_URL" ]; then
  HTTP_CODE=$(curl -s -o /dev/null -w "%{http_code}" "$LOCAL_PUBLIC_URL")
  [ "$HTTP_CODE" = "200" ] && ok "T5: OLD local file still accessible after switch to minio (HTTP $HTTP_CODE)" || fail "T5: Old local file no longer accessible (HTTP $HTTP_CODE)"
fi

echo ""
echo "────────────────────────────────────────────────────────────"
echo "  PHASE 3 — Upload with MINIO provider"
echo "────────────────────────────────────────────────────────────"

# Force adapter cache invalidation by hitting the upload endpoint
# (adapter rebuilds after cache TTL; we use a retry loop instead)
RETRY=0; MAX_RETRY=6
while [ $RETRY -lt $MAX_RETRY ]; do
  UPLOAD_MINIO=$(curl -s -X POST "$API/files/upload" \
    -H "Authorization: Bearer $TOKEN" \
    -F "file=@$TMP_PNG;type=image/png")
  MINIO_PROVIDER=$(echo "$UPLOAD_MINIO" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('data',{}).get('provider',''))" 2>/dev/null)
  if [ "$MINIO_PROVIDER" = "s3" ]; then break; fi
  ((RETRY++))
  info "  Waiting for adapter cache to refresh ($RETRY/$MAX_RETRY) ..."
  sleep 12
done

MINIO_STATUS=$(echo "$UPLOAD_MINIO" | python3 -c "import sys,json; d=json.load(sys.stdin); print('ok' if d.get('success') else 'fail')" 2>/dev/null)
if [ "$MINIO_STATUS" = "ok" ]; then
  ok "T6: Upload PNG on minio → 201"
else
  fail "T6: Upload PNG on minio failed — $UPLOAD_MINIO"
fi

MINIO_FILE_ID=$(echo "$UPLOAD_MINIO" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d['data']['id'])" 2>/dev/null)
MINIO_PUBLIC_URL=$(echo "$UPLOAD_MINIO" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d['data']['publicUrl'] or '')" 2>/dev/null)
MINIO_PROVIDER_FIELD=$(echo "$UPLOAD_MINIO" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d['data']['provider'])" 2>/dev/null)
info "  File ID: $MINIO_FILE_ID"
info "  Provider: $MINIO_PROVIDER_FIELD"
info "  URL: $MINIO_PUBLIC_URL"

# T7: provider = s3 (minio uses s3 adapter)
[ "$MINIO_PROVIDER_FIELD" = "s3" ] && ok "T7: provider field = 's3' (minio)" || fail "T7: Expected provider=s3, got '$MINIO_PROVIDER_FIELD'"

# T8: publicUrl contains minio endpoint
if echo "$MINIO_PUBLIC_URL" | grep -q "localhost:9000"; then
  ok "T8: publicUrl points to minio endpoint"
else
  fail "T8: publicUrl does not point to minio — got '$MINIO_PUBLIC_URL'"
fi

# T9: minio file URL is accessible (public-read policy)
if [ -n "$MINIO_PUBLIC_URL" ]; then
  HTTP_CODE=$(curl -s -o /dev/null -w "%{http_code}" "$MINIO_PUBLIC_URL")
  [ "$HTTP_CODE" = "200" ] && ok "T9: Minio file URL accessible (HTTP $HTTP_CODE)" || fail "T9: Minio file URL returned HTTP $HTTP_CODE — $MINIO_PUBLIC_URL"
else
  fail "T9: publicUrl is empty for minio upload"
fi

# T10: storagePath in minio bucket via S3 API
if [ -n "$MINIO_FILE_ID" ]; then
  STORAGE_PATH=$(echo "$UPLOAD_MINIO" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d['data']['storagePath'])" 2>/dev/null)
  MINIO_OBJECT_URL="$MINIO/$BUCKET/$STORAGE_PATH"
  HTTP_CODE=$(curl -s -o /dev/null -w "%{http_code}" "$MINIO_OBJECT_URL")
  [ "$HTTP_CODE" = "200" ] && ok "T10: File exists in minio bucket (verified via S3 path)" || fail "T10: File not found in bucket at $MINIO_OBJECT_URL (HTTP $HTTP_CODE)"
fi

echo ""
echo "────────────────────────────────────────────────────────────"
echo "  PHASE 4 — Delete minio file"
echo "────────────────────────────────────────────────────────────"

if [ -n "$MINIO_FILE_ID" ]; then
  DEL_CODE=$(curl -s -o /dev/null -w "%{http_code}" -X DELETE "$API/files/$MINIO_FILE_ID" \
    -H "Authorization: Bearer $TOKEN")
  [ "$DEL_CODE" = "204" ] && ok "T11: DELETE minio file → 204" || fail "T11: DELETE minio file returned HTTP $DEL_CODE"

  # T12: file no longer in bucket
  sleep 1
  HTTP_CODE=$(curl -s -o /dev/null -w "%{http_code}" "$MINIO_PUBLIC_URL")
  [ "$HTTP_CODE" = "404" ] && ok "T12: Minio file URL now 404 after delete" || fail "T12: Expected 404 after delete, got HTTP $HTTP_CODE"
fi

echo ""
echo "────────────────────────────────────────────────────────────"
echo "  PHASE 5 — Switch back to LOCAL"
echo "────────────────────────────────────────────────────────────"

info "Switching storage.provider → local ..."
update_setting "storage.provider" "local"
sleep 12  # wait for adapter cache TTL

RETRY=0
while [ $RETRY -lt $MAX_RETRY ]; do
  UPLOAD_BACK=$(curl -s -X POST "$API/files/upload" \
    -H "Authorization: Bearer $TOKEN" \
    -F "file=@$TMP_TXT;type=text/plain")
  BACK_PROVIDER=$(echo "$UPLOAD_BACK" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('data',{}).get('provider',''))" 2>/dev/null)
  if [ "$BACK_PROVIDER" = "local" ]; then break; fi
  ((RETRY++))
  info "  Waiting for adapter to revert ($RETRY/$MAX_RETRY) ..."
  sleep 12
done

BACK_STATUS=$(echo "$UPLOAD_BACK" | python3 -c "import sys,json; d=json.load(sys.stdin); print('ok' if d.get('success') else 'fail')" 2>/dev/null)
[ "$BACK_STATUS" = "ok" ] && ok "T13: Upload TXT after switching back to local → 201" || fail "T13: Upload after switch back failed — $UPLOAD_BACK"
[ "$BACK_PROVIDER" = "local" ] && ok "T14: provider = 'local' after switch back" || fail "T14: Expected provider=local, got '$BACK_PROVIDER'"

BACK_URL=$(echo "$UPLOAD_BACK" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d['data']['publicUrl'] or '')" 2>/dev/null)
BACK_FILE_ID=$(echo "$UPLOAD_BACK" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d['data']['id'])" 2>/dev/null)
if [ -n "$BACK_URL" ]; then
  HTTP_CODE=$(curl -s -o /dev/null -w "%{http_code}" "$BACK_URL")
  [ "$HTTP_CODE" = "200" ] && ok "T15: Local file URL accessible after switch-back (HTTP $HTTP_CODE)" || fail "T15: Local file URL returned HTTP $HTTP_CODE"
fi

echo ""
echo "────────────────────────────────────────────────────────────"
echo "  PHASE 6 — Validation bypass tests"
echo "────────────────────────────────────────────────────────────"

# T16: Upload unsupported type
EXE=$(mktemp /tmp/test-XXXX.exe); echo "MZ" > "$EXE"
EXE_CODE=$(curl -s -o /dev/null -w "%{http_code}" -X POST "$API/files/upload" \
  -H "Authorization: Bearer $TOKEN" \
  -F "file=@$EXE;type=application/octet-stream")
rm -f "$EXE"
[ "$EXE_CODE" = "422" ] && ok "T16: Upload .exe → 422 Unsupported type" || fail "T16: Expected 422, got $EXE_CODE"

# T17: Upload oversized file (generate 11MB > MAX_FILE_SIZE_MB=10)
BIG=$(mktemp /tmp/test-big-XXXX.txt)
dd if=/dev/zero bs=1M count=11 2>/dev/null | tr '\0' 'A' > "$BIG"
BIG_CODE=$(curl -s -o /dev/null -w "%{http_code}" -X POST "$API/files/upload" \
  -H "Authorization: Bearer $TOKEN" \
  -F "file=@$BIG;type=text/plain")
rm -f "$BIG"
[ "$BIG_CODE" = "422" ] || [ "$BIG_CODE" = "413" ] && ok "T17: Upload 11MB file → $BIG_CODE (too large)" || fail "T17: Expected 422/413, got $BIG_CODE"

echo ""
echo "────────────────────────────────────────────────────────────"
echo "  CLEANUP — Delete remaining test files"
echo "────────────────────────────────────────────────────────────"

for FID in "$LOCAL_FILE_ID" "$BACK_FILE_ID"; do
  [ -z "$FID" ] && continue
  CODE=$(curl -s -o /dev/null -w "%{http_code}" -X DELETE "$API/files/$FID" -H "Authorization: Bearer $TOKEN")
  info "  Deleted file $FID → HTTP $CODE"
done

echo ""
echo "============================================================"
echo -e "  Results: ${GREEN}$PASS passed${NC} / ${RED}$FAIL failed${NC}"
echo "============================================================"
echo ""

[ $FAIL -eq 0 ] && exit 0 || exit 1
