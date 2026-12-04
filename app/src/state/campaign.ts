/**
 * v2 캠페인 「다섯 번의 저녁」 상태 머신(설계안 v2.0 §4~§5).
 *
 * 흐름:
 *   title (실시간 해질녘 공주)
 *   → prologue (첫 드래그: 의당 → 반포)
 *   → act1 (지금의 열흘: 실제 10일만으로 닿지 않는 주민 ≤ 1,500명)
 *   → act2 (다섯 날이 더해진다면: 직전 배분 이어받기 2-1 평균 → 2-2 최소보장 → 2-3 두꺼운 진료, 다음 미션 스포일러 없음)
 *   → act3 (경계선이 움직일 때: 10·15·20분 다이얼 체험)
 *   → act4 (세 개의 공주 + 0.3%의 타협 도전)
 *   → act5 (공주 실험실: 10~20일, 숫자 예측 토글, 슬롯 A/B/C, 공유 코드 1:1 비교)
 */

import { MAX_PER_FACILITY, canDecrement, canIncrement, canTransfer, decrement, increment, remaining, total, transfer } from '../engine/allocation'
import type { Threshold } from '../engine/kpi'
import { type Evaluate, type MissionId, type Results, nextMission, prevMission } from './results'

export type V2Screen = 'title' | 'prologue' | 'act1' | 'act2' | 'act3' | 'act4' | 'act5'
export type Act4Tab = 'board' | 'overlap' | 'table' | 'landscape' | 'compromise'
export type Act3Source = 'm1' | 'm2' | 'm3' | 'current'
export type LabGhost = 'none' | 'current' | 'm1' | 'm2' | 'm3'
export type SlotKey = 'A' | 'B' | 'C'

export interface LabSlot {
  alloc: number[]
  budget: number
  T: Threshold
}

export interface CompareCodeState {
  code: string
  budget: number
  T: Threshold
  alloc: number[]
}

export interface HistoryEntry {
  alloc: number[]
  /** 이 조작 직전의 총량·기준 시간(실험실 슬롯 불러오기 뒤 되돌리기에서 함께 복원) */
  budget: number
  T: Threshold
  kind: 'inc' | 'dec' | 'move' | 'clear' | 'reset'
  fromJ?: number
  toJ?: number
}

export interface DebriefState {
  kind: 'act1' | 'act2'
  mission?: MissionId
}

export const ACT1_ZERO_TARGET = 1500
export const ACT2_M2_STRETCH = 1.5

export interface CampaignState {
  screen: V2Screen
  act2Mission: MissionId
  act4Tab: Act4Tab
  act3Source: Act3Source
  budget: number
  T: Threshold
  alloc: number[]
  /** 1막에서 확정한 실제 10일 재배분 */
  act1Alloc: number[] | null
  /** 2막에서 확정한 세 개의 15일 배분 */
  results: Results
  /** 4막 「0.3%의 타협」에서 찾은 15일 배분 */
  compromiseAlloc: number[] | null
  /** 서막에서 의당→반포 첫 이동을 마쳤는가 */
  prologueDone: boolean
  /** 지소에 1일 이상 놓인 지도로 체험한 기준 시간들(관찰 노트 「10분의 절벽」 판정, 빈 지도에서 누른 기준은 세지 않는다) */
  triedThresholds: Threshold[]
  /** 이번 3막에서 눌러 본 기준 시간들(10·20분을 모두 본 뒤 4막으로 간다, 설계안 v2.0 §2 3장) */
  act3Tried: Threshold[]
  /**
   * 플레이어가 만들지 않은 배분을 조작 화면에 불러왔을 때 그 배분(4막 타협의 참고 배분 출발점, 4막 결과에서 연 실험실 등).
   * 지도 배분이 이것과 같으면 배분 모양 관찰 노트를 열지 않는다(설계안 v2.0 「공주 관찰 노트」). 한 칸이라도 바꾸면 플레이어 배분이다.
   */
  referenceAlloc: number[] | null
  /** 1막·2막 확정 직후 짧은 성찰 오버레이(다음 미션 참고 배분은 절대 미리 띄우지 않음) */
  debrief: DebriefState | null
  history: HistoryEntry[]
  /** 보조/실험실 숫자 미리보기(기본 꺼짐 — 사용자 결정 #1) */
  numericPreview: boolean
  deltaMode: boolean
  /** 실험실 유령 탑 */
  labGhost: LabGhost
  labSlots: Record<SlotKey, LabSlot | null>
  /** 실험실 공유 코드 1:1 비교 */
  compareCode: CompareCodeState | null
  /** 4막 겹쳐 보기에서 고른 갈래(0..3) */
  overlapFocus: number | null
  /** 미션 확정 횟수(재도전 추적) */
  attempts: Record<MissionId, number>
  /** 타이틀로 돌아오기 직전 화면(타이틀의 [이어서 하기]) */
  resumeScreen: V2Screen | null
}

