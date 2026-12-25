# 数据库初始化指南

## 概述

本文档说明如何初始化在线题库小程序的数据库，包括创建集合、设置安全规则和创建默认管理员账号。

## 方法一：使用初始化脚本（推荐）

### 步骤

1. **创建临时云函数**
   - 在微信开发者工具中，右键 `cloudfunctions` 文件夹
   - 选择"新建Node.js云函数"，命名为 `initDatabase`
   - 将 `database/init.js` 中的代码复制到 `cloudfunctions/initDatabase/index.js`

2. **配置依赖**
   - 创建 `cloudfunctions/initDatabase/package.json`：
   ```json
   {
     "name": "initDatabase",
     "version": "1.0.0",
     "description": "数据库初始化",
     "main": "index.js",
     "dependencies": {
       "wx-server-sdk": "~2.6.3",
       "bcryptjs": "^2.4.3"
     }
   }
   ```

3. **部署云函数**
   - 右键 `cloudfunctions/initDatabase` 文件夹
   - 选择"上传并部署：云端安装依赖"

4. **调用云函数**
   - 在云开发控制台的云函数页面，找到 `initDatabase`
   - 点击"测试"按钮，输入空的测试参数
   - 点击"测试运行"按钮
   - 查看运行结果

5. **删除临时云函数**
   - 初始化完成后，可以删除 `initDatabase` 云函数

### 预期结果

初始化成功后，将返回类似以下信息：

```json
{
  "code": 200,
  "message": "数据库初始化完成",
  "data": {
    "collections": [
      {
        "name": "users",
        "status": "created"
      },
      {
        "name": "question_banks",
        "status": "created"
      },
      {
        "name": "questions",
        "status": "created"
      },
      {
        "name": "answer_records",
        "status": "created"
      },
      {
        "name": "statistics",
        "status": "created"
      },
      {
        "name": "papers",
        "status": "created"
      }
    ],
    "admin": {
      "status": "created",
      "username": "admin",
      "password": "admin123",
      "note": "请尽快修改默认密码"
    },
    "securityRules": {
      // 安全规则建议
    },
    "errors": []
  }
}
```

## 方法二：手动创建

### 步骤

1. **创建数据库集合**
   - 在微信开发者工具中，点击"云开发"
   - 进入"数据库"页面
   - 依次创建以下集合：
     - users
     - question_banks
     - questions
     - answer_records
     - statistics
     - papers
     - invitationCodes

2. **创建管理员账号**
   - 在 `users` 集合中，点击"添加记录"
   - 输入以下JSON：
   ```json
   {
     "username": "admin",
     "password": "$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy",
     "role": "admin",
     "openid": "",
     "createTime": {
       "$date": "2024-01-01T00:00:00.000Z"
     },
     "updateTime": {
       "$date": "2024-01-01T00:00:00.000Z"
     },
     "lastLoginTime": null,
     "adminType": "main",
     "permissions": {
       "userManagement": true,
       "questionManagement": true,
       "statistics": true,
       "exportData": true
     },
     "createdBy": null
   }
   ```
   - 注意：密码 `admin123` 的bcrypt哈希值
   - `adminType`: "main"表示主管理员，"sub"表示子管理员
   - `permissions`: 子管理员的权限配置

3. **设置安全规则**
   - 在"数据库"页面，点击"安全规则"
   - 为每个集合设置相应的安全规则（参考初始化脚本中的建议）

## 首次登录

使用创建的管理员账号登录：

- **用户名**: `admin`
- **密码**: `admin123`

**重要提示**：首次登录后，请立即修改默认密码！

## 数据库索引

为提高查询性能，建议创建以下索引：

### users 集合
- `username`: 唯一索引，用于登录查询
- `openid`: 唯一索引，用于微信登录查询

### questions 集合
- `bankId`: 普通索引，用于查询题库下的题目
- `bankId_type`: 复合索引，用于按题库和类型查询

### papers 集合
- `openid_status`: 复合索引，用于查询用户的试卷记录

### statistics 集合
- `openid_date`: 复合索引，用于查询用户的每日统计

### invitationCodes 集合
- `code_status`: 复合索引，用于邀请码查询
- `createdBy`: 普通索引，用于按创建者查询

### 创建索引方法

1. 在微信开发者工具的"数据库"页面
2. 选择对应的集合
3. 点击"索引管理"
4. 点击"添加索引"
5. 输入索引名称和字段

## 安全规则建议

### users 集合
```json
{
  "read": "auth != null && role == 'admin' || openid == auth.openid",
  "write": "auth != null && role == 'admin'"
}
```

### question_banks 集合
```json
{
  "read": "auth != null",
  "write": "auth != null && role == 'admin'"
}
```

### questions 集合
```json
{
  "read": "auth != null",
  "write": "auth != null && role == 'admin'"
}
```

### answer_records 集合
```json
{
  "read": "auth != null && role == 'admin' || openid == auth.openid",
  "write": "auth != null && role == 'admin' || openid == auth.openid"
}
```

### statistics 集合
```json
{
  "read": "auth != null && role == 'admin' || openid == auth.openid",
  "write": "auth != null && role == 'admin' || openid == auth.openid"
}
```

### papers 集合
```json
{
  "read": "auth != null && role == 'admin' || openid == auth.openid",
  "write": "auth != null && role == 'admin' || openid == auth.openid"
}
```

### invitationCodes 集合
```json
{
  "read": "auth != null && role == 'admin'",
  "write": "auth != null && role == 'admin'"
}
```

## 常见问题

### Q1: 调用初始化脚本失败
A: 检查云函数是否正确部署，确保bcryptjs依赖已安装。

### Q2: 默认密码登录失败
A: 确认密码哈希值是否正确，可以使用在线bcrypt验证工具测试。

### Q3: 安全规则设置后无法访问数据
A: 检查安全规则语法是否正确，确保auth.openid在用户登录后有值。

## 注意事项

1. **生产环境安全**
   - 务必修改默认管理员密码
   - 设置严格的安全规则
   - 定期备份重要数据

2. **数据迁移**
   - 如果从其他环境迁移数据，注意数据格式一致性
   - 检查_id字段是否冲突

3. **性能优化**
   - 合理创建数据库索引
   - 避免一次性查询大量数据
   - 使用分页查询

## 后续维护

1. **定期清理**
   - 清理过期的试卷记录
   - 清理无用的答题记录

2. **数据备份**
   - 定期备份users集合（用户数据）
   - 定期备份question_banks和questions集合（题库数据）

3. **监控**
   - 监控数据库存储使用量
   - 监控API调用次数和配额
