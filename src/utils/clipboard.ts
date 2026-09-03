/**
 * 剪贴板工具：带自动清空的安全复制。
 * <p>行为：</p>
 * <ul>
 *   <li>复制文本到剪贴板</li>
 *   <li>在指定延迟后自动清空剪贴板</li>
 *   <li>多次复制时：取消上一次的清空计时器，只保护最新一次的内容</li>
 *   <li>清空前会校验剪贴板内容是否还和当初复制的一致，避免误清用户后续自己复制的内容</li>
 * </ul>
 */

let currentClearTimer: ReturnType<typeof setTimeout> | undefined
let lastCopiedText: string | null = null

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

    await navigator.clipboard.writeText(text)
    lastCopiedText = text

    currentClearTimer = setTimeout(async () => {
      try {
        // 校验：只有剪贴板里还放的是我们当初复制的内容时才清空
        // 避免误清用户后续自己复制的内容
        const current = await navigator.clipboard.readText()
        if (current === lastCopiedText) {
          await navigator.clipboard.writeText('')
        }
      } catch {
        // 读取或清空失败（权限问题等），静默忽略
      } finally {
        currentClearTimer = undefined
        lastCopiedText = null
      }
    }, delayMs)

    return true
  } catch {
    return false
  }
}
