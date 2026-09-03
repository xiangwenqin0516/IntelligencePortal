/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

// antd 5 应当自带类型，但 npmmirror 上部分包缺 .d.ts。
// 用 module 声明把所有导出兜底为 any，绕过类型缺失。
declare module 'antd'
declare module 'antd/locale/zh_CN'
