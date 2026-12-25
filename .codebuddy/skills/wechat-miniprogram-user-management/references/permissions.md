# Role-Based Access Control (RBAC)

## Role Hierarchy

```
┌─────────────────┐
│   Main Admin     │  ← Full access, manage sub-admins
│   (主管理员)      │
├─────────────────┤
│   Sub Admin      │  ← Limited by permissions object
│   (子管理员)      │
├─────────────────┤
│   User/Student   │  ← Can only access own data
│   (学员)          │
└─────────────────┘
```

## User Document Fields for RBAC

```
role:       "admin" | "user"
adminType:  "main" | "sub" | (empty)
status:     "pending" | "approved" | "rejected"
permissions: {
  userManagement:       boolean,
  questionManagement:   boolean,
  statistics:           boolean,
  exportData:           boolean
}
```

## Permission Matrix

| Operation | Main Admin | Sub Admin | User |
|-----------|:----------:|:---------:|:----:|
| View user list | ✅ | ✅ (if `userManagement`) | ❌ |
| Add user | ✅ | ❌ | ❌ |
| Edit user | ✅ | ❌ | ❌ |
| Delete user | ✅ | ❌ | ❌ |
| Approve/reject registration | ✅ | ✅ (if `userManagement`) | ❌ |
| Promote to sub-admin | ✅ | ❌ | ❌ |
| Demote sub-admin | ✅ | ❌ | ❌ |
| Manage question banks | ✅ | ✅ (if `questionManagement`) | ❌ |
| View statistics | ✅ | ✅ (if `statistics`) | ❌ |
| Export data | ✅ | ✅ (if `exportData`) | ❌ |
| View own records | ✅ | ✅ | ✅ |
| View others' records | ✅ | ✅ (if `userManagement`) | ❌ |
| Change own password | ✅ | ✅ | ✅ |
| Change own username | ✅ | ✅ | ✅ |

## Frontend Permission Checking

In `app.js`, permissions are checked via:

```javascript
app.checkPermission('userManagement')      // returns boolean
app.checkPermission('questionManagement')
app.checkPermission('statistics')
app.checkPermission('exportData')
```

### Implementation Logic

```javascript
checkPermission(permissionName) {
  const userInfo = this.globalData.userInfo;
  if (!userInfo) return false;

  // Main admin: all permissions granted
  if (userInfo.adminType === 'main') return true;

  // Sub admin: check specific permission
  if (userInfo.adminType === 'sub' && userInfo.permissions) {
    return userInfo.permissions[permissionName] === true;
  }

  // Regular user: no admin permissions
  return false;
}
```

### Usage Pattern in Pages

```javascript
// In page onLoad or onShow
onLoad() {
  if (!app.checkPermission('userManagement')) {
    wx.showModal({
      title: '提示',
      content: '您没有用户管理权限',
      showCancel: false,
      success: () => wx.navigateBack()
    });
    return;
  }
  // ... load data
}
```

### Pages Requiring Specific Permissions

| Page | Required Permission |
|------|-------------------|
| `pages/admin/userManage` | `userManagement` |
| Statistics pages | `statistics` |
| Question management | `questionManagement` |
| Export functionality | `exportData` |

## Sub-Admin Restrictions (Server-Side)

Sub-admins CANNOT:

1. Promote users to admin (`updateUserRole` with role='admin')
2. Modify other admin accounts (`updateUserInfo` / `updateUserRole` targeting admins)
3. Manage other sub-admins (`upgradeToSubAdmin` / `deleteSubAdmin` require main admin only)

These restrictions are enforced at the **cloud function level**, not just frontend checks.

```javascript
// Server-side permission check pattern in cloud functions:
if (caller.adminType !== 'main') {
  // For sub-admin specific restrictions:
  // - Cannot upgrade to sub-admin
  // - Cannot demote sub-admins
  // - Cannot promote users to admin role
  return { code: 403, message: '无此操作权限' };
}
```

## Permission Inheritance

- **Main Admin**: Inherits ALL permissions automatically
- **Sub Admin**: Only has explicitly granted permissions
- **User**: No admin permissions, only self-service operations

## Common Permission Scenarios

### Scenario 1: New Sub-Admin Creation
```
1. Main admin clicks "提升" on a regular user
2. Permission modal opens with 4 checkboxes (all default: true)
3. Main admin selects desired permissions
4. At least one must be selected (validated client + server side)
5. upgradeToSubAdmin cloud function is called
```

### Scenario 2: Sub-Admin Accessing userManage Page
```
1. Sub-admin navigates to userManage
2. checkPermission('userManagement') is called
3. If false → permission denied modal + navigate back
4. If true → page loads with limited actions (no add/edit/delete/promote)
```

### Scenario 3: Permission Revocation
```
1. Main admin demotes sub-admin (deleteSubAdmin)
2. role → "user", adminType + permissions fields removed
3. All admin permissions immediately revoked
```
