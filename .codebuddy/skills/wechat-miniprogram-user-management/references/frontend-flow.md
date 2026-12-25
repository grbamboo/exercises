# Frontend Page Flow

## userManage Page (`miniprogram/pages/admin/userManage`)

### Data Loaded

| Data Field | Source | Description |
|------------|--------|-------------|
| `users` | `getStatistics(type:'userlist')` | Filtered user list |
| `pendingCount` | `registrationApplications` count query | Badge count |
| `overview` | `getStatistics(type:'overview')` | Stat cards |
| `dailyStats` | `getStatistics(type:'daily')` | Bar chart data |
| `historyList` | `getStatistics(type:'history')` | Recent activity table |
| `questionBanks` | `getQuestions(action:'banks')` | Question bank list |

### UI States & Actions by User Status

#### Pending Users (`status === 'pending'`)
- Display: role badge + status badge (黄色 "待审核")
- Actions: **通过** (onApprove) | **拒绝** (onReject)
- Navigates to `approveRegistration` / `rejectRegistration` cloud functions

#### Approved Regular Users (`status === 'approved'` + `role === 'user'`)
- Display: role badge "学员"
- Actions: **提升** (onUpgradeToSubAdmin) | **删除** (onDeleteUser)
- "提升" opens the Sub-Admin permission modal

#### Approved Sub-Admins (`status === 'approved'` + `adminType === 'sub'`)
- Display: role badge "子管理员" (green)
- Actions: **编辑** (onEditUser) | **降级** (onDemoteToUser)
- "降级" calls `deleteSubAdmin`

#### Main Admin (`adminType === 'main'`)
- Display: role badge "主管理员" (blue)
- Actions: **编辑** (onEditUser) only

### Status Filter Bar
- Buttons: 全部 | 待审核 | 已通过 | 已拒绝
- `filterStatus` determines which users to show client-side
- "待审核" button shows a red badge with `pendingCount`

### Sub-Admin Promotion Modal
- Opens when clicking "提升" on a regular user
- Shows 4 permission checkboxes (all checked by default):
  - 用户管理 (`userManagement`)
  - 题库管理 (`questionManagement`)
  - 统计报表 (`statistics`)
  - 导出数据 (`exportData`)
- Validates at least one permission selected
- Calls `upgradeToSubAdmin` on confirm

### Key Methods

| Method | Description |
|--------|-------------|
| `loadUsers()` | Fetch and render user list |
| `loadPendingCount()` | Query registrationApplications for pending count |
| `filterUsers(status)` | Client-side filter by registration status |
| `onApprove(e)` | Call approveRegistration with applicationId |
| `onReject(e)` | Show reason input, call rejectRegistration |
| `onUpgradeToSubAdmin(e)` | Open permission modal for selected user |
| `onDemoteToUser(e)` | Confirm dialog → call deleteSubAdmin |
| `onDeleteUser(e)` | Confirm dialog → call deleteUser |
| `onEditUser(e)` | Navigate to edit page |
| `onViewRecord(e)` | Navigate to userRecord page |

---

## userRecord Page (`miniprogram/pages/admin/userRecord`)

### Route Parameters
- `openid`: Target user's OpenID (required)
- `username`: Display name (required, URL-encoded)

### Data Loaded
- `practiceList` from `getUserRecords` → `practiceList`
- `examList` from `getUserRecords` → `examList`

### Processed Fields (per record)
- `submitTimeStr`: Formatted datetime `YYYY-MM-DD HH:mm`
- `accuracy`: `Math.round((correctCount / totalQuestions) * 100)`
- `durationStr`: Formatted duration `X分Y秒`

### Tabs
- Tab 0: 练习记录 (Practice Records)
- Tab 1: 考试记录 (Exam Records)

### Detail Navigation
- Clicking a record calls `onViewDetail`
- Navigates to `/pages/result/result?paperId=xxx`

### Key Methods

| Method | Description |
|--------|-------------|
| `loadRecords()` | Fetch practice & exam records via getUserRecords |
| `switchTab(e)` | Switch between practice and exam tabs |
| `onViewDetail(e)` | Navigate to result detail page |

---

## Page Navigation Map

```
userManage (Main Admin Page)
├── [添加用户] → /pages/admin/addUser/addUser
├── [编辑] → /pages/admin/editUser/editUser?id=&username=&role=
├── [提升] → Modal (sub-admin permissions)
├── [通过] → approveRegistration cloud function
├── [拒绝] → rejectRegistration cloud function (with reason input)
└── [用户记录] → userRecord?openid=&username=

userRecord (Per-User Records)
└── [查看详情] → /pages/result/result?paperId=
```

---

## Error Handling Patterns

### Cloud Function Call Pattern

```javascript
wx.cloud.callFunction({
  name: 'functionName',
  data: { ... }
}).then(res => {
  if (res.result.code === 200) {
    wx.showToast({ title: '操作成功', icon: 'success' });
    // Reload data
  } else {
    wx.showModal({
      title: '错误',
      content: res.result.message || '操作失败',
      showCancel: false
    });
  }
}).catch(err => {
  wx.showModal({
    title: '错误',
    content: '网络请求失败，请稍后重试',
    showCancel: false
  });
});
```

### Confirmation Pattern (Delete/Demote)

```javascript
wx.showModal({
  title: '确认操作',
  content: '确定要执行此操作吗？此操作不可撤销。',
  success: (res) => {
    if (res.confirm) {
      // Proceed with the action
    }
  }
});
```

### Loading State

```javascript
onLoad() {
  wx.showLoading({ title: '加载中...' });
  // ... load data
  wx.hideLoading();
}
```
