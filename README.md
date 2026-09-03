# 百宝箱 - 前端

> React 18 + TypeScript + Vite + Ant Design 5

## 技术栈

- **React** 18 + **TypeScript** 5
- **Vite** 5（构建）
- **Ant Design** 5（UI 组件库）
- **React Router** 6（路由）
- **Zustand** 4（状态管理，带 localStorage 持久化）
- **Axios**（HTTP 客户端，带 JWT 拦截器）
- **dayjs**（日期处理）

## 环境要求

- Node.js ≥ 18（推荐 20+）
- npm ≥ 9（或 pnpm / yarn）

## 快速开始

```bash
# 1. 安装依赖
npm install

# 2. 启动开发服务器
npm run dev
# 默认 http://localhost:5173

# 3. 生产构建
npm run build
# 输出到 dist/ 目录
```

## 配置

`.env` 文件（Vite 自动加载）：

```env
VITE_API_BASE_URL=http://localhost:8080/api
```

只有 `VITE_` 开头的变量会被暴露给前端代码。

## 目录结构

```
src/
├── main.tsx              # 入口
├── App.tsx               # 根组件，挂载 Router
├── router/               # 路由配置（含权限守卫）
├── api/                  # HTTP 客户端 + 各模块 API
│   ├── client.ts         # axios 实例 + 拦截器
│   ├── auth.ts           # 认证 API
│   ├── user.ts           # 用户管理 API（管理员）
│   ├── group.ts          # 用户组 API（管理员）
│   ├── vault.ts          # 保管箱 API
│   └── types.ts          # 共享类型定义
├── store/                # Zustand 状态
│   └── authStore.ts      # 当前用户 + token
├── layouts/              # 布局
│   └── MainLayout.tsx    # 主布局（侧边栏 + 顶部）
├── components/           # 公共组件
│   └── PasswordField.tsx # 密码输入/显示切换
├── pages/                # 页面
│   ├── Login.tsx
│   ├── Register.tsx
│   ├── Profile.tsx
│   ├── Vault/
│   │   ├── List.tsx
│   │   ├── Apps.tsx
│   │   ├── ItemForm.tsx
│   │   └── ItemDetail.tsx
│   └── Admin/
│       ├── Users.tsx
│       └── Groups.tsx
└── styles/global.css     # 全局样式
```

## 路由权限

- `/login`、`/register`：公开
- `/vault/*`、`/profile`：需登录
- `/admin/*`：需 ADMIN 角色

## 关键设计

**JWT 注入**：`api/client.ts` 的请求拦截器自动从 localStorage 取 token 注入 `Authorization: Bearer xxx`。

**401 处理**：响应拦截器发现 401 时清空 token 并跳转到 `/login`。

**错误提示**：所有非 0 业务码、非 2xx HTTP 状态都会通过 `message.error` 提示用户。

**批量显示密码**：列表页有"显示所有密码"开关，向后端发 `?reveal=true`，整页一次性返回明文。逐条显示走 `/reveal` 接口，单独写审计日志。
