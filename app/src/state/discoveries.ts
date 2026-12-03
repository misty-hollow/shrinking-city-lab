/**
 * 「공주 관찰 노트」(설계안 v2.0 §5.7): 별점·등급 대신 실제 공주시 데이터에서 발견하는 7가지 공간 사실.
 *
 * - 순수 판정 함수(`evaluateDiscoveries`)로 매 조작·화면 변화마다 새로 열린 노트를 확인한다.
 * - 발견 기록은 이 브라우저(localStorage)에만 저장하며 서버로 보내지 않는다.
 */

import type { Landscape, Scenario } from '../data/types'
import { total } from '../engine/allocation'
import { checkCompromise15 } from '../engine/compromise'
import type { Kpis, Model, Threshold } from '../engine/kpi'
import { unreachableVillages } from '../engine/compare'

export type DiscoveryId =
  | 'banpo_island'
  | 'eight_blindspots'
  | 'equal_paradox'
  | 'neighbor_spillover'
  | 'threshold_cliff'
  | 'compromise_03'
  | 'twenty_day_limit'

export const DISCOVERY_IDS: readonly DiscoveryId[] = [
  'banpo_island',
  'eight_blindspots',
  'equal_paradox',
  'neighbor_spillover',
  'threshold_cliff',
  'compromise_03',
  'twenty_day_limit',
]

const STORE_KEY = 'scl.v2.discoveries'

export function loadDiscoveries(): DiscoveryId[] {
  try {
    const raw = window.localStorage.getItem(STORE_KEY)
    if (!raw) return []
    const arr = JSON.parse(raw)
    if (!Array.isArray(arr)) return []
    return arr.filter((id): id is DiscoveryId => DISCOVERY_IDS.includes(id as DiscoveryId))
  } catch {
    return []
  }
}

export function saveDiscoveries(ids: readonly DiscoveryId[]): void {
  try {
    window.localStorage.setItem(STORE_KEY, JSON.stringify([...new Set(ids)]))
  } catch {
    /* 저장소가 막혀도 이번 세션은 그대로 동작한다 */
  }
}

export interface DiscoveryContext {
  scenario: Scenario
  model: Model
  landscape: Landscape
  alloc: readonly number[]
  budget: number
  T: Threshold
  k: Kpis
  /** 플레이어가 클릭해 열어 본 마을(있으면) */
  inspectedVillage: number | null
  /** 플레이어가 클릭해 열어 본 읍·면(있으면) */
  inspectedEmd: number | null
  /** 지금까지 눌러 본 기준 시간들 */
  triedThresholds: ReadonlySet<Threshold>
  /**
   * 지금 지도의 배분을 플레이어가 직접 만들었는가(기본 true). 3막에서 아직 확정하지 않은 갈래의 참고 배분이나
   * 4막 결과 화면처럼 보여 주기만 하는 배분이면 false: 배분 모양으로 여는 노트(1·3·4·6·7)는 열지 않는다.
   */
  playerMade?: boolean
}

/** 현재 상태에서 새로 충족된 관찰 노트 ID들을 돌려준다(이미 열린 것은 제외). */
export function evaluateDiscoveries(ctx: DiscoveryContext, unlocked: ReadonlySet<DiscoveryId>): DiscoveryId[] {
  const newly: DiscoveryId[] = []
  const add = (id: DiscoveryId) => {
    if (!unlocked.has(id)) newly.push(id)
  }

  const { scenario, model, landscape, alloc, budget, T, k } = ctx
  const made = ctx.playerMade !== false
  const sum = Math.round(total(alloc) * 10) / 10
  const banpoF = scenario.facilities.findIndex((f) => f.id === 'banpo')
  const banpoE = scenario.emds.findIndex((e) => e.id === 'banpo')

  // 1) 산 너머의 섬, 반포면: 반포 지소에 불을 켜거나, 반포면을 직접 점검했을 때
  if ((made && banpoF >= 0 && alloc[banpoF] >= 1) || (banpoE >= 0 && ctx.inspectedEmd === banpoE)) {
    add('banpo_island')
  }

  // 2) 15분 지도가 닿지 않는 8개 마을: 15분에서 바닥(865명) 도달 OR 사각지대 8개 마을 중 하나를 클릭해 점검
  const blind15 = unreachableVillages(model, 15)
  const blind15Pop = blind15.reduce((s, i) => s + model.pop[i], 0)
  if ((made && T === 15 && k.zeroPop <= blind15Pop) || (ctx.inspectedVillage !== null && blind15.includes(ctx.inspectedVillage))) {
    add('eight_blindspots')
  }

  // 3) 똑같이 나눠도 평균은 낮아진다: 10일을 모든 10개 지소에 1일씩 고르게 놓았을 때
  if (made && budget === 10 && Math.abs(sum - 10) < 1e-6 && alloc.every((v) => v >= 1)) {
    add('equal_paradox')
  }

  // 4) 면 경계를 넘는 진료의 빛: 자기 지소가 0일인데 그 읍·면 평균이 1.5일 이상일 때.
  //    지금 실제 10일 배분에서도 유구·우성·사곡이 이미 그렇기 때문에, 플레이어가 직접 만든 장면일 때만 연다:
  //    (a) 실제 일정에서 운영하던 지소를 플레이어가 0일로 비웠거나, (b) 그 0일 읍·면을 직접 눌러 점검했을 때.
  if (sum >= 5) {
    const real = scenario.current_allocation
    for (let j = 0; j < scenario.facilities.length; j++) {
      if (alloc[j] > 0) continue
      const m = scenario.emds.findIndex((e) => e.id === scenario.facilities[j].emd)
      if (m < 0 || k.emdDays[m] < 1.5) continue
      const turnedOff = made && (real[j] ?? 0) > 0
      const inspected = ctx.inspectedEmd === m || (ctx.inspectedVillage !== null && scenario.villages[ctx.inspectedVillage]?.emd === scenario.emds[m].id)
      if (turnedOff || inspected) {
        add('neighbor_spillover')
        break
      }
    }
  }

  // 5) 10분의 절벽, 20분의 온기: 지소에 1일 이상 놓인 배분으로 10·15·20분 기준을 모두 체험했을 때(빈 지도 제외)
  if (sum >= 1 && ctx.triedThresholds.has(10) && ctx.triedThresholds.has(15) && ctx.triedThresholds.has(20)) {
    add('threshold_cliff')
  }

  // 6) 0.3%의 좁은 문: 15분 화면에서 15일을 하루 단위로 모두 놓아 세 목표를 동시에 넘겼을 때
  if (made && T === 15 && budget === 15 && Math.abs(sum - 15) < 1e-6 && alloc.every((v) => Number.isInteger(v))) {
    if (checkCompromise15(k, landscape).allOk) add('compromise_03')
  }

  // 7) 20일이 되어도 남는 어둠: 실험실에서 20일을 모두 놓아 15분 기준 닿지 않는 주민이 바닥(8개 마을)까지 줄었을 때
  if (made && budget === 20 && Math.abs(sum - 20) < 1e-6 && T === 15 && k.zeroPop <= blind15Pop) {
    add('twenty_day_limit')
  }

  return newly
}
