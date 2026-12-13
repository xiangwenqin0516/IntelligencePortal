/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

// 注意：antd 5 自带类型（node_modules/antd/es/**/*.d.ts）。
// 之前 node_modules 安装不完整、缺 .d.ts，这里用 `declare module 'antd'` 把所有导出
// 兜底成 any 绕过；类型补齐后已移除该声明，否则会把 antd 的真实类型全部吃掉。
