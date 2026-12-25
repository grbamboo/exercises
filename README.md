# 在线题库小程序

基于微信云开发的在线题库小程序，支持题库管理、随机抽题练习/考试、用户权限管理、自动评分和统计报表。

## 功能特性

### 用户系统
- 用户登录/注册（支持微信授权或账号密码）
- 权限分级：管理员（可管理用户、题库、查看统计）和普通用户（仅做题）
- 管理员功能：添加/删除用户、重置密码、分配权限

### 题库管理
- 支持题目类型：单选题、多选题、填空题、判断题、简答题
- 管理员可上传题库（通过Excel模板导入）、删除题库
- 题库存储于云数据库，支持按分类或难度筛选

### 做题功能
- 随机抽题：根据设置的数量，从题库中随机抽取题目组成练习或试卷
- 自动评分：选择题、判断题、填空题（关键词匹配）自动判分；简答题需管理员手动评分
- 提交后即时显示答案和解析
- 支持练习模式（显示答案）和考试模式（不显示答案）

### 统计报表（管理员端）
- 记录每个用户每日答题得分、正确率、做题数量
- 可视化报表展示趋势和数据

## 技术栈

- **前端**：微信小程序框架（WXML、WXSS、JavaScript）
- **后端**：微信云开发（云函数、云数据库、云存储）
- **云函数语言**：JavaScript (Node.js环境)
- **数据库**：云开发数据库（基于MongoDB）

## 环境信息

- AppID: wx43382ba82c2548f9
- 云环境ID: cloud1-9g0dohr7816228a7

## 项目结构

```
online-question-bank/
├── miniprogram/                  # 小程序前端代码
│   ├── pages/                    # 页面文件
│   │   ├── login/                # 登录页
│   │   ├── register/             # 注册页
│   │   ├── home/                 # 首页
│   │   ├── practice/             # 练习页
│   │   ├── result/               # 结果页
│   │   └── admin/                # 管理后台
│   │       ├── userManage/       # 用户管理
│   │       ├── addUser/          # 添加用户
│   │       └── editUser/         # 编辑用户
│   ├── app.js                    # 小程序主入口
│   ├── app.json                  # 小程序配置
│   ├── app.wxss                  # 全局样式
│   └── sitemap.json              # 站点地图配置
├── cloudfunctions/               # 云函数代码
│   ├── userLogin/                # 用户登录
│   ├── registerUser/             # 用户注册
│   ├── addUser/                  # 管理员添加用户
│   ├── deleteUser/              # 管理员删除用户
│   ├── updateUserRole/           # 更新用户角色/密码
│   ├── getQuestions/             # 获取题库/题目
│   ├── uploadQuestions/          # 导入题库
│   ├── deleteQuestionBank/       # 删除题库
│   ├── generatePaper/            # 生成试卷
│   ├── submitAnswers/            # 提交答案
│   ├── getAnswerDetails/         # 获取答题详情
│   └── getStatistics/            # 获取统计数据
├── project.config.json           # 项目配置
└── README.md                     # 项目说明
```

## 数据库集合设计

### users（用户信息）
```javascript
{
  _id: String,              // 用户ID
  username: String,         // 用户名
  password: String,         // 密码哈希
  role: String,            // 角色：'admin' 或 'user'
  openid: String,          // 微信openid
  createTime: Date,        // 创建时间
  updateTime: Date,        // 更新时间
  lastLoginTime: Date      // 最后登录时间
}
```

### question_banks（题库元数据）
```javascript
{
  _id: String,             // 题库ID
  name: String,            // 题库名称
  category: String,        // 分类
  questionCount: Number,   // 题目数量
  typeCount: Object,       // 类型统计
  createTime: Date,        // 创建时间
  updateTime: Date         // 更新时间
}
```

### questions（题目详情）
```javascript
{
  _id: String,             // 题目ID
  bankId: String,          // 题库ID
  bankName: String,        // 题库名称
  type: String,            // 题目类型：'single', 'multiple', 'fill', 'judge', 'essay'
  question: String,        // 题干
  options: Array,          // 选项（单选/多选）
  answer: String,          // 答案
  explanation: String,     // 解析
  difficulty: String,      // 难度：'easy', 'medium', 'hard'
  createTime: Date         // 创建时间
}
```

### answer_records（答题记录）
```javascript
{
  _id: String,             // 记录ID
  openid: String,          // 用户openid
  paperId: String,         // 试卷ID
  questionId: String,      // 题目ID
  userAnswer: String,      // 用户答案
  correctAnswer: String,   // 正确答案
  isCorrect: Boolean,      // 是否正确
  score: Number,           // 得分
  createTime: Date         // 创建时间
}
```

### statistics（每日统计）
```javascript
{
  _id: String,             // 统计ID
  openid: String,          // 用户openid
  date: Date,              // 日期
  totalQuestions: Number,  // 总题数
  correctQuestions: Number,// 正确题数
  totalScore: Number,      // 总分
  practiceCount: Number,   // 练习次数
  createTime: Date,        // 创建时间
  updateTime: Date         // 更新时间
}
```

### papers（试卷记录）
```javascript
{
  _id: String,             // 试卷ID
  openid: String,          // 用户openid
  bankId: String,          // 题库ID
  bankName: String,        // 题库名称
  mode: String,            // 模式：'practice' 或 'exam'
  questionCount: Number,   // 题目数量
  questions: Array,        // 题目列表
  answers: Object,         // 用户答案
  answerDetails: Array,    // 答题详情
  score: Number,           // 得分
  correctCount: Number,    // 正确题数
  duration: Number,        // 用时（秒）
  status: String,          // 状态：'in_progress' 或 'completed'
  createTime: Date,        // 创建时间
  submitTime: Date         // 提交时间
}
```

