/**
 * 保管箱自定义密钥的本地存储与编码。
 *
 * 密钥只存在用户自己的浏览器里：服务端只保存盐和校验密文，密钥本身永不上传存储。
 * 每次保管箱请求把它放进 X-Vault-Key 请求头（Base64 编码的 UTF-8 字节）。
 */

const STORAGE_KEY = 'vault-key'

/** 读取本机保存的保管箱密钥（没有则返回空串）。 */
export function getVaultKey(): string {
  try {
    return localStorage.getItem(STORAGE_KEY) || ''
  } catch {
    return ''
  }
}

/** 保存本机保管箱密钥。传空串等价于清除。 */
export function setVaultKey(key: string): void {
  try {
    if (!key) {
      localStorage.removeItem(STORAGE_KEY)
      return
    }
    localStorage.setItem(STORAGE_KEY, key)
  } catch {
    // 隐私模式 / 存储被禁用：忽略，保管箱仍可用（只是无法保存密钥）
  }
}

/** 清除本机保管箱密钥。 */
export function clearVaultKey(): void {
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    // ignore
  }
}

/**
 * 把密钥编码成可以放进 HTTP 头的 Base64。
 *
 * HTTP 头只能安全承载 ASCII，而用户自设密钥可能是任意 Unicode，
 * 所以按 UTF-8 编成字节再 Base64 —— 与后端
 * java.util.Base64.getEncoder().encodeToString(key.getBytes(UTF_8)) 一致。
 *
 * btoa() 直接对中文会抛 InvalidCharacterError，这里手动做 UTF-8 编码。
 */
export function encodeVaultKey(raw: string): string {
  if (!raw) return ''
  const bytes = new TextEncoder().encode(raw)
  let binary = ''
  for (const b of bytes) binary += String.fromCharCode(b)
  return btoa(binary)
}
