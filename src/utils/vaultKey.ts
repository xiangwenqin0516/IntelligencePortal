/**
 * 保管箱自定义密钥的本地存储与编码。
 *
 * 密钥只存在用户自己的浏览器里：服务端只保存盐和校验密文，密钥本身永不上传存储。
 * 每次保管箱请求把它放进 X-Vault-Key 请求头（Base64 编码的 UTF-8 字节）。
 */

const STORAGE_KEY = 'vault-key'
const SLOT_PREFIX = 'vault-key:'
// zustand persist 存登录态的键（与 authStore 的 name 一致）
const AUTH_STATE_KEY = 'intelligence-auth'

/**
 * 当前登录账号的 id。
 *
 * 保管箱密钥按账号分槽存放（槽位名带 user id）：同一台设备登录不同账号时，
 * A 的密钥不会被带到 B 的请求上去（否则会被服务端判成"密钥不正确"）。
 * 用 user id 而不是用户名做槽位，是因为用户可以改自己的用户名。
 */
function currentUserId(): string {
  try {
    const raw = localStorage.getItem(AUTH_STATE_KEY)
    if (!raw) return ''
    const parsed = JSON.parse(raw) as { state?: { user?: { id?: number | string } } }
    const id = parsed?.state?.user?.id
    return id === undefined || id === null ? '' : String(id)
  } catch {
    return ''
  }
}

/** 某个账号的保管箱密钥在本机的存储键 */
export function vaultKeyStorageKey(userId: string): string {
  return SLOT_PREFIX + userId
}

/** 读取本机保存的保管箱密钥（没有则返回空串）。 */
export function getVaultKey(): string {
  try {
    const uid = currentUserId()
    if (!uid) return ''
    // 兼容旧版本：以前是全局一把密钥，迁移到当前账号的槽位
    const legacy = localStorage.getItem(STORAGE_KEY)
    if (legacy) {
      localStorage.setItem(vaultKeyStorageKey(uid), legacy)
      localStorage.removeItem(STORAGE_KEY)
      return legacy
    }
    return localStorage.getItem(vaultKeyStorageKey(uid)) || ''
  } catch {
    return ''
  }
}

/** 保存本机保管箱密钥。传空串等价于清除。 */
export function setVaultKey(key: string): void {
  try {
    const uid = currentUserId()
    if (!key || !uid) return
    localStorage.setItem(vaultKeyStorageKey(uid), key)
  } catch {
    // 隐私模式 / 存储被禁用：忽略，保管箱仍可用（只是无法保存密钥）
  }
}

/** 清除本机保管箱密钥。 */
export function clearVaultKey(): void {
  try {
    const uid = currentUserId()
    if (uid) localStorage.removeItem(vaultKeyStorageKey(uid))
    // 顺手清掉旧版本的全局键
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
