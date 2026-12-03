/**
 * 4막 「0.3%의 타협」 판정(설계안 v2.0 §5.5).
 *
 * B=15, T=15 가능한 모든 배분 831,204개 가운데 미션 1·2·3 목표(평균 ≥ 2.8일 · 최하위 읍·면 ≥ 1.0일 ·
 * 주 3일 이상 주민 ≥ 24,900명)를 동시에 넘는 배분은 정확히 2,680개(0.32%)다.
 * 목표값은 전처리 산출물(landscape.json)에서 그대로 읽는다.
 */

import type { Landscape } from '../data/types'
import type { Kpis } from './kpi'

export const COMPROMISE_TOTAL = 831_204
export const COMPROMISE_COUNT = 2_680
export const COMPROMISE_PERCENT = 0.32

export interface CompromiseCheck {
  meanOk: boolean
  worstOk: boolean
  cov3Ok: boolean
  allOk: boolean
  targets: {
    mean: number
    worst: number
    cov3: number
  }
}

export function checkCompromise15(k15: Kpis, landscape: Landscape): CompromiseCheck {
  const mean = landscape.missions.m1.target
  const worst = landscape.missions.m2.target
  const cov3 = landscape.missions.m3.target
  const meanOk = k15.meanDays >= mean
  const worstOk = k15.worstEmdDays >= worst
  const cov3Ok = k15.cov3Pop >= cov3
  return {
    meanOk,
    worstOk,
    cov3Ok,
    allOk: meanOk && worstOk && cov3Ok,
    targets: { mean, worst, cov3 },
  }
}
