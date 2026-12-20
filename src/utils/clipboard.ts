/**
 * 剪贴板工具：带自动清空的安全复制。
 * <p>行为：</p>
 * <ul>
 *   <li>复制文本到剪贴板</li>
 *   <li>在指定延迟后自动清空剪贴板</li>
 *   <li>多次复制时：先取消上一次的清空计时器，只保护最新一次的内容</li>
 *   <li>清空前会校验剪贴板内容是否还和当初复制的一致，避免误清用户后续自己复制的内容</li>
 *   <li>页面卸载（pagehide）时尽力清空尚未到期的敏感内容</li>
 * </ul>
 */

let currentClearTimer: ReturnType<typeof setTimeout> | undefined
let lastCopiedText: string | null = null
let unloadHooked = false

async function clearIfStillCopied(text: string): Promise<void> {
  try {
    // 校验：只有剪贴板里还放的是我们当初复制的内容时才清空
    // 避免误清用户后续自己复制的内容
    const current = await navigator.clipboard.readText()
    if (current === text) {
      await navigator.clipboard.writeText('')
    }
  } catch {
    // 读取或清空失败（权限问题等），静默忽略
  }
}

function clearOnPageHide() {
  if (currentClearTimer !== undefined) {
    clearTimeout(currentClearTimer)
    currentClearTimer = undefined
  }
  const text = lastCopiedText
  lastCopiedText = null
  if (!text) return
  // 页面卸载阶段的异步剪贴板 API 可能被浏览器拒绝，尽力而为
  try {
    void clearIfStillCopied(text)
  } catch {
    // ignore
  }
}

function hookUnloadOnce() {
  if (unloadHooked || typeof window === 'undefined') return
  unloadHooked = true
  window.addEventListener('pagehide', clearOnPageHide)
}

/**
 * 复制并启动自动清空。
 * @param text 要复制的文本
 * @param delayMs 自动清空延迟（毫秒），默认 30 秒
 * @returns 是否成功复制
 */
export async function copyWithAutoClear(
  text: string,
  delayMs: number = 30_000
): Promise<boolean> {
  try {
    // 取消上一次的清空计时器（如果还没触发）
    if (currentClearTimer !== undefined) {
      clearTimeout(currentClearTimer)
      currentClearTimer = undefined
    }
    hookUnloadOnce()

    await navigator.clipboard.writeText(text)
    lastCopiedText = text

    const timer = setTimeout(async () => {
      try {
        // 若期间又有新的复制，新的复制已经接管保护，这里不再处理
        if (lastCopiedText !== text) return
        await clearIfStillCopied(text)
      } finally {
        // 只有当前计时器仍是自己时才复位全局状态，避免误清后续复制的状态
        if (currentClearTimer === timer) {
          currentClearTimer = undefined
          lastCopiedText = null
        }
      }
    }, delayMs)
    currentClearTimer = timer

    return true
  } catch {
    return false
  }
}
