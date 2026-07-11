# Quickstart & Verification Scenarios: Dashboard Charts & Reports

**Feature**: 015-dashboard-charts-reports
**Date**: 2026-07-07

---

## Prerequisites

```bash
# Backend running with Redis available (already used by BullMQ)
cd backend && npm run dev

# Log in and get a token (admin role required)
TOKEN=$(curl -s -X POST http://localhost:3000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@example.com","password":"Admin@123"}' \
  | python3 -c "import sys,json; print(json.load(sys.stdin)['data']['accessToken'])")

echo "Token: $TOKEN"
```

---

## Scenario A — Dashboard Charts (Happy Path)

**Goal**: Verify all 4 chart datasets return successfully.

```bash
curl -s "http://localhost:3000/api/v1/analytics/dashboard" \
  -H "Authorization: Bearer $TOKEN" | python3 -m json.tool

# Expected: 200 OK
# {
#   "success": true,
#   "data": {
#     "userRegistrations": [{"date":"2026-06-07","value":3}, ...],  ← 30 items
#     "storageByCategory": [{"name":"image","value":1048576}, ...],
#     "jobsByStatus": [{"name":"completed","value":42}, ...],
#     "notificationsByChannel": [{"name":"email","value":15}, ...],
#     "generatedAt": "2026-07-07T..."
#   }
# }

# Verify cache works: call twice, second should return same generatedAt
FIRST=$(curl -s "http://localhost:3000/api/v1/analytics/dashboard" \
  -H "Authorization: Bearer $TOKEN" | python3 -c "import sys,json; print(json.load(sys.stdin)['data']['generatedAt'])")

SECOND=$(curl -s "http://localhost:3000/api/v1/analytics/dashboard" \
  -H "Authorization: Bearer $TOKEN" | python3 -c "import sys,json; print(json.load(sys.stdin)['data']['generatedAt'])")

echo "Same generatedAt (cache hit): $([[ "$FIRST" == "$SECOND" ]] && echo YES || echo NO)"
# Expected: YES
```

---

## Scenario B — KPI Strip

**Goal**: Verify KPI metrics have current + previous + trend.

```bash
curl -s "http://localhost:3000/api/v1/analytics/kpis" \
  -H "Authorization: Bearer $TOKEN" | python3 -m json.tool

# Expected: 200 OK
# {
#   "success": true,
#   "data": [
#     {"key":"total_users","label":"Total Users","current":245,"previous":220,
#      "unit":"count","trend":"up","changePercent":11.4},
#     {"key":"total_storage","label":"Total Storage","current":5242880,"previous":4194304,
#      "unit":"bytes","trend":"up","changePercent":25.0},
#     ...
#   ]
# }
```

---

## Scenario C — Reports: User Activity

**Goal**: Verify user activity report returns data for a 30-day range.

```bash
FROM=$(date -v-30d '+%Y-%m-%d' 2>/dev/null || date -d '30 days ago' '+%Y-%m-%d')
TO=$(date '+%Y-%m-%d')

curl -s "http://localhost:3000/api/v1/analytics/reports/user-activity?from=$FROM&to=$TO" \
  -H "Authorization: Bearer $TOKEN" | python3 -m json.tool

# Expected: 200 OK
# {
#   "success": true,
#   "data": {
#     "type": "user-activity",
#     "from": "<FROM>",
#     "to": "<TO>",
#     "rows": [{"date":"2026-06-08","value":0}, ...],  ← exactly 30 items (gap-filled)
#     "summary": {"total": 245, "new_this_period": 12},
#     "generatedAt": "..."
#   }
# }
```

---

## Scenario D — Reports: All Types

**Goal**: Verify all 5 report types return data.

```bash
FROM="2026-06-07"
TO="2026-07-07"

for TYPE in user-activity storage notifications jobs audit-activity; do
  STATUS=$(curl -s -o /dev/null -w "%{http_code}" \
    "http://localhost:3000/api/v1/analytics/reports/$TYPE?from=$FROM&to=$TO" \
    -H "Authorization: Bearer $TOKEN")
  echo "$TYPE → $STATUS"
done

# Expected: all 200
```

---

## Scenario E — Reports: Cache Keyed by Range