export type CampaignAction =
  /** fresh: 타이틀의 [첫 저녁 시작하기] = 새 판(결과·기록 초기화). 상단 막대에서 서막을 다시 볼 때는 기록을 둔다 */
  | { type: 'START_PROLOGUE'; current: readonly number[]; fresh?: boolean }
  /** 전시 모드 90초 무입력 복귀: 모든 진행을 처음 상태로 */
  | { type: 'RESET_ALL'; current: readonly number[] }
  | { type: 'ENTER_ACT1'; keepCurrent?: boolean; current: readonly number[] }
  | { type: 'CONFIRM_ACT1' }
  | { type: 'ENTER_ACT2'; mission: MissionId; carryFrom?: readonly number[]; current?: readonly number[] }
  | { type: 'CONFIRM_ACT2'; evaluate: Evaluate }
  | { type: 'CLOSE_DEBRIEF' }
  | { type: 'ENTER_ACT3'; current: readonly number[]; referenceM2: readonly number[] }
  | { type: 'SET_ACT3_SOURCE'; source: Act3Source; current: readonly number[]; references: Record<MissionId, readonly number[]> }
  | { type: 'ENTER_ACT4'; tab?: Act4Tab }
  | { type: 'SET_ACT4_TAB'; tab: Act4Tab; fallbackAlloc?: readonly number[] }
  /** check: 15분 기준 세 목표를 모두 넘는가(엔진 판정). 리듀서는 15일 정수 배분인지도 함께 본다 */
  | { type: 'SAVE_COMPROMISE'; check: (alloc: readonly number[]) => boolean }
  /** fromReference: 확정 기록이 아닌 참고 배분을 불러올 때 */
  | { type: 'LOAD_COMPROMISE_BASE'; alloc: readonly number[]; fromReference?: boolean }
  | {
      type: 'ENTER_ACT5'
      initialAlloc?: readonly number[]
      initialBudget?: number
      initialT?: Threshold
      compareCode?: CompareCodeState | null
      /** initialAlloc이 플레이어가 확정한 배분이 아니라 참고 배분일 때 */
      fromReference?: boolean
    }
  | { type: 'GO_TITLE'; current: readonly number[] }
  | { type: 'INC'; j: number; prologueUidang?: number; prologueBanpo?: number }
  | { type: 'DEC'; j: number }
  | { type: 'MOVE'; fromJ: number; toJ: number; prologueUidang?: number; prologueBanpo?: number }
  | { type: 'UNDO'; prologueUidang?: number; prologueBanpo?: number }
  | { type: 'CLEAR_ALL' }
  | { type: 'RESTORE_REAL'; current: readonly number[] }
  | { type: 'SET_THRESHOLD'; T: Threshold }
  | { type: 'SET_BUDGET'; budget: number }
  | { type: 'TOGGLE_NUMERIC_PREVIEW' }
  | { type: 'TOGGLE_DELTA' }
  | { type: 'SET_LAB_GHOST'; ghost: LabGhost }
  | { type: 'SAVE_SLOT'; slot: SlotKey }
  | { type: 'LOAD_SLOT'; slot: SlotKey }
  | { type: 'SET_COMPARE_CODE'; code: CompareCodeState | null }
  | { type: 'SET_OVERLAP_FOCUS'; cat: number | null }

export function initialCampaignState(current: readonly number[]): CampaignState {
  return {
    screen: 'title',
    act2Mission: 'm1',
    act4Tab: 'board',
    act3Source: 'm2',
    budget: 10,
    T: 15,
    alloc: [...current],
    act1Alloc: null,
    results: {},
    compromiseAlloc: null,
    prologueDone: false,
    triedThresholds: [15],
    act3Tried: [15],
    referenceAlloc: null,
    debrief: null,
    history: [],
    numericPreview: false,
    deltaMode: false,
    labGhost: 'none',
    labSlots: { A: null, B: null, C: null },
    compareCode: null,
    overlapFocus: null,
    attempts: { m1: 0, m2: 0, m3: 0 },
    resumeScreen: null,
  }
}

