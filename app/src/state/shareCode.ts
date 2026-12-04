/**
 * 서버 없는 공유 코드(설계안 v2.0 §5.6 · 수업용 1:1 겹쳐 비교).
 *
 * - 개인정보 없이 공주시 보건지소 10곳의 진료일 숫자(scenario.facilities 순서)와 총량·기준 시간만 담는다.
 * - 정수 배분(대부분): `GJ15-1202203302` (T=15 생략) 또는 `GJ15T10-1202203302` (T=10/20).
 * - 격주 0.5일이 섞인 실제 배분: `GJ10-0,1,1.5,0,0,5,0,0,0,2.5`.
 */

import { MAX_PER_FACILITY, total } from '../engine/allocation'
import type { Threshold } from '../engine/kpi'

export const FACILITY_COUNT = 10
export const MIN_LAB_BUDGET = 10
export const MAX_LAB_BUDGET = 20

export interface DecodedShareCode {
  budget: number
  T: Threshold
  alloc: number[]
  canonical: string
}

function isThreshold(v: number): v is Threshold {
  return v === 10 || v === 15 || v === 20
}

/** 배분 → 공유 코드 문자열 */
export function encodeShareCode(budget: number, T: Threshold, alloc: readonly number[]): string {
  const b = Math.round(budget)
  const prefix = T === 15 ? `GJ${b}` : `GJ${b}T${T}`
  const allInt = alloc.every((v) => Math.abs(v - Math.round(v)) < 1e-9)
  if (allInt) return `${prefix}-${alloc.map((v) => String(Math.round(v))).join('')}`
  return `${prefix}-${alloc.map((v) => (Math.abs(v - Math.round(v)) < 1e-9 ? String(Math.round(v)) : v.toFixed(1))).join(',')}`
}

/** 공유 코드(또는 ?code=... 포함 URL) → 검증된 배분. 잘못된 형식이면 null. */
export function decodeShareCode(raw: string): DecodedShareCode | null {
  let s = raw.trim()
  if (!s) return null
  // 전체 URL을 붙여 넣어도 code 파라미터를 뽑는다
  if (s.includes('code=')) {
    try {
      const u = new URL(s.startsWith('http') ? s : `https://example.invalid/${s.replace(/^\?/, '?')}`)
      const q = u.searchParams.get('code')
      if (q) s = q.trim()
    } catch {
      const m = s.match(/[?&]code=([^&\s]+)/i)
      if (m) {
        // 깨진 퍼센트 인코딩(예: %ZZ)은 URIError를 던진다: 잘못된 코드로 본다
        try {
          s = decodeURIComponent(m[1]).trim()
        } catch {
          return null
        }
      }
    }
  }
  const m = s.toUpperCase().match(/^GJ(\d{2})(?:T(\d{2}))?-([0-5.,]+)$/)
  if (!m) return null
  const budget = Number(m[1])
  const tNum = m[2] ? Number(m[2]) : 15
  if (!Number.isInteger(budget) || budget < MIN_LAB_BUDGET || budget > MAX_LAB_BUDGET) return null
  if (!isThreshold(tNum)) return null
  const body = m[3]
  let alloc: number[]
  if (body.includes(',')) {
    const parts = body.split(',')
    if (parts.length !== FACILITY_COUNT) return null
    // Number('')는 0이 되므로 빈 칸(쉼표 연속)은 잘못된 코드로 본다
    if (parts.some((p) => p.trim() === '')) return null
    alloc = parts.map((p) => Number(p))
  } else {
    if (body.length !== FACILITY_COUNT || !/^[0-5]{10}$/.test(body)) return null
    alloc = [...body].map((ch) => Number(ch))
  }
  if (alloc.some((v) => !Number.isFinite(v) || v < 0 || v > MAX_PER_FACILITY || Math.abs(v * 2 - Math.round(v * 2)) > 1e-6)) {
    return null
  }
  const sum = Math.round(total(alloc) * 10) / 10
  if (sum > budget + 1e-6) return null
  return {
    budget,
    T: tNum,
    alloc,
    canonical: encodeShareCode(budget, tNum, alloc),
  }
}

/** 현재 주소창의 `?code=`를 읽는다. 없거나 잘못되면 null. */
export function codeFromSearch(search = typeof window !== 'undefined' ? window.location.search : ''): DecodedShareCode | null {
  const raw = new URLSearchParams(search).get('code')
  return raw ? decodeShareCode(raw) : null
}

/**
 * 공유 링크 생성(현재 origin + pathname + ?code=..., 화면 언어 ?lang=만 함께).
 * 전시 모드(?kiosk=1) 같은 다른 주소 설정은 싣지 않는다: 받은 사람의 화면이 90초 무입력 복귀 모드로 열리지 않게 한다.
 */
export function shareLinkFor(code: string, href = typeof window !== 'undefined' ? window.location.href : ''): string {
  if (!href) return `?code=${encodeURIComponent(code)}`
  const here = new URL(href)
  const url = new URL(here.origin + here.pathname)
  const lang = here.searchParams.get('lang')
  if (lang) url.searchParams.set('lang', lang)
  url.searchParams.set('code', code)
  return url.toString()
}
