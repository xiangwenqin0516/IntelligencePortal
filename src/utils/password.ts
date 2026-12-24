/**
 * 本地强密码生成（不经过后端）。
 *
 * 生成的密码保证至少包含：小写字母、大写字母、数字、符号 各一个；
 * 随机数优先用 crypto.getRandomValues，不可用时退回 Math.random。
 */

const LOWER = 'abcdefghijkmnopqrstuvwxyz'
const UPPER = 'ABCDEFGHJKLMNPQRSTUVWXYZ'
const DIGITS = '23456789'
const SYMBOLS = '!@#$%^&*-_=+?'

const SETS = [LOWER, UPPER, DIGITS, SYMBOLS]
const ALL = SETS.join('')

/** 0 <= n < max 的随机整数（尽量均匀） */
function randomInt(max: number): number {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const buf = new Uint32Array(1)
    // 拒绝采样消除取模偏差
    const limit = Math.floor(0xffffffff / max) * max
    let v = 0
    do {
      crypto.getRandomValues(buf)
      v = buf[0]
    } while (v >= limit)
    return v % max
  }
  return Math.floor(Math.random() * max)
}

function pick(chars: string): string {
  return chars[randomInt(chars.length)]
}

/**
 * 生成强密码。
 * @param length 长度，默认 16（最小 4）
 */
export function generateStrongPassword(length = 16): string {
  const len = Math.max(SETS.length, Math.floor(length))
  const chars: string[] = SETS.map((s) => pick(s))
  while (chars.length < len) chars.push(pick(ALL))

  // Fisher-Yates 洗牌，避免必选字符固定在开头
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomInt(i + 1)
    const tmp = chars[i]
    chars[i] = chars[j]
    chars[j] = tmp
  }
  return chars.join('')
}
