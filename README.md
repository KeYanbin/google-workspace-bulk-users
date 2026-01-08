# Google Workspace 批量添加用户工具

使用 Google Admin SDK Directory API 批量创建 Google Workspace 用户账号。

## 📋 前置条件

1. **Google Workspace 管理员权限** - 需要超级管理员账号
2. **Google Cloud 项目** - 已启用 Admin SDK API
3. **服务账号** - 配置了域范围委托权限

## 🚀 快速开始

### 1. 安装依赖

```bash
npm install
```

### 2. 配置 Google Cloud

#### 2.1 创建服务账号

1. 访问 [Google Cloud Console](https://console.cloud.google.com/)
2. 创建新项目或选择现有项目
3. 启用 **Admin SDK API**：
   - 导航到 `API 和服务` → `启用 API 和服务`
   - 搜索 `Admin SDK API` 并启用
4. 创建服务账号：
   - 导航到 `IAM 和管理` → `服务账号`
   - 点击 `创建服务账号`
   - 输入名称，如 `bulk-user-creator`
   - 点击 `创建并继续` → `完成`
5. 下载密钥：
   - 点击创建的服务账号
   - 切换到 `密钥` 标签
   - 点击 `添加密钥` → `创建新密钥` → `JSON`
   - 下载并保存为项目根目录的 `credentials.json`

#### 2.2 配置域范围委托

1. 记录服务账号的 **客户端 ID**（在服务账号详情页）
2. 访问 [Google Admin Console](https://admin.google.com/)
3. 导航到 `安全性` → `访问权限和数据控制` → `API 控制` → `管理域范围委托`
4. 点击 `添加新的委托`
5. 填写：
   - **客户端 ID**: 服务账号的客户端 ID
   - **OAuth 作用域**: `https://www.googleapis.com/auth/admin.directory.user`
6. 点击 `授权`

### 3. 配置环境变量

复制环境变量模板：

```bash
cp .env.example .env
```

编辑 `.env` 文件：

```env
# 服务账号密钥文件路径
GOOGLE_APPLICATION_CREDENTIALS=./credentials.json

# 用于委托的管理员邮箱 (必须是超级管理员)
ADMIN_EMAIL=admin@yourdomain.com

# 用户数据 CSV 文件路径
USERS_CSV_PATH=./users.csv
```

### 4. 准备用户数据

编辑 `users.csv` 文件，格式如下：

```csv
firstName,lastName,email,password,orgUnitPath,phone,department,title
三,张,zhangsan@yourdomain.com,SecurePass123!,/,+86 138xxxx1234,技术部,软件工程师
四,李,lisi@yourdomain.com,SecurePass456!,/Sales,+86 139xxxx5678,销售部,销售经理
```

| 字段 | 必填 | 说明 |
|------|:----:|------|
| firstName | ✅ | 名 |
| lastName | ✅ | 姓 |
| email | ✅ | 邮箱地址 |
| password | ✅ | 密码 (8-100 字符) |
| orgUnitPath | ❌ | 组织单位路径 (默认 `/`) |
| phone | ❌ | 电话号码 |
| department | ❌ | 部门 |
| title | ❌ | 职位 |

### 5. 运行

```bash
# 模拟运行 (验证数据，不实际创建用户)
npm run dry-run

# 实际创建用户
npm start
```

## 📖 命令行参数

| 参数 | 说明 |
|------|------|
| `--dry-run` | 模拟运行，仅验证数据不创建用户 |
| `--help`, `-h` | 显示帮助信息 |

## ⚠️ 注意事项

1. **密码安全**：用户首次登录会被要求修改密码
2. **API 限流**：大量创建时会自动处理限流，使用指数退避重试
3. **组织单位**：`orgUnitPath` 必须是已存在的组织单位路径
4. **邮箱冲突**：如果邮箱已存在，创建会失败

## 🔧 故障排除

### 认证失败

- 检查凭据文件路径是否正确
- 确认域范围委托已配置
- 验证 OAuth 作用域是否正确

### API 403 错误

- 确认管理员邮箱有超级管理员权限
- 检查服务账号的客户端 ID 是否已授权

### 用户创建失败

- 检查邮箱域名是否已添加到 Workspace
- 确认组织单位路径存在
- 验证密码符合复杂度要求

## 🗑️ 批量删除用户

删除功能使用与创建相同的 `users.csv` 文件，根据 `email` 字段批量删除用户。

### 运行删除命令

```bash
# 模拟运行（验证数据，不实际删除）
npm run delete:dry-run

# 实际删除用户
npm run delete
```

### 命令行参数

| 参数 | 说明 |
|------|------|
| `--dry-run` | 模拟运行，仅验证数据不删除用户 |
| `--help`, `-h` | 显示帮助信息 |

### ⚠️ 注意事项

1. **操作不可逆**：删除用户后数据无法恢复，请谨慎操作
2. **建议先模拟**：正式删除前务必使用 `--dry-run` 验证
3. **用户不存在**：如用户已删除或不存在，会标记为失败但不影响其他用户