**Goal**: Verify different time ranges get different cache entries.

```bash
# Call 30-day report
R1=$(curl -s "http://localhost:3000/api/v1/analytics/reports/user-activity?from=2026-06-07&to=2026-07-07" \
  -H "Authorization: Bearer $TOKEN" | python3 -c "import sys,json; d=json.load(sys.stdin)['data']; print(len(d['rows']))")

# Call 7-day report
R2=$(curl -s "http://localhost:3000/api/v1/analytics/reports/user-activity?from=2026-06-30&to=2026-07-07" \
  -H "Authorization: Bearer $TOKEN" | python3 -c "import sys,json; d=json.load(sys.stdin)['data']; print(len(d['rows']))")

echo "30-day rows: $R1 (expected: 30)"
echo "7-day rows: $R2 (expected: 7)"
```

---

## Scenario F — Excel Export

**Goal**: Verify export produces a downloadable .xlsx file.

```bash
curl -s -X POST "http://localhost:3000/api/v1/analytics/reports/export" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"reportType":"user-activity","from":"2026-06-07","to":"2026-07-07"}' \
  -o /tmp/report-test.xlsx

# Verify file was created and is non-empty
ls -lh /tmp/report-test.xlsx
# Expected: non-zero file size, e.g. 4.2K

# Check Content-Disposition header
curl -s -I -X POST "http://localhost:3000/api/v1/analytics/reports/export" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"reportType":"user-activity","from":"2026-06-07","to":"2026-07-07"}' \
  | grep -i "content-disposition"
# Expected: Content-Disposition: attachment; filename="report-user-activity-2026-06-07-2026-07-07.xlsx"
```

---

## Scenario G — Permission Guard

**Goal**: Verify non-admin users cannot access analytics endpoints.

```bash
# Log in as a regular user (no analytics.view permission)
USER_TOKEN=$(curl -s -X POST http://localhost:3000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"user@example.com","password":"User@123"}' \
  | python3 -c "import sys,json; print(json.load(sys.stdin)['data']['accessToken'])")

curl -s -o /dev/null -w "%{http_code}" \
  "http://localhost:3000/api/v1/analytics/dashboard" \
  -H "Authorization: Bearer $USER_TOKEN"
# Expected: 403

curl -s -o /dev/null -w "%{http_code}" \
  "http://localhost:3000/api/v1/analytics/reports/user-activity?from=2026-06-07&to=2026-07-07" \
  -H "Authorization: Bearer $USER_TOKEN"
# Expected: 403
```

---

## Scenario H — Empty State (Fresh Install)

**Goal**: Verify charts return empty arrays (not errors) when tables have no data in range.

```bash
# Use a future date range with no data
curl -s "http://localhost:3000/api/v1/analytics/reports/user-activity?from=2030-01-01&to=2030-01-31" \
  -H "Authorization: Bearer $TOKEN" | python3 -m json.tool

# Expected: 200 OK with all-zero rows (gap-filled, not empty array)
# {
#   "data": {
#     "rows": [{"date":"2030-01-01","value":0}, {"date":"2030-01-02","value":0}, ...],
#     "summary": {"total": 0, "new_this_period": 0}
#   }
# }
```

---

## Scenario I — Audit Activity Chart with Filter

**Goal**: Verify audit log chart responds to action filter.

```bash
FROM="2026-06-07"
TO="2026-07-07"

# All actions
ALL=$(curl -s "http://localhost:3000/api/v1/analytics/reports/audit-activity?from=$FROM&to=$TO" \
  -H "Authorization: Bearer $TOKEN" | python3 -c "import sys,json; print(sum(r['value'] for r in json.load(sys.stdin)['data']['rows']))")

# Only login actions
LOGINS=$(curl -s "http://localhost:3000/api/v1/analytics/reports/audit-activity?from=$FROM&to=$TO&action=login" \
  -H "Authorization: Bearer $TOKEN" | python3 -c "import sys,json; print(sum(r['value'] for r in json.load(sys.stdin)['data']['rows']))")

echo "All events: $ALL"
echo "Login events only: $LOGINS"
# Expected: LOGINS <= ALL (filter reduces or equals total)
```
