import type { MobileFavoriteQuickPhrase, WorkbenchRole } from '../types/shortage'

export const FAVORITE_QUICK_PHRASES_STORAGE_KEY = 'jly-mobile-favorite-quick-phrases'

const EMPTY_FAVORITES: Record<WorkbenchRole, MobileFavoriteQuickPhrase[]> = {
  ops: [],
  sales: [],
  procurement: [],
}

const INTENT_LABELS: { pattern: RegExp; label: string }[] = [
  { pattern: /最急|紧急|加急|哪个.*急/, label: '最急缺货' },
  { pattern: /OA|审批/, label: 'OA进度' },
  { pattern: /采购.*提交|已提交多少/, label: '采购提交量' },
  { pattern: /今日.*缺货|缺货.*汇总|多少.*缺货/, label: '今日缺货' },
  { pattern: /延期|延交|晚交/, label: '延期客户' },
  { pattern: /酒店|按酒店/, label: '按酒店数据' },
  { pattern: /大盘|履约数据|数据总览/, label: '数据大盘' },
  { pattern: /历史订单/, label: '历史订单' },
  { pattern: /缺货采购|采购处理/, label: '缺货采购' },
  { pattern: /供应商/, label: '供应商' },
  { pattern: /物流|在途/, label: '物流进度' },
  { pattern: /单价|价格/, label: '价格查询' },
  { pattern: /库存/, label: '库存查询' },
]

/** 将用户原话压缩为快捷用语展示文案（几字概括） */
export function summarizeQuickPhrase(text: string, maxLen = 10): string {
  const normalized = text.trim().replace(/\s+/g, '')
  if (!normalized) return '快捷提问'
  if (normalized.length <= maxLen) return normalized

  for (const { pattern, label } of INTENT_LABELS) {
    if (pattern.test(normalized)) return label
  }

  const core = normalized.replace(
    /^(请|帮我|麻烦|能不能|可以|我想|我要|请问|咨询一下|告诉我|帮忙)/,
    ''
  )
  const clause = (core.split(/[。！？；\n,，]/)[0] ?? core).trim()
  if (clause.length <= maxLen) return clause

  const questionMatch = clause.match(/(?:什么|哪个|哪些|多少|几|有没有|是否).{0,8}/)
  if (questionMatch) {
    const fragment = questionMatch[0].slice(0, maxLen)
    if (fragment.length >= 3) return fragment
  }

  if (clause.endsWith('？') || clause.endsWith('?')) {
    return `${clause.slice(0, maxLen - 1)}？`
  }

  return `${clause.slice(0, maxLen - 1)}…`
}

export function readFavoriteQuickPhrases(): Record<WorkbenchRole, MobileFavoriteQuickPhrase[]> {
  if (typeof localStorage === 'undefined') return { ...EMPTY_FAVORITES }

  try {
    const raw = localStorage.getItem(FAVORITE_QUICK_PHRASES_STORAGE_KEY)
    if (!raw) return { ...EMPTY_FAVORITES }
    const parsed = JSON.parse(raw) as Partial<Record<WorkbenchRole, MobileFavoriteQuickPhrase[]>>
    return {
      ops: Array.isArray(parsed.ops) ? parsed.ops : [],
      sales: Array.isArray(parsed.sales) ? parsed.sales : [],
      procurement: Array.isArray(parsed.procurement) ? parsed.procurement : [],
    }
  } catch {
    return { ...EMPTY_FAVORITES }
  }
}

export function writeFavoriteQuickPhrases(data: Record<WorkbenchRole, MobileFavoriteQuickPhrase[]>) {
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(FAVORITE_QUICK_PHRASES_STORAGE_KEY, JSON.stringify(data))
  } catch {
    // ignore quota / private mode
  }
}