/** 총량 비교 허용 오차(0.1일 반올림 단위) */
const EPS_DAYS = 0.01

/**
 * 격주 진료 0.5일을 하루 단위로 맞춘다(1막부터 조작용). 0.5일인 지소는 가까운 짝수로 반올림하고(2.5 → 2, 1.5 → 2),
 * 합계가 달라지면 0.5일이었던 지소에서 하루씩 되돌려 원래 합계(반올림)를 지킨다. 이미 정수인 배분은 그대로다.
 */
export function integerizeHalfDays(x: readonly number[]): number[] {
  if (x.every((v) => Number.isInteger(v))) return [...x]
  const halves: number[] = []
  const y = x.map((v, j) => {
    if (Number.isInteger(v)) return v
    halves.push(j)
    const f = Math.floor(v)
    const r = f % 2 === 0 ? f : f + 1
    return Math.max(0, Math.min(MAX_PER_FACILITY, r))
  })
  let diff = Math.round(total(x)) - total(y)
  for (const j of halves) {
    if (diff === 0) break
    if (diff > 0 && y[j] + 1 <= MAX_PER_FACILITY && y[j] < x[j]) {
      y[j] += 1
      diff -= 1
    } else if (diff < 0 && y[j] - 1 >= 0 && y[j] > x[j]) {
      y[j] -= 1
      diff += 1
    }
  }
  return y
}

/** 배분이 총량을 정확히 채웠는가(넘치거나 모자라면 확정하지 않는다) */
export function fillsBudget(x: readonly number[], budget: number): boolean {
  return Math.abs(remaining(x, budget)) <= EPS_DAYS
}

/** 「0.3%의 타협」 기록 조건 중 배분 모양: 15일을 정확히 채운 하루 단위 배분 */
export function isCompromiseShape(x: readonly number[]): boolean {
  return fillsBudget(x, 15) && x.every((v) => Number.isInteger(v))
}

function sameAlloc(a: readonly number[], b: readonly number[]): boolean {
  return a.length === b.length && a.every((v, j) => Math.abs(v - b[j]) < 1e-9)
}

/** 지금 지도의 배분이 플레이어가 만들지 않은 참고 배분 그대로인가(관찰 노트의 배분 조건에서 빼는 경우) */
export function showingReferenceAlloc(s: Pick<CampaignState, 'alloc' | 'referenceAlloc'>): boolean {
  return s.referenceAlloc !== null && sameAlloc(s.alloc, s.referenceAlloc)
}

/** 3막에서 10분과 20분을 모두 눌러 보았는가(4막으로 가는 조건) */
export function act3Ready(s: Pick<CampaignState, 'act3Tried'>): boolean {
  return s.act3Tried.includes(10) && s.act3Tried.includes(20)
}

function fitsAct2(x: readonly number[] | null | undefined): x is readonly number[] {
  return !!x && total(x) <= 15 + EPS_DAYS
}

function prologueDoneOf(x: readonly number[], uidang?: number, banpo?: number): boolean | null {
  if (uidang === undefined || banpo === undefined || uidang < 0 || banpo < 0) return null
  return x[banpo] >= 1 && x[uidang] < 5
}

function addTried(list: readonly Threshold[], T: Threshold): Threshold[] {
  return list.includes(T) ? [...list] : [...list, T]
}

function pushHist(history: readonly HistoryEntry[], entry: HistoryEntry): HistoryEntry[] {
  return [...history.slice(-39), entry]
}

/** 지금 상태(조작 직전)의 되돌리기 기록 */
function snap(s: CampaignState, kind: HistoryEntry['kind'], extra?: { fromJ?: number; toJ?: number }): HistoryEntry {
  return { alloc: [...s.alloc], budget: s.budget, T: s.T, kind, ...extra }
}

/**
 * 관찰 노트 「10분의 절벽」은 지소에 1일 이상 놓인 지도로 본 기준 시간만 센다(설계안 v2.0, 빈 지도 제외).
 * 모든 동작 뒤에 지금 지도가 비어 있지 않으면 지금 기준 시간을 기록한다: 빈 지도에서 10·20분을 누른 뒤 하루를 놓아도 열리지 않는다.
 */
