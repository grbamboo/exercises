# Database Schema Reference

## Collection: `users`

User account collection. Stores all registered users regardless of approval status.

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `_id` | string | auto | Auto-generated document ID |
| `username` | string | ✅ | Unique username (3-20 chars) |
| `password` | string | ✅ | bcrypt-hashed password |
| `role` | string | ✅ | `"user"` or `"admin"` |
| `status` | string | ✅ | `"pending"` / `"approved"` / `"rejected"` |
| `openid` | string | - | WeChat OpenID (from wxContext) |
| `applicationId` | string | - | Links to registrationApplications._id |
| `nickname` | string | - | WeChat nickname |
| `avatarUrl` | string | - | WeChat avatar URL |
| `adminType` | string | - | `"main"` or `"sub"` (only for role=admin) |
| `permissions` | object | - | Sub-admin permissions object |
| `permissions.userManagement` | boolean | - | Can manage users |
| `permissions.questionManagement` | boolean | - | Can manage questions |
| `permissions.statistics` | boolean | - | Can view statistics |
| `permissions.exportData` | boolean | - | Can export data |
| `createTime` | Date | - | Account creation timestamp |
| `updateTime` | Date | - | Last update timestamp |
| `lastLoginTime` | Date | - | Last login timestamp |
| `createdBy` | string | - | openid of creator (for sub-admins) |
| `usernameSet` | boolean | - | Whether username has been set |

### Status Lifecycle

```
pending ──[approve]──→ approved
pending ──[reject]───→ rejected
```

### adminType Values

| Value | Display Name | Description |
|-------|-------------|-------------|
| `"main"` | 主管理员 | Full system access, can manage sub-admins |
| `"sub"` | 子管理员 | Limited by permissions object |
| (empty) | - | Regular user or legacy admin |

### Index Strategy

- Primary index on `_id`
- Unique constraint on `username`
- Composite index recommended on `{ role: 1, status: 1 }` for admin queries

---

## Collection: `registrationApplications`

Stores pending registration applications for admin review.

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `_id` | string | auto | Auto-generated document ID |
| `username` | string | ✅ | Requested username |
| `password` | string | ✅ | bcrypt-hashed password |
| `nickname` | string | - | WeChat nickname |
| `avatarUrl` | string | - | WeChat avatar URL |
| `openid` | string | ✅ | Applicant's WeChat OpenID |
| `status` | string | ✅ | `"pending"` / `"approved"` / `"rejected"` |
| `applyTime` | Date | ✅ | Application submission time |
| `reviewTime` | Date | - | Review completion time |
| `reviewBy` | string | - | Reviewer's OpenID |
| `rejectReason` | string | - | Reason for rejection |
| `formId` | string | - | WeChat template message form ID |
| `appid` | string | - | Mini Program AppID |

### Index Strategy

- Primary index on `_id`
- Composite index recommended on `{ status: 1, applyTime: -1 }` for pending list queries

---

## Collection: `papers`

Stores completed practice and exam answer records.

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `_id` | string | auto | Auto-generated document ID |
| `openid` | string | ✅ | User's WeChat OpenID |
| `mode` | string | ✅ | `"practice"` or `"exam"` |
| `bankId` | string | - | Question bank ID |
| `bankName` | string | - | Question bank name |
| `questionCount` | number | - | Total questions answered |
| `correctCount` | number | - | Correct answers count |
| `score` | number | - | Total score |
| `duration` | number | - | Time spent (seconds) |
| `submitTime` | Date | - | Submission timestamp |

### Index Strategy

- Primary index on `_id`
- Composite index recommended on `{ openid: 1, submitTime: -1 }` for user record queries
- Composite index recommended on `{ mode: 1, openid: 1 }` for mode-filtered queries
