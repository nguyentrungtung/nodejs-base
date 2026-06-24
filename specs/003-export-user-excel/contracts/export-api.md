# API Contract: Export User List

## `GET /api/v1/users/export`

### Description
Downloads the user list as a `.xlsx` file. Applies the same filters as the list endpoint but returns all matching records (no pagination).

### Authentication
- **Required**: Bearer token
- **Permission**: `user.export`

### Query Parameters

| Parameter | Type   | Required | Description |
|-----------|--------|----------|-------------|
| `search`  | string | No       | Filter by name or email (case-insensitive) |
| `status`  | string | No       | Filter by status: `active`, `suspended`, `banned` |

### Response — Success `200 OK`

```
Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet
Content-Disposition: attachment; filename="users-export-2026-06-23.xlsx"
```

Body: Binary XLSX file stream

### Response — Error Cases

| Status | Code | When |
|--------|------|------|
| `401`  | `UNAUTHORIZED` | Missing or invalid token |
| `403`  | `FORBIDDEN` | Token valid but lacks `user.export` permission |
| `408`  | `EXPORT_TIMEOUT` | Data fetch exceeds 30 seconds |
| `500`  | `EXPORT_FAILED` | Unexpected server error during file generation |

### Column Layout in Exported File

| Column | Header (VI) | Data Source | Format |
|--------|-------------|-------------|--------|
| A | STT | Row index | Integer starting at 1 |
| B | Họ tên | `displayName` | String |
| C | Email | `email` | String |
| D | Trạng thái | `status` | "Hoạt động" / "Tạm khóa" / "Bị cấm" |
| E | Vai trò | `roles[].name` | Comma-separated string |
| F | Ngày tạo | `createdAt` | `DD/MM/YYYY` |

### Audit Side Effect
Every successful export appends an entry to the Audit Log:
```json
{
  "action": "user.exported",
  "actorId": "<user-id>",
  "entityType": "User",
  "metadata": {
    "rowCount": 42,
    "filters": { "status": "active" }
  }
}
```
