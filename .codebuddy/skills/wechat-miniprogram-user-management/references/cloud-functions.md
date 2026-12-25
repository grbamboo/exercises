# Cloud Functions API Reference

All cloud functions use `wx.cloud.callFunction()` for invocation and return a unified response format:

```json
{
  "code": 200,       // HTTP-style status code
  "message": "...",  // Human-readable message
  "data": {}         // Response payload (if applicable)
}
```

---

## registerUser

**Purpose**: Submit a new user registration application (requires admin approval).

```js
wx.cloud.callFunction({
  name: 'registerUser',
  data: { username, password, role?, nickname?, avatarUrl?, formId? }
})
```

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `username` | string | ✅ | 3-20 characters |
| `password` | string | ✅ | Min 6 characters |
| `role` | string | - | Default `"user"` |
| `nickname` | string | - | WeChat nickname |
| `avatarUrl` | string | - | WeChat avatar URL |
| `formId` | string | - | Template message form ID |

**Validation checks**: username uniqueness, pending application duplicate check, existing approved user check.

**Side effects**: Creates documents in both `users` and `registrationApplications` collections with `status: "pending"`.

**Response codes**: 200 (success), 400 (validation), 409 (duplicate), 500 (error)

---

## userLogin

**Purpose**: Authenticate user with username and password.

```js
wx.cloud.callFunction({
  name: 'userLogin',
  data: { username, password }
})
```

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `username` | string | ✅ | Registered username |
| `password` | string | ✅ | Plain text password |

**Status checks**: Returns 403 if status is `"pending"` or `"rejected"`.

**Side effects**: Updates `lastLoginTime` on success.

**Response codes**: 200 (success), 400 (validation), 401 (wrong password), 403 (status blocked), 404 (user not found), 500 (error)

---

## addUser

**Purpose**: Admin directly creates a user account (bypasses registration review).

```js
wx.cloud.callFunction({
  name: 'addUser',
  data: { username, password, role? }
})
```

**Permission**: Admin-only (`role === "admin"`). Caller's openid is checked against `users` collection.

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `username` | string | ✅ | 3-20 characters |
| `password` | string | ✅ | Min 6 characters |
| `role` | string | - | `"user"` (default) or `"admin"` |

**Response codes**: 200, 400, 403 (not admin), 409 (duplicate), 500

---

## deleteUser

**Purpose**: Admin deletes a user account.

```js
wx.cloud.callFunction({
  name: 'deleteUser',
  data: { userId }
})
```

**Permission**: Admin-only. Cannot delete self.

**Side effects**: Also removes matching records from `registrationApplications` by username.

**Response codes**: 200, 400 (no userId / self-delete), 403, 404, 500

---

## updateUserInfo

**Purpose**: Update user profile (username, password, WeChat profile).

```js
wx.cloud.callFunction({
  name: 'updateUserInfo',
  data: { userId?, type, username?, oldPassword?, newPassword?, nickname?, avatarUrl? }
})
```

**Permission**: Self-update allowed. Admin-update: sub-admins cannot modify other admins.

| `type` | Required params | Description |
|--------|----------------|-------------|
| `"username"` | `username` | Change username (checks uniqueness) |
| `"password"` | `oldPassword`, `newPassword` | Change password (verifies old password) |
| `"resetPassword"` | `newPassword` | Reset password without old password |
| `"wechat"` | `nickname` or `avatarUrl` | Update WeChat profile info |

**Response codes**: 200, 400, 401 (wrong old password), 403 (permission), 404, 500

---

## updateUserRole

**Purpose**: Admin changes a user's role or resets their password.

```js
wx.cloud.callFunction({
  name: 'updateUserRole',
  data: { userId, role?, newPassword? }
})
```

**Permission**: Admin-only. Cannot modify own role. Sub-admin cannot promote to admin.

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `userId` | string | ✅ | Target user ID |
| `role` | string | - | `"user"` or `"admin"` |
| `newPassword` | string | - | New password (min 6 chars) |

**Response codes**: 200, 400, 401, 403, 404, 500

---

## getUserInfo

**Purpose**: Fetch user details by OpenID or user ID.

```js
wx.cloud.callFunction({
  name: 'getUserInfo',
  data: { openid?, userId? }
})
```

**Resolution order**: `userId` → `openid` (param) → `wxContext.OPENID` (context).

**Safety**: Password field is always excluded from response.

**Response codes**: 200, 404, 500

---

## getUserRecords

**Purpose**: Get practice and exam records for a specific user.

```js
wx.cloud.callFunction({
  name: 'getUserRecords',
  data: { openid }
})
```

**Permission**: Admin can view any user. Regular users can only view their own.

**Response structure**:
```json
{
  "code": 200,
  "data": {
    "practiceList": [
      { "_id": "...", "bankName": "...", "questionCount": 10, "score": 85, "correctCount": 8, "duration": 300, "submitTime": "...", "mode": "practice" }
    ],
    "examList": [
      { "_id": "...", "bankName": "...", "questionCount": 50, "score": 92, "correctCount": 46, "duration": 1800, "submitTime": "...", "mode": "exam" }
    ]
  }
}
```

**Response codes**: 200, 400, 403, 404 (no records), 500

---

## approveRegistration

**Purpose**: Admin approves a pending registration application.

```js
wx.cloud.callFunction({
  name: 'approveRegistration',
  data: { applicationId }
})
```

**Flow**:
1. Validates applicationId exists
2. Checks status is `"pending"` (prevents double-approval)
3. Updates `registrationApplications` status to `"approved"` with review metadata
4. Updates `users` status to `"approved"`
5. Sends WeChat template message notification (best-effort, failures ignored)

**Response codes**: 200, 400, 404, 500

---

## rejectRegistration

**Purpose**: Admin rejects a pending registration application.

```js
wx.cloud.callFunction({
  name: 'rejectRegistration',
  data: { applicationId, reason? }
})
```

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `applicationId` | string | ✅ | Application document ID |
| `reason` | string | - | Rejection reason (default: "不符合注册条件") |

**Flow**: Same as approveRegistration but sets status to `"rejected"` with a reason.

**Response codes**: 200, 400, 404, 500

---

## upgradeToSubAdmin

**Purpose**: Main admin promotes a regular user to sub-admin with configurable permissions.

```js
wx.cloud.callFunction({
  name: 'upgradeToSubAdmin',
  data: { userId, permissions }
})
```

**Permission**: Main admin only (`adminType === "main"`).

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `userId` | string | ✅ | Target user ID (must be role=user) |
| `permissions` | object | ✅ | `{ userManagement, questionManagement, statistics, exportData }` |

**At least one permission must be `true`.**

**Side effects**: Sets `role="admin"`, `adminType="sub"`, `permissions`, `createdBy`.

**Response codes**: 200, 400, 403, 404, 500

---

## deleteSubAdmin

**Purpose**: Main admin demotes a sub-admin back to regular user.

```js
wx.cloud.callFunction({
  name: 'deleteSubAdmin',
  data: { userId }
})
```

**Permission**: Main admin only.

**Side effects**: Resets to `role="user"`, removes `adminType`, `permissions`, `createdBy`.

**Response codes**: 200, 400, 403, 404, 500