export function campaignReducer(s: CampaignState, a: CampaignAction): CampaignState {
  const n = campaignStep(s, a)
  if (total(n.alloc) >= 1 && !n.triedThresholds.includes(n.T)) {
    return { ...n, triedThresholds: [...n.triedThresholds, n.T] }
  }
  return n
}

function campaignStep(s: CampaignState, a: CampaignAction): CampaignState {
  switch (a.type) {
    case 'RESET_ALL':
      return initialCampaignState(a.current)

    case 'GO_TITLE':
      return {
        ...s,
        resumeScreen: s.screen !== 'title' ? s.screen : s.resumeScreen,
        screen: 'title',
        budget: 10,
        T: 15,
        alloc: [...a.current],
        referenceAlloc: null,
        debrief: null,
        overlapFocus: null,
      }

    case 'START_PROLOGUE': {
      // 새 판: 지난 판의 결과·1막 기록·타협 배분·체험한 기준·확정 횟수를 비운다(실험실 슬롯과 숫자 예측 설정은 둔다)
      const fresh: Partial<CampaignState> = a.fresh
        ? {
            act1Alloc: null,
            results: {},
            compromiseAlloc: null,
            triedThresholds: [15],
            attempts: { m1: 0, m2: 0, m3: 0 },
            act2Mission: 'm1',
            act3Source: 'm2',
            act4Tab: 'board',
            compareCode: null,
            overlapFocus: null,
            resumeScreen: null,
          }
        : {}
      return {
        ...s,
        ...fresh,
        screen: 'prologue',
        budget: 10,
        T: 15,
        alloc: [...a.current],
        referenceAlloc: null,
        prologueDone: false,
        debrief: null,
        history: [],
        deltaMode: false,
      }
    }

    case 'ENTER_ACT1': {
      // 서막에서 이미 옮긴 배분이 있으면 이어서 시작한다(사용자 결정 #2).
      // 실제 일정의 격주 0.5일(신풍 2.5 · 탄천 1.5)은 1막부터 하루 단위(2 · 2)로 맞춘다. 서막에서 옮긴 하루는 그대로 둔다.
      // 기준선 비교(현재 실제 열·currentK)는 원본 실제 배분을 그대로 쓴다(App).
      const raw = a.keepCurrent && total(s.alloc) <= 10 + EPS_DAYS ? s.alloc : s.act1Alloc ? s.act1Alloc : a.current
      const base = integerizeHalfDays(raw)
      return {
        ...s,
        screen: 'act1',
        budget: 10,
        T: 15,
        alloc: base,
        referenceAlloc: null,
        debrief: null,
        history: [],
      }
    }

    case 'CONFIRM_ACT1':
      if (s.screen !== 'act1' || !fillsBudget(s.alloc, 10)) return s
      return {
        ...s,
        act1Alloc: [...s.alloc],
        debrief: { kind: 'act1' },
      }

    case 'ENTER_ACT2': {
      // 1막(10일)에서 2-1(15일)로 올 때는 10일을 그대로 두고 가정 5일이 손에 담긴다.
      // 2-1 → 2-2 → 2-3은 직전 15일 배분을 그대로 이어받는다.
      // 실험실(20일)처럼 15일을 넘는 배분은 그대로 들여오지 않는다: 15일 이하인 배분을 차례로 찾는다.
      const pm = prevMission(a.mission)
      const candidates: (readonly number[] | null | undefined)[] = [
        a.carryFrom,
        s.screen === 'act2' && s.act2Mission === a.mission ? s.alloc : null,
        s.results[a.mission]?.alloc,
        pm ? s.results[pm]?.alloc : null,
        s.act1Alloc,
        s.screen === 'act1' || s.screen === 'prologue' || s.screen === 'act2' ? s.alloc : null,
        a.current,
      ]
      const prev = candidates.find(fitsAct2) ?? new Array<number>(s.alloc.length).fill(0)
      const nextAlloc = integerizeHalfDays(prev)
      return {
        ...s,
        screen: 'act2',
        act2Mission: a.mission,
        budget: 15,
        T: 15,
        alloc: nextAlloc,
        referenceAlloc: null,
        debrief: null,
        history: [],
      }
    }

    case 'CONFIRM_ACT2': {
      if (s.screen !== 'act2' || !fillsBudget(s.alloc, 15)) return s
      const m = s.act2Mission
      const attempt = s.attempts[m] + 1
      const res = a.evaluate(m, s.alloc, 'played', attempt)
      return {
        ...s,
        results: { ...s.results, [m]: res },
        attempts: { ...s.attempts, [m]: attempt },
        debrief: { kind: 'act2', mission: m },
      }
    }

    case 'CLOSE_DEBRIEF':
      return { ...s, debrief: null }

    case 'ENTER_ACT3': {
      const source: Act3Source = s.results.m2 ? 'm2' : s.results.m1 ? 'm1' : s.results.m3 ? 'm3' : 'current'
      const alloc =
        source === 'm2' && s.results.m2
          ? [...s.results.m2.alloc]
          : source === 'm1' && s.results.m1
            ? [...s.results.m1.alloc]
            : source === 'm3' && s.results.m3
              ? [...s.results.m3.alloc]
              : [...a.current]
      const budget = source === 'current' ? 10 : 15
      return {
        ...s,
        screen: 'act3',
        act3Source: source,
        budget,
        T: 15,
        alloc,
        referenceAlloc: null,
        act3Tried: [15],
        debrief: null,
        history: [],
      }
    }

    case 'SET_ACT3_SOURCE': {
      const alloc =
        a.source === 'current'
          ? [...a.current]
          : s.results[a.source]
            ? [...s.results[a.source]!.alloc]
            : [...a.references[a.source]]
      return {
        ...s,
        act3Source: a.source,
        budget: a.source === 'current' ? 10 : 15,
        alloc,
        // 아직 확정하지 않은 갈래는 참고 배분을 보여 준다(여기서 상단 막대로 실험실에 가도 플레이어 배분으로 세지 않는다)
        referenceAlloc: a.source !== 'current' && !s.results[a.source] ? [...alloc] : null,
        history: [],
      }
    }

    case 'ENTER_ACT4':
      return {
        ...s,
        screen: 'act4',
        act4Tab: a.tab ?? 'board',
        budget: 15,
        T: 15,
        referenceAlloc: null,
        debrief: null,
        overlapFocus: null,
      }

    case 'SET_ACT4_TAB': {
      let alloc = s.alloc
      let referenceAlloc = s.referenceAlloc
      if (a.tab === 'compromise') {
        // 출발 배분: 찾은 타협 → 확정한 2-2 → 확정한 2-1 → (확정 기록이 없으면) 참고 배분
        const own = s.compromiseAlloc ?? s.results.m2?.alloc ?? s.results.m1?.alloc ?? null
        alloc = own ? [...own] : a.fallbackAlloc ? [...a.fallbackAlloc] : [...s.alloc]
        referenceAlloc = !own && a.fallbackAlloc ? [...a.fallbackAlloc] : null
      }
      return {
        ...s,
        act4Tab: a.tab,
        budget: 15,
        T: 15,
        alloc,
        referenceAlloc,
        history: a.tab === 'compromise' ? [] : s.history,
        overlapFocus: a.tab === 'overlap' ? s.overlapFocus : null,
      }
    }

    case 'SAVE_COMPROMISE':
      if (!isCompromiseShape(s.alloc) || !a.check(s.alloc)) return s
      return { ...s, compromiseAlloc: [...s.alloc] }

    case 'LOAD_COMPROMISE_BASE':
      return { ...s, alloc: [...a.alloc], referenceAlloc: a.fromReference ? [...a.alloc] : null, budget: 15, T: 15, history: [] }

    case 'ENTER_ACT5': {
      const alloc = a.initialAlloc ? [...a.initialAlloc] : total(s.alloc) > 0 ? [...s.alloc] : new Array(10).fill(0)
      const budget = a.initialBudget ?? Math.max(10, Math.min(20, Math.round(Math.max(s.budget, total(alloc)))))
      const T = a.initialT ?? 15
      return {
        ...s,
        screen: 'act5',
        budget,
        T,
        alloc,
        // 배분을 새로 넘겨받지 않으면(상단 막대 이동) 지금 지도의 참고 배분 표시도 그대로 이어 간다
        referenceAlloc: a.initialAlloc ? (a.fromReference ? [...a.initialAlloc] : null) : s.referenceAlloc,
        compareCode: a.compareCode !== undefined ? a.compareCode : s.compareCode,
        debrief: null,
        overlapFocus: null,
        history: [],
      }
    }

    case 'INC': {
      if (!canIncrement(s.alloc, a.j, s.budget)) return s
      const next = increment(s.alloc, a.j, s.budget)
      const prologueDone =
        s.prologueDone ||
        (s.screen === 'prologue' &&
          a.prologueBanpo !== undefined &&
          a.prologueUidang !== undefined &&
          next[a.prologueBanpo] >= 1 &&
          next[a.prologueUidang] < 5)
      return {
        ...s,
        alloc: next,
        prologueDone,
        history: pushHist(s.history, snap(s, 'inc', { toJ: a.j })),
      }
    }

    case 'DEC': {
      if (!canDecrement(s.alloc, a.j)) return s
      const next = decrement(s.alloc, a.j)
      return {
        ...s,
        alloc: next,
        history: pushHist(s.history, snap(s, 'dec', { fromJ: a.j })),
      }
    }

    case 'MOVE': {
      if (!canTransfer(s.alloc, a.fromJ, a.toJ)) return s
      const next = transfer(s.alloc, a.fromJ, a.toJ)
      const prologueDone =
        s.prologueDone ||
        (s.screen === 'prologue' &&
          a.prologueBanpo !== undefined &&
          a.prologueUidang !== undefined &&
          next[a.prologueBanpo] >= 1 &&
          next[a.prologueUidang] < 5)
      return {
        ...s,
        alloc: next,
        prologueDone,
        history: pushHist(s.history, snap(s, 'move', { fromJ: a.fromJ, toJ: a.toJ })),
      }
    }

    case 'UNDO': {
      if (s.history.length === 0) return s
      const last = s.history[s.history.length - 1]
      const alloc = [...last.alloc]
      // 서막에서 되돌리면 첫 이동 완료 여부도 지금 배분으로 다시 본다
      const pd = s.screen === 'prologue' ? prologueDoneOf(alloc, a.prologueUidang, a.prologueBanpo) : null
      return {
        ...s,
        alloc,
        budget: last.budget,
        T: last.T,
        prologueDone: pd ?? s.prologueDone,
        history: s.history.slice(0, -1),
      }
    }

    case 'CLEAR_ALL':
      return {
        ...s,
        alloc: new Array(s.alloc.length).fill(0),
        history: pushHist(s.history, snap(s, 'clear')),
      }

    case 'RESTORE_REAL':
      return {
        ...s,
        // 1막의 [실제 10일로]도 하루 단위(신풍 2 · 탄천 2)로 돌아간다. 실험실은 실제 일정(격주 0.5일) 그대로다.
        alloc: s.screen === 'act1' ? integerizeHalfDays(a.current) : [...a.current],
        history: pushHist(s.history, snap(s, 'reset')),
      }

    case 'SET_THRESHOLD':
      return {
        ...s,
        T: a.T,
        act3Tried: s.screen === 'act3' ? addTried(s.act3Tried, a.T) : s.act3Tried,
      }

    case 'SET_BUDGET': {
      const b = Math.max(10, Math.min(20, Math.round(a.budget)))
      // 총량을 줄였을 때 이미 놓인 날이 넘치면 가장 많은 지소부터 조금씩 줄이지 않고 그대로 두어 플레이어가 직접 고르게 하되,
      // 10~20일 실험실에서는 넘치는 날은 상단 알림으로 빼게 안내한다.
      return { ...s, budget: b }
    }

    case 'TOGGLE_NUMERIC_PREVIEW':
      return { ...s, numericPreview: !s.numericPreview }

    case 'TOGGLE_DELTA':
      return { ...s, deltaMode: !s.deltaMode }

    case 'SET_LAB_GHOST':
      return { ...s, labGhost: a.ghost }

    case 'SAVE_SLOT':
      return {
        ...s,
        labSlots: { ...s.labSlots, [a.slot]: { alloc: [...s.alloc], budget: s.budget, T: s.T } },
      }

    case 'LOAD_SLOT': {
      const slot = s.labSlots[a.slot]
      if (!slot) return s
      return {
        ...s,
        alloc: [...slot.alloc],
        budget: slot.budget,
        T: slot.T,
        history: pushHist(s.history, snap(s, 'reset')),
      }
    }

    case 'SET_COMPARE_CODE':
      return { ...s, compareCode: a.code }

    case 'SET_OVERLAP_FOCUS':
      return { ...s, overlapFocus: s.overlapFocus === a.cat ? null : a.cat }
  }
}

export function nextAct2Mission(m: MissionId): MissionId | null {
  return nextMission(m)
}
