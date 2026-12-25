---
name: wechat-miniprogram-user-management
description: >
  This skill should be used when working on the user management module of a WeChat Mini Program (微信小程序)
  that uses WeChat Cloud Development (微信云开发). It covers user registration with admin review workflow,
  user login/logout, role-based access control (main admin, sub admin, student), sub-admin permission management,
  user CRUD operations, registration application review (approve/reject), and user practice/exam record queries.
  Trigger keywords include: 微信小程序, 用户管理, 用户审核, 用户注册, 用户登录, 子管理员, 权限管理,
  user management, admin review, registration approval, role management, WeChat Mini Program.
---

# WeChat Mini Program User Management Module

## Overview

This skill provides the complete architecture, workflows, and APIs for the user management module
of a WeChat Mini Program built on WeChat Cloud Development (微信云开发). The module implements
a full lifecycle: registration → admin review → role assignment → permission control.

## Architecture

```
Frontend Pages (miniprogram/pages/admin/)
├── userManage.js/wxml/wxss    → Main admin dashboard for user management
└── userRecord/userRecord.*    → Individual user's practice/exam history

Backend Cloud Functions (cloudfunctions/)
├── registerUser/              → Submit registration (pending review)
├── userLogin/                 → Authenticate with username/password
├── addUser/                   → Admin directly adds a user
├── deleteUser/                → Admin deletes a user
├── updateUserInfo/            → Update username/password/profile
├── updateUserRole/            → Admin changes role or resets password
├── getUserInfo/               → Fetch user details
├── getUserRecords/            → Fetch user's practice/exam records
├── approveRegistration/       → Approve pending registration
├── rejectRegistration/        → Reject pending registration
├── upgradeToSubAdmin/         → Promote user to sub-admin
└── deleteSubAdmin/            → Demote sub-admin to regular user

Data Collections (WeChat Cloud Database)
├── users                      → User accounts
├── registrationApplications   → Pending registration applications
└── papers                     → Practice/exam answer records
```

## When to Use This Skill

Activate this skill when the user's request involves ANY of the following:

1. **WeChat Mini Program context** - Any modification to this 微信小程序 project
2. **User management** - Adding, editing, deleting, or querying users
3. **Registration workflow** - User registration, admin review, approve/reject logic
4. **Role-based access** - Main admin, sub admin, student role modifications
5. **Permission system** - Sub-admin permission assignment/checking
6. **User records** - Viewing practice/exam history for specific users
7. **Login/Auth** - Authentication flow, password management
8. **Cloud functions** - Any changes to the 12 user-related cloud functions

## Core Workflows

### Workflow 1: User Registration (with Admin Review)

```
User submits registration (registerUser)
    ↓
Admin sees pending count badge on userManage page
    ↓
Admin filters by "待审核" status
    ↓
Admin clicks "通过" (approveRegistration) or "拒绝" (rejectRegistration)
    ↓
User status updated in both users and registrationApplications collections
```

### Workflow 2: Role Management

```
Main Admin Actions:
  - Promote user → sub-admin (upgradeToSubAdmin) with selected permissions
  - Demote sub-admin → user (deleteSubAdmin)
  - Edit any user info

Sub Admin Actions (limited by assigned permissions):
  - userManagement: view user list, approve/reject
  - questionManagement: manage question banks
  - statistics: view statistics reports
  - exportData: export Excel data

Regular User Actions:
  - View own practice/exam records only
```

### Workflow 3: Permission Checking

The frontend uses `app.checkPermission(permissionName)` to gate access:

```javascript
// Example in userManage.js
if (!app.checkPermission('userManagement')) {
  wx.showModal({
    title: '提示',
    content: '您没有用户管理权限',
    showCancel: false,
    success: () => wx.navigateBack()
  });
  return;
}
```

## Reference Files

For detailed technical information, load the following reference files as needed:

- `references/schema.md` - Complete database schema for users, registrationApplications, papers
- `references/cloud-functions.md` - Full API documentation for all 12 cloud functions
- `references/permissions.md` - Role-based access control system details
- `references/frontend-flow.md` - Frontend page interaction logic and UI states