## Excel导入模板格式

导入题库需要使用Excel文件，包含以下列：

| 列名 | 说明 | 必填 | 示例 |
|------|------|------|------|
| 题目 | 题干 | 是 | 微信小程序云开发属于哪种服务？ |
| 类型 | 题目类型 | 是 | 单选/多选/填空/判断/简答 |
| 答案 | 正确答案 | 是 | A（单选）或 AB（多选）或 具体答案 |
| 选项A | 选项内容 | 否 | PaaS |
| 选项B | 选项内容 | 否 | SaaS |
| 选项C | 选项内容 | 否 | IaaS |
| 选项D | 选项内容 | 否 | BaaS |
| 解析 | 答案解析 | 否 | 微信小程序云开发属于BaaS服务... |
| 难度 | 难度等级 | 否 | 简单/中等/困难 |

**注意事项：**
- 单选题答案填写选项字母（如：A）
- 多选题答案填写多个选项字母（如：AB）
- 判断题答案填写：正确 或 错误
- 填空题答案填写关键词，多个关键词用逗号分隔
- 简答题答案填写参考答案

## 部署步骤

### 1. 环境准备

1. 安装微信开发者工具
2. 注册微信小程序账号，获取AppID
3. 开通微信云开发服务，获取云环境ID

### 2. 项目配置

1. 打开微信开发者工具
2. 导入本项目代码
3. 修改 `project.config.json` 中的 AppID 和云环境ID
4. 修改 `miniprogram/app.js` 中的云环境ID

### 3. 初始化云开发

1. 在微信开发者工具中，点击"云开发"按钮
2. 创建云环境，记录云环境ID
3. 在云环境中创建数据库集合：
   - users
   - question_banks
   - questions
   - answer_records
   - statistics
   - papers

### 4. 部署云函数

1. 在微信开发者工具中，右键 `cloudfunctions` 文件夹
2. 依次右键每个云函数文件夹，选择"上传并部署：云端安装依赖"
3. 等待所有云函数部署完成

### 5. 创建管理员账号

首次部署后，需要创建管理员账号。可以通过以下方式：

**方式一：直接在数据库中插入**
```javascript
// 在云开发控制台的数据库中，向users集合插入一条记录
{
  "username": "admin",
  "password": "$2a$10$N9qo8uLOickgx2ZMRZoMy...（bcrypt加密后的密码）",
  "role": "admin",
  "openid": "",
  "createTime": new Date(),
  "updateTime": new Date(),
  "lastLoginTime": null
}
```

**方式二：通过注册接口**
1. 先注册一个普通账号
2. 在云开发控制台的数据库中，将该用户的role字段改为"admin"

### 6. 导入题库

1. 准备Excel格式的题库文件
2. 使用管理员账号登录小程序
3. 进入管理后台 -> 题库管理 -> 导入题库
4. 选择Excel文件，输入题库名称，完成导入

## 云函数列表及说明

| 云函数 | 功能 | 权限要求 |
|--------|------|----------|
| userLogin | 用户登录验证 | 无 |
| registerUser | 用户注册 | 无 |
| addUser | 管理员添加用户 | 管理员 |
| deleteUser | 管理员删除用户 | 管理员 |
| updateUserRole | 更新用户角色/密码 | 管理员 |
| getQuestions | 获取题库/题目 | 无 |
| uploadQuestions | 导入题库 | 管理员 |
| deleteQuestionBank | 删除题库 | 管理员 |
| generatePaper | 生成试卷 | 无 |
| submitAnswers | 提交答案 | 无 |
| getAnswerDetails | 获取答题详情 | 无 |
| getStatistics | 获取统计数据 | 管理员/个人 |

## 使用说明

### 普通用户

1. **登录/注册**
   - 使用用户名密码登录
   - 或使用微信授权登录

2. **开始练习**
   - 在首页选择题库
   - 设置题目数量、类型、模式
   - 开始答题

3. **查看结果**
   - 提交后自动评分
   - 查看得分、正确率
   - 查看详细答案和解析

### 管理员

1. **用户管理**
   - 添加新用户
   - 删除用户
   - 修改用户角色
   - 重置用户密码

2. **题库管理**
   - 导入Excel题库
   - 删除题库
   - 查看题库详情

3. **统计报表**
   - 查看整体统计数据
   - 查看用户答题趋势
   - 查看题目统计

## 注意事项

1. **云函数部署**
   - 每次修改云函数代码后，需要重新上传部署
   - 确保在"上传并部署：云端安装依赖"模式下部署

2. **数据库安全**
   - 生产环境中应设置数据库安全规则
   - 限制普通用户的写权限

3. **密码安全**
   - 密码使用bcrypt加密存储
   - 重置密码功能谨慎使用

4. **Excel导入**
   - 确保Excel格式正确
   - 题目数量不宜过多，建议每次导入不超过1000题

5. **权限控制**
   - 敏感操作在云函数中验证权限
   - 前端也应做相应的权限检查

## 常见问题

### Q1: 云函数调用失败
A: 检查云函数是否已正确部署，云环境ID是否正确配置。

### Q2: 登录时提示"无权限操作"
A: 检查用户角色是否为"admin"，确保数据库中users集合的role字段正确。

### Q3: 导入题库失败
A: 检查Excel格式是否符合要求，特别是列名和数据格式。

### Q4: 统计数据不准确
A: 确保submitAnswers云函数正确执行，检查statistics集合是否有数据。

## 许可证

本项目仅供学习和参考使用。

## 联系方式

如有问题，请提交Issue或联系开发者。
