/**
 * Shrinking City Lab — 「닿는 날」 v2 (「다섯 번의 저녁」).
 *
 * - 실시간 3D 해질녘 공주 디오라마 위에서 서막 → 1막(실제 10일) → 2막(15일 이어받기 3관점) →
 *   3막(10·15·20분 경계선) → 4막(세 개의 공주 + 0.3% 타협) → 5막(공주 실험실·공유 코드 비교)을 진행한다.
 * - 미리보기는 공간 단서(길의 빛 + 마을 윤곽)만 먼저 보여 주고, 정확한 수치는 놓은 뒤 확인한다(숫자 미리보기는 실험실 토글).
 */

import { Component, type MutableRefObject, type ReactNode, useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react'

import { lightCues } from './audio/cues'
import { sound } from './audio/sound'
import { copy } from './content/copy'
import { type Lang, getLang, setLang } from './content/i18n'
import { localizeData } from './content/places'
import { loadAppData } from './data/load'
import type { AppData } from './data/types'
import { canDecrement, canIncrement, canTransfer, decrement, increment, remaining, total, transfer } from './engine/allocation'
import { type KpiKey, overlapCategories } from './engine/compare'
import { checkCompromise15 } from './engine/compromise'
import { dayCount, people } from './engine/format'
import { type Kpis, type Threshold, buildModel, computeKpis, emdShareAtLeast } from './engine/kpi'
import { DataLimits } from './screens/DataLimits'
import { FinaleV2 } from './screens/FinaleV2'
import { LabHud } from './screens/LabHud'
import { MobileNotice } from './screens/Mobile'
import { type Hillshade, buildHillshade } from './stage/hillshade'
import { EMBER_MS, MOVE_EMBER_MS, planMove, planOp, planThreshold } from './stage/lightPlan'
import { Stage, type StageHandle } from './stage/Stage'
import type { Emphasis, Pick, StageEvent, StageView } from './stage/StageController'
import { Heightmap } from './stage/terrain'
import { buildWorld } from './stage/world'
import {
  type Act3Source,
  type Act4Tab,
  type CampaignState,
  type LabGhost,
  type V2Screen,
  campaignReducer,
  initialCampaignState,
  nextAct2Mission,
} from './state/campaign'
import { type DiscoveryId, evaluateDiscoveries, loadDiscoveries, saveDiscoveries } from './state/discoveries'
import { finaleResults, makeEvaluate } from './state/results'
import { codeFromSearch } from './state/shareCode'
import { ClinicChips } from './ui/ClinicChips'
import { Act1Hud, Act2Hud, Act3Hud, PrologueHud, ReflectionOverlay, TitleOverlay, V2TopBar } from './ui/CampaignHud'
import { EmberTray } from './ui/EmberTray'
import { FieldNotesDrawer } from './ui/FieldNotesDrawer'
import { type EmberHandle, EmberLayer, type Toast, Toasts, useAudioUnlock } from './ui/Hud'
import type { Pop } from './ui/Markers'
import { MetricsDrawer } from './ui/MetricsDrawer'
import { dockOrder } from './ui/PlayPanel'
import { type PreviewInfo, buildPreview, spatialTierDiff } from './ui/preview'
import { ShareDialog } from './ui/ShareDialog'
import { useSettled } from './ui/useLight'
import { VillageCard } from './ui/VillageCard'

const PHONE_MAX_H = 500
const TOAST_MS = 3400
const POP_MS = 1850

function useWindowSize(): { w: number; h: number } {
  const [s, setS] = useState(() => ({ w: window.innerWidth, h: window.innerHeight }))
  useEffect(() => {
    const on = () => setS({ w: window.innerWidth, h: window.innerHeight })
    window.addEventListener('resize', on)
    return () => window.removeEventListener('resize', on)
  }, [])
  return s
}

function useCoarsePointer(): boolean {
  const q = '(pointer: coarse)'
  const [c, setC] = useState(() => window.matchMedia(q).matches)
  useEffect(() => {
    const m = window.matchMedia(q)
    const on = () => setC(m.matches)
    m.addEventListener('change', on)
    return () => m.removeEventListener('change', on)
  }, [])
  return c
}

function useReducedMotion(): boolean {
  const q = '(prefers-reduced-motion: reduce)'
  const [r, setR] = useState(() => window.matchMedia(q).matches)
  useEffect(() => {
    const m = window.matchMedia(q)
    const on = () => setR(m.matches)
    m.addEventListener('change', on)
    return () => m.removeEventListener('change', on)
  }, [])
  return r
}

export function App() {
  const [data, setData] = useState<AppData | null>(null)
  const [error, setError] = useState(false)
  const [dataOpenMobile, setDataOpenMobile] = useState(false)
  const [lang, setLangState] = useState<Lang>(getLang)
  const resumeRef = useRef<CampaignState | null>(null)

  const changeLang = useCallback((l: Lang) => {
    setLang(l, true)
    setLangState(l)
  }, [])

  const { w: width, h: height } = useWindowSize()
  const coarse = useCoarsePointer()

  useEffect(() => {
    loadAppData()
      .then(setData)
      .catch(() => setError(true))
  }, [])

  const shown = useMemo(() => (data ? localizeData(data, lang) : null), [data, lang])

  if (width < 768 || (coarse && height < PHONE_MAX_H)) {
    return (
      <>
        <MobileNotice lang={lang} onLang={changeLang} onData={() => setDataOpenMobile(true)} data={shown} />
        {dataOpenMobile && shown && <DataLimits manifest={shown.manifest} onClose={() => setDataOpenMobile(false)} />}
      </>
    )
  }

  if (error) {
    return (
      <div className="loading" role="alert">
        {copy.loadError}
      </div>
    )
  }

  if (!shown) {
    return (
      <div className="loading" role="status">
        {copy.loading}
      </div>
    )
  }

  return (
    <CrashBoundary>
      <GameV2 key={lang} data={shown} width={width} height={height} lang={lang} onLang={changeLang} resumeRef={resumeRef} />
    </CrashBoundary>
  )
}

class CrashBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true }
  }
  render(): ReactNode {
    if (this.state.failed) {
      return (
        <div className="loading" role="alert">
          {copy.crashed}
        </div>
      )
    }
    return this.props.children
  }
}

interface DragState {
  source: 'tray' | 'clinic'
  fromJ: number | null
  assumed: boolean
  x: number
  y: number
  targetJ: number | null
  overTray: boolean
}

function GameV2({
  data,
  width,
  height,
  lang,
  onLang,
  resumeRef,
}: {
  data: AppData
  width: number
  height: number
  lang: Lang
  onLang(l: Lang): void
  resumeRef: MutableRefObject<CampaignState | null>
}) {
  useAudioUnlock()
  const reduced = useReducedMotion()
  const { scenario, geometry, landscape, manifest } = data

  const model = useMemo(() => buildModel(scenario), [scenario])
  const hm = useMemo(() => new Heightmap(geometry.terrain, data.terrain), [geometry.terrain, data.terrain])
  const world = useMemo(() => buildWorld(scenario, geometry, hm), [scenario, geometry, hm])
  const evaluate = useMemo(() => makeEvaluate(model, landscape), [model, landscape])
  const order = useMemo(() => dockOrder(scenario), [scenario])

  const uidangIdx = useMemo(() => scenario.facilities.findIndex((f) => f.id === 'uidang'), [scenario])
  const banpoIdx = useMemo(() => scenario.facilities.findIndex((f) => f.id === 'banpo'), [scenario])

  const [state, dispatch] = useReducer(campaignReducer, scenario.current_allocation, (cur): CampaignState => {
    if (resumeRef.current) return resumeRef.current
    const init = initialCampaignState(cur)
    const fromUrl = codeFromSearch()
    if (fromUrl) {
      return {
        ...init,
        screen: 'act5',
        budget: fromUrl.budget,
        T: fromUrl.T,
        alloc: fromUrl.alloc,
      }
    }
    return init
  })

  useEffect(() => {
    resumeRef.current = state
  }, [state, resumeRef])

  // UI 보조 상태
  const stageRef = useRef<StageHandle>(null)
  const emberRef = useRef<EmberHandle>(null)
  const trayRef = useRef<HTMLElement>(null)
  const seqRef = useRef(1)
  const toastIdRef = useRef(1)
  const popIdRef = useRef(1)

  const [stageEvent, setStageEvent] = useState<StageEvent | null>(null)
  const [celebrateSeq, setCelebrateSeq] = useState(0)
  const [isTop, setIsTop] = useState(false)
  const [metricsOpen, setMetricsOpen] = useState(false)
  const [notesOpen, setNotesOpen] = useState(false)
  const [limitsOpen, setLimitsOpen] = useState(false)
  const [shareOpen, setShareOpen] = useState(false)
  const [selectedFacility, setSelectedFacility] = useState<number | null>(null)
  const [selectedVillage, setSelectedVillage] = useState<number | null>(null)
  const [selectedEmd, setSelectedEmd] = useState<number | null>(null)
  const [hoverChip, setHoverChip] = useState<{ j: number; dir: 1 | -1 } | null>(null)
  const [hoverEmd, setHoverEmd] = useState<number | null>(null)
  const [emphasis, setEmphasis] = useState<Emphasis>(null)
  const [landing, setLanding] = useState<{ j: number; key: number } | null>(null)
  const [denied, setDenied] = useState<{ j: number; key: number } | null>(null)
  const [pops, setPops] = useState<Pop[]>([])
  const [toasts, setToasts] = useState<Toast[]>([])
  const [drag, setDrag] = useState<DragState | null>(null)
  const [unlockedNotes, setUnlockedNotes] = useState<DiscoveryId[]>(() => loadDiscoveries())
  const [hillshade, setHillshade] = useState<Hillshade | null>(null)

  const addToast = useCallback((text: string, tone: Toast['tone'] = 'same') => {
    const id = toastIdRef.current++
    setToasts((prev) => [...prev.slice(-3), { id, text, tone }])
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id))
    }, TOAST_MS)
  }, [])

  const addPop = useCallback((j: number, big: string, small: string, tone: Pop['tone']) => {
    const id = popIdRef.current++
    setPops((prev) => [...prev.filter((x) => x.j !== j), { id, j, big, small, tone }])
    window.setTimeout(() => {
      setPops((prev) => prev.filter((x) => x.id !== id))
    }, POP_MS)
  }, [])

  // 현재 KPI & 기준선 KPI
  const liveK = useMemo(() => computeKpis(model, state.alloc, state.T), [model, state.alloc, state.T])
  const liveK15 = useMemo(() => (state.T === 15 ? liveK : computeKpis(model, state.alloc, 15)), [model, state.alloc, state.T, liveK])
  const currentK = useMemo(() => computeKpis(model, scenario.current_allocation, state.T), [model, scenario.current_allocation, state.T])
  const currentK15 = useMemo(() => computeKpis(model, scenario.current_allocation, 15), [model, scenario.current_allocation])
  const settledK = useSettled(liveK, stageEvent)

  const fResults = useMemo(() => finaleResults(state.results, landscape, evaluate), [state.results, landscape, evaluate])
  const overlapData = useMemo(() => overlapCategories(model, fResults.map((r) => r.k15), 15), [model, fResults])

  // 4막 결과 지도·이미지용 지형 그림자 준비
  useEffect(() => {
    if (hillshade) return
    if (state.screen === 'act4' || shareOpen) {
      const top = stageRef.current?.landImage(960)
      if (top) {
        setHillshade({ url: top, x0: hm.x0, y1: hm.y0 + hm.height, width: hm.width, height: hm.height })
      } else {
        setHillshade(buildHillshade(geometry, data.terrain))
      }
    }
  }, [state.screen, shareOpen, hillshade, hm, geometry, data.terrain])

  // 관찰 노트 자동 발견 판정
  const triedSet = useMemo(() => new Set<Threshold>(state.triedThresholds), [state.triedThresholds])
  const unlockedSet = useMemo(() => new Set<DiscoveryId>(unlockedNotes), [unlockedNotes])

  useEffect(() => {
    if (state.screen === 'title') return
    const newly = evaluateDiscoveries(
      {
        scenario,
        model,
        landscape,
        alloc: state.alloc,
        budget: state.budget,
        T: state.T,
        k: liveK,
        inspectedVillage: selectedVillage,
        inspectedEmd: selectedEmd,
        triedThresholds: triedSet,
      },
      unlockedSet,
    )
    if (newly.length > 0) {
      const next = [...unlockedNotes, ...newly]
      setUnlockedNotes(next)
      saveDiscoveries(next)
      sound.play('discovery')
      for (const id of newly) {
        addToast(copy.v2.notes.unlockedToast(copy.v2.notes.items[id].title), 'gain')
      }
    }
  }, [state.screen, state.alloc, state.budget, state.T, liveK, selectedVillage, selectedEmd, triedSet, unlockedSet, unlockedNotes, scenario, model, landscape, addToast])

  // 조작 가능 여부
  const interactive =
    !state.debrief &&
    (state.screen === 'prologue' ||
      state.screen === 'act1' ||
      state.screen === 'act2' ||
      state.screen === 'act5' ||
      (state.screen === 'act4' && state.act4Tab === 'compromise'))

  const rem = remaining(state.alloc, state.budget)

  const allowedFor = useCallback(
    (j: number) => ({
      inc: interactive && canIncrement(state.alloc, j, state.budget),
      dec: interactive && canDecrement(state.alloc, j),
    }),
    [interactive, state.alloc, state.budget],
  )

  const pushPopFromDiff = useCallback(
    (j: number, beforeK: Kpis, afterK: Kpis, dir: 1 | -1) => {
      let gainedPop = 0
      let gainedN = 0
      let lostPop = 0
      let lostN = 0
      for (let i = 0; i < model.nV; i++) {
        const a = beforeK.villageDays[i]
        const b = afterK.villageDays[i]
        if (a < 1 && b >= 1) {
          gainedPop += model.pop[i]
          gainedN++
        } else if (a >= 1 && b < 1) {
          lostPop += model.pop[i]
          lostN++
        }
      }
      if (dir > 0 && gainedN > 0) addPop(j, `+${people(gainedPop)}`, copy.world.preview.newly(gainedN), 'gain')
      else if (dir < 0 && lostN > 0) addPop(j, `−${people(lostPop)}`, copy.world.preview.lost(lostN), 'loss')
      else addPop(j, dayCount(dir > 0 ? '+1' : '−1'), scenario.facilities[j].short, dir > 0 ? 'gain' : 'loss')
    },
    [model, scenario, addPop],
  )

  const triggerLanding = useCallback((j: number) => {
    const key = Date.now()
    setLanding({ j, key })
    window.setTimeout(() => setLanding((cur) => (cur?.key === key ? null : cur)), 240)
  }, [])

  const triggerDenied = useCallback((j: number, dir: 1 | -1) => {
    const key = Date.now()
    setDenied({ j, key })
    sound.play('deny', { pan: stageRef.current?.clinicPan(j) ?? 0 })
    window.setTimeout(() => setDenied((cur) => (cur?.key === key ? null : cur)), 280)
    if (dir > 0 && remaining(state.alloc, state.budget) < 1) {
      addToast(copy.world.preview.blockedEmpty, 'same')
    }
  }, [state.alloc, state.budget, addToast])

  const doInc = useCallback(
    (j: number) => {
      if (!canIncrement(state.alloc, j, state.budget)) {
        triggerDenied(j, 1)
        return
      }
      const next = increment(state.alloc, j, state.budget)
      const afterK = computeKpis(model, next, state.T)
      const seq = seqRef.current++
      const plan = planOp(model, seq, j, 1, state.T, liveK.villageDays, afterK.villageDays, reduced)
      const t0 = performance.now()
      // 불씨 비행 연출(트레이 → 등칸)
      if (!reduced && trayRef.current && stageRef.current) {
        const tr = trayRef.current.getBoundingClientRect()
        const to = stageRef.current.chamberScreen(j, Math.floor(state.alloc[j]))
        const used = total(state.alloc)
        const assumed = state.budget > 10 && used >= 10
        if (to) emberRef.current?.fly({ x: tr.left + 44, y: tr.top + tr.height / 2 }, to, EMBER_MS, 0, assumed ? 'is-assumed' : '')
      }
      setStageEvent({ plan, t0, before: state.alloc, after: next })
      sound.cues(
        lightCues(plan, {
          level: Math.max(0, Math.ceil(next[j]) - 1),
          clinicPan: stageRef.current?.clinicPan(j) ?? 0,
          villagePan: (i) => stageRef.current?.villagePan(i) ?? 0,
        }),
        'light',
      )
      dispatch({ type: 'INC', j, prologueUidang: uidangIdx, prologueBanpo: banpoIdx })
      triggerLanding(j)
      pushPopFromDiff(j, liveK, afterK, 1)
    },
    [state.alloc, state.budget, state.T, model, liveK, reduced, uidangIdx, banpoIdx, triggerDenied, triggerLanding, pushPopFromDiff],
  )

  const doDec = useCallback(
    (j: number) => {
      if (!canDecrement(state.alloc, j)) {
        triggerDenied(j, -1)
        return
      }
      const next = decrement(state.alloc, j)
      const afterK = computeKpis(model, next, state.T)
      const seq = seqRef.current++
      const plan = planOp(model, seq, j, -1, state.T, liveK.villageDays, afterK.villageDays, reduced)
      setStageEvent({ plan, t0: performance.now(), before: state.alloc, after: next })
      sound.cues(
        lightCues(plan, {
          level: Math.max(0, Math.ceil(state.alloc[j]) - 1),
          clinicPan: stageRef.current?.clinicPan(j) ?? 0,
          villagePan: (i) => stageRef.current?.villagePan(i) ?? 0,
        }),
        'light',
      )
      dispatch({ type: 'DEC', j })
      pushPopFromDiff(j, liveK, afterK, -1)
    },
    [state.alloc, state.T, model, liveK, reduced, triggerDenied, pushPopFromDiff],
  )

  const doMove = useCallback(
    (fromJ: number, toJ: number) => {
      if (!canTransfer(state.alloc, fromJ, toJ)) {
        triggerDenied(toJ, 1)
        return
      }
      const next = transfer(state.alloc, fromJ, toJ)
      const afterK = computeKpis(model, next, state.T)
      const seq = seqRef.current++
      const plan = planMove(model, seq, fromJ, toJ, state.T, liveK.villageDays, afterK.villageDays, reduced)
      const t0 = performance.now()
      if (!reduced && stageRef.current) {
        const fromPt = stageRef.current.clinicScreen(fromJ)
        const toPt = stageRef.current.chamberScreen(toJ, Math.floor(state.alloc[toJ]))
        if (fromPt && toPt) emberRef.current?.fly(fromPt, toPt, MOVE_EMBER_MS, 0)
      }
      setStageEvent({ plan, t0, before: state.alloc, after: next })
      sound.cues(
        lightCues(plan, {
          level: Math.max(0, Math.ceil(next[toJ]) - 1),
          clinicPan: stageRef.current?.clinicPan(toJ) ?? 0,
          fromPan: stageRef.current?.clinicPan(fromJ) ?? 0,
          villagePan: (i) => stageRef.current?.villagePan(i) ?? 0,
        }),
        'light',
      )
      dispatch({ type: 'MOVE', fromJ, toJ, prologueUidang: uidangIdx, prologueBanpo: banpoIdx })
      setSelectedFacility(toJ)
      triggerLanding(toJ)
      pushPopFromDiff(toJ, liveK, afterK, 1)
    },
    [state.alloc, state.T, model, liveK, reduced, uidangIdx, banpoIdx, triggerDenied, triggerLanding, pushPopFromDiff],
  )

  const doThreshold = useCallback(
    (T: Threshold) => {
      if (T === state.T) return
      const afterK = computeKpis(model, state.alloc, T)
      const seq = seqRef.current++
      const plan = planThreshold(model, seq, state.T, T, state.alloc, liveK.villageDays, afterK.villageDays, reduced)
      setStageEvent({ plan, t0: performance.now(), before: state.alloc, after: state.alloc })
      sound.cues(
        lightCues(plan, {
          level: 0,
          clinicPan: 0,
          villagePan: (i) => stageRef.current?.villagePan(i) ?? 0,
        }),
        'light',
      )
      dispatch({ type: 'SET_THRESHOLD', T })
    },
    [state.T, state.alloc, model, liveK, reduced],
  )

  // 포인터 드래그 전역 처리(마우스·태블릿 터치 공통)
  useEffect(() => {
    if (!drag) return
    const onMove = (e: PointerEvent) => {
      const targetJ = stageRef.current?.clinicAtScreen(e.clientX, e.clientY, 58) ?? null
      let overTray = false
      if (trayRef.current) {
        const r = trayRef.current.getBoundingClientRect()
        overTray = e.clientX >= r.left - 16 && e.clientX <= r.right + 16 && e.clientY >= r.top - 28 && e.clientY <= r.bottom + 16
      }
      setDrag((cur) => (cur ? { ...cur, x: e.clientX, y: e.clientY, targetJ, overTray } : null))
    }
    const onUp = (e: PointerEvent) => {
      const targetJ = stageRef.current?.clinicAtScreen(e.clientX, e.clientY, 58) ?? null
      let overTray = false
      if (trayRef.current) {
        const r = trayRef.current.getBoundingClientRect()
        overTray = e.clientX >= r.left - 16 && e.clientX <= r.right + 16 && e.clientY >= r.top - 28 && e.clientY <= r.bottom + 16
      }
      if (drag.source === 'tray' && targetJ !== null) {
        doInc(targetJ)
      } else if (drag.source === 'clinic' && drag.fromJ !== null) {
        if (targetJ !== null && targetJ !== drag.fromJ) doMove(drag.fromJ, targetJ)
        else if (overTray) doDec(drag.fromJ)
      }
      setDrag(null)
    }
    const onCancel = () => setDrag(null)
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onCancel)
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onCancel)
    }
  }, [drag, doInc, doDec, doMove])

  // 키보드 단축키(Ctrl+Z 되돌리기 · R 시점 초기화 · Esc 닫기)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        if (interactive && state.history.length > 0) {
          e.preventDefault()
          dispatch({ type: 'UNDO' })
        }
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault()
        setIsTop(false)
        stageRef.current?.preset('overview')
      } else if (e.key === 'Escape') {
        if (drag) setDrag(null)
        else if (limitsOpen) setLimitsOpen(false)
        else if (shareOpen) setShareOpen(false)
        else if (selectedVillage !== null) setSelectedVillage(null)
        else if (selectedFacility !== null) setSelectedFacility(null)
        else if (notesOpen) setNotesOpen(false)
        else if (metricsOpen) setMetricsOpen(false)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [interactive, state.history.length, drag, limitsOpen, shareOpen, selectedVillage, selectedFacility, notesOpen, metricsOpen])

  // 막 이동 시 카메라·선택 상태 정리
  const clearTransient = useCallback(() => {
    setSelectedFacility(null)
    setSelectedVillage(null)
    setSelectedEmd(null)
    setHoverChip(null)
    setDrag(null)
    setIsTop(false)
    stageRef.current?.preset('overview')
  }, [])

  const jumpToScreen = useCallback(
    (target: V2Screen) => {
      clearTransient()
      if (target === 'title') dispatch({ type: 'GO_TITLE', current: scenario.current_allocation })
      else if (target === 'prologue') dispatch({ type: 'START_PROLOGUE', current: scenario.current_allocation })
      else if (target === 'act1') dispatch({ type: 'ENTER_ACT1', current: scenario.current_allocation })
      else if (target === 'act2') dispatch({ type: 'ENTER_ACT2', mission: state.act2Mission })
      else if (target === 'act3')
        dispatch({ type: 'ENTER_ACT3', current: scenario.current_allocation, referenceM2: landscape.missions.m2.reference.x })
      else if (target === 'act4') dispatch({ type: 'ENTER_ACT4' })
      else if (target === 'act5') dispatch({ type: 'ENTER_ACT5' })
    },
    [clearTransient, scenario.current_allocation, state.act2Mission, landscape.missions.m2.reference.x],
  )

  // 공간 미리보기(드래그 중 또는 칩 가리키기 중): 지도의 마을 윤곽만!
  const spatialPreview = useMemo(() => {
    if (!interactive) return null
    if (drag) {
      if (drag.source === 'tray' && drag.targetJ !== null && canIncrement(state.alloc, drag.targetJ, state.budget)) {
        const d = spatialTierDiff(model, state.T, liveK.villageDays, increment(state.alloc, drag.targetJ, state.budget))
        return { gain: d.gain, loss: d.loss }
      }
      if (drag.source === 'clinic' && drag.fromJ !== null) {
        if (drag.targetJ !== null && drag.targetJ !== drag.fromJ && canTransfer(state.alloc, drag.fromJ, drag.targetJ)) {
          const d = spatialTierDiff(model, state.T, liveK.villageDays, transfer(state.alloc, drag.fromJ, drag.targetJ))
          return { gain: d.gain, loss: d.loss }
        }
        if (drag.overTray && canDecrement(state.alloc, drag.fromJ)) {
          const d = spatialTierDiff(model, state.T, liveK.villageDays, decrement(state.alloc, drag.fromJ))
          return { gain: d.gain, loss: d.loss }
        }
      }
      return null
    }
    if (hoverChip) {
      const { j, dir } = hoverChip
      if (dir > 0 && canIncrement(state.alloc, j, state.budget)) {
        const d = spatialTierDiff(model, state.T, liveK.villageDays, increment(state.alloc, j, state.budget))
        return { gain: d.gain, loss: d.loss }
      }
      if (dir < 0 && canDecrement(state.alloc, j)) {
        const d = spatialTierDiff(model, state.T, liveK.villageDays, decrement(state.alloc, j))
        return { gain: d.gain, loss: d.loss }
      }
    }
    return null
  }, [interactive, drag, hoverChip, state.alloc, state.budget, state.T, model, liveK.villageDays])

  // 선택적 숫자 미리보기(실험실 / 토글 켠 경우만)
  const numericPreviewInfo = useMemo<PreviewInfo | null>(() => {
    if (!state.numericPreview || !interactive || !hoverChip || drag) return null
    const { j, dir } = hoverChip
    const ok = allowedFor(j)
    const allowed = dir > 0 ? ok.inc : ok.dec
    const reason = !allowed ? (dir > 0 ? (rem < 1 ? 'empty' : 'max') : 'none') : null
    return buildPreview({
      model,
      T: state.T,
      alloc: state.alloc,
      k: liveK,
      j,
      dir,
      fac: scenario.facilities[j].short,
      allowed,
      reason,
      text: copy.world.preview,
    })
  }, [state.numericPreview, interactive, hoverChip, drag, allowedFor, rem, model, state.T, state.alloc, liveK, scenario.facilities])

  // 기준선 & 유령 탑 계산
  const labCompareK = useMemo(
    () => (state.screen === 'act5' && state.compareCode ? computeKpis(model, state.compareCode.alloc, state.T) : null),
    [state.screen, state.compareCode, model, state.T],
  )
  const baseK = labCompareK ?? currentK
  const baseLabel =
    state.screen === 'act5' && state.compareCode ? state.compareCode.code : copy.kpi.legendCurrent

  const ghostAlloc = useMemo<readonly number[] | null>(() => {
    if (state.screen !== 'act5') return null
    if (state.compareCode) return state.compareCode.alloc
    if (state.labGhost === 'current') return scenario.current_allocation
    if (state.labGhost === 'm1') return landscape.missions.m1.reference.x
    if (state.labGhost === 'm2') return landscape.missions.m2.reference.x
    if (state.labGhost === 'm3') return landscape.missions.m3.reference.x
    return null
  }, [state.screen, state.compareCode, state.labGhost, scenario.current_allocation, landscape.missions])

  // 3D 무대 뷰 객체
  const isAct4Overlap = state.screen === 'act4' && state.act4Tab === 'overlap'
  const isAct4Sheet = state.screen === 'act4' && (state.act4Tab === 'board' || state.act4Tab === 'table' || state.act4Tab === 'landscape')

  const emdValues = useMemo<string[] | null>(() => {
    if (state.screen === 'act2' && state.act2Mission === 'm2') {
      return settledK.emdDays.map((d) => `${d.toFixed(1)}`)
    }
    if (state.screen === 'act2' && state.act2Mission === 'm3') {
      return emdShareAtLeast(model, settledK.villageDays, 3).map((s) => copy.village.emdThickShare(Math.round(s * 100)))
    }
    return null
  }, [state.screen, state.act2Mission, settledK, model])

  const stageView = useMemo<StageView>(
    () => ({
      mode: 'normal',
      alloc: state.alloc,
      T: state.T,
      villageDays: isAct4Overlap ? overlapData.minDays : liveK.villageDays,
      baseDays: baseK.villageDays,
      deltaMode: state.deltaMode || Boolean(labCompareK),
      emdDays: liveK.emdDays,
      worstEmd: state.screen === 'title' || isAct4Overlap ? null : liveK.worstEmd,
      ghostAlloc,
      hoverFacility: drag ? drag.targetJ : (hoverChip?.j ?? null),
      selectedFacility,
      selectedVillage,
      dragOriginFacility: drag?.source === 'clinic' ? drag.fromJ : null,
      dragTargetFacility: drag?.targetJ ?? null,
      highlightEmd: hoverEmd ?? selectedEmd,
      emphasis,
      event: stageEvent,
      autoRotate: state.screen === 'title',
      reducedMotion: reduced,
      emdValues,
      celebrate: celebrateSeq,
      preview: spatialPreview,
      keyPan: !limitsOpen && !shareOpen && !isAct4Sheet,
      overlap: isAct4Overlap
        ? {
            cat: overlapData.cat,
            hits: overlapData.hits,
            days: fResults.map((r) => r.k15.villageDays),
            focus: state.overlapFocus,
          }
        : null,
    }),
    [
      state.alloc,
      state.T,
      state.deltaMode,
      state.screen,
      state.overlapFocus,
      isAct4Overlap,
      isAct4Sheet,
      overlapData,
      liveK,
      baseK,
      labCompareK,
      ghostAlloc,
      drag,
      hoverChip,
      selectedFacility,
      selectedVillage,
      hoverEmd,
      selectedEmd,
      emphasis,
      stageEvent,
      reduced,
      emdValues,
      celebrateSeq,
      spatialPreview,
      limitsOpen,
      shareOpen,
      fResults,
    ],
  )

  const stageInsets = useMemo(() => {
    const top = 56
    const bottom = interactive ? 92 : 20
    const left = state.screen === 'title' ? Math.min(440, Math.round(width * 0.36)) : width >= 1120 ? 330 : 16
    const right = metricsOpen || notesOpen || state.debrief ? Math.min(400, Math.round(width * 0.32)) : 16
    return { left, right, top, bottom }
  }, [state.screen, state.debrief, interactive, width, metricsOpen, notesOpen])

  const layoutKey = `${state.screen}:${state.act4Tab}:${metricsOpen ? 1 : 0}:${notesOpen ? 1 : 0}:${state.debrief ? 1 : 0}:${width}x${height}`

  const handleStageClick = useCallback(
    (pick: Pick) => {
      if (isAct4Sheet || state.screen === 'title') return
      if (!pick) {
        setSelectedFacility(null)
        setSelectedVillage(null)
        return
      }
      if (pick.kind === 'facility') {
        setSelectedVillage(null)
        if (interactive) {
          if (rem >= 1 && canIncrement(state.alloc, pick.index, state.budget)) {
            doInc(pick.index)
            setSelectedFacility(pick.index)
          } else {
            setSelectedFacility((cur) => (cur === pick.index ? null : pick.index))
          }
        }
      } else if (pick.kind === 'village') {
        setSelectedFacility(null)
        setSelectedVillage(pick.index)
        sound.play('select', { pan: stageRef.current?.villagePan(pick.index) ?? 0 })
      } else if (pick.kind === 'emd') {
        setSelectedFacility(null)
        setSelectedVillage(null)
        setSelectedEmd(pick.index)
      }
    },
    [isAct4Sheet, state.screen, state.alloc, state.budget, interactive, rem, doInc],
  )

  const handleStageDoubleClick = useCallback(
    (pick: Pick) => {
      if (pick?.kind === 'emd') {
        setSelectedEmd(pick.index)
        stageRef.current?.focusEmd(pick.index)
      }
    },
    [],
  )

  // 확정 동작(1막 / 2막)
  const confirmAct1 = () => {
    sound.play('confirm')
    setCelebrateSeq((s) => s + 1)
    dispatch({ type: 'CONFIRM_ACT1' })
  }

  const confirmAct2 = () => {
    sound.play('confirm')
    setCelebrateSeq((s) => s + 1)
    dispatch({ type: 'CONFIRM_ACT2', evaluate })
  }

  const proceedAfterDebrief = () => {
    if (!state.debrief) return
    clearTransient()
    if (state.debrief.kind === 'act1') {
      dispatch({ type: 'ENTER_ACT2', mission: 'm1', carryFrom: state.act1Alloc ?? state.alloc })
    } else {
      const m = state.debrief.mission ?? state.act2Mission
      const nxt = nextAct2Mission(m)
      if (nxt) dispatch({ type: 'ENTER_ACT2', mission: nxt, carryFrom: state.alloc })
      else dispatch({ type: 'ENTER_ACT3', current: scenario.current_allocation, referenceM2: landscape.missions.m2.reference.x })
    }
  }

  const goalKpiForDrawer: KpiKey | null =
    state.screen === 'act1'
      ? 'cov1Pop'
      : state.screen === 'act2'
        ? state.act2Mission === 'm1'
          ? 'meanDays'
          : state.act2Mission === 'm2'
            ? 'worstEmdDays'
            : 'cov3Pop'
        : null

  const showChips = state.screen !== 'title' && !isAct4Sheet
  const showTray = interactive && state.screen !== 'prologue'

  const trayPrimary = useMemo(() => {
    if (state.screen === 'act1') {
      return {
        label: copy.v2.act1.confirm,
        disabled: rem > 0.01,
        hint: rem > 0.01 ? copy.world.finishHint(Math.ceil(rem)) : undefined,
        action: confirmAct1,
      }
    }
    if (state.screen === 'act2') {
      const n = state.act2Mission === 'm1' ? 1 : state.act2Mission === 'm2' ? 2 : 3
      return {
        label: copy.v2.act2.confirm(n),
        disabled: rem > 0.01,
        hint: rem > 0.01 ? copy.world.finishHint(Math.ceil(rem)) : undefined,
        action: confirmAct2,
      }
    }
    if (state.screen === 'act4' && state.act4Tab === 'compromise') {
      const compOk = rem <= 0.01 && checkCompromise15(liveK15, landscape).allOk
      return {
        label: copy.v2.act4.compromise.saveCompromise,
        disabled: !compOk,
        action: () => {
          sound.play('goal')
          setCelebrateSeq((s) => s + 1)
          dispatch({ type: 'SAVE_COMPROMISE' })
          addToast(copy.v2.act4.compromise.foundTitle, 'gain')
        },
      }
    }
    return null
  }, [state.screen, state.act2Mission, state.act4Tab, rem, liveK15, landscape])

  return (
    <div className={`v2-app screen-${state.screen}`}>
      <Stage
        ref={stageRef}
        data={data}
        model={model}
        world={world}
        hm={hm}
        view={stageView}
        insets={stageInsets}
        layoutKey={layoutKey}
        onHover={(p) => {
          if (p?.kind === 'emd') setHoverEmd(p.index)
          else setHoverEmd(null)
        }}
        onClick={handleStageClick}
        onDoubleClick={handleStageDoubleClick}
        anchors={
          showChips ? (
            <ClinicChips
              scenario={scenario}
              order={order}
              alloc={state.alloc}
              ghost={ghostAlloc}
              interactive={interactive}
              remaining={rem}
              selectedFacility={selectedFacility}
              dragOrigin={drag?.source === 'clinic' ? drag.fromJ : null}
              dragTarget={drag?.targetJ ?? null}
              allowed={allowedFor}
              preview={numericPreviewInfo}
              showNumericPreview={state.numericPreview}
              landing={landing}
              denied={denied}
              pops={pops}
              coach={state.screen === 'prologue' && !state.prologueDone ? uidangIdx : null}
              coachTarget={state.screen === 'prologue' && !state.prologueDone ? banpoIdx : null}
              nameOnly={isAct4Overlap}
              onHover={(j, dir) => setHoverChip(j === null ? null : { j, dir: dir ?? 1 })}
              onSelect={setSelectedFacility}
              onInc={doInc}
              onDec={doDec}
              onDenied={triggerDenied}
              onStartDragFromClinic={(j, x, y) => {
                sound.play('dragPickup', { pan: stageRef.current?.clinicPan(j) ?? 0 })
                setSelectedFacility(null)
                setHoverChip(null)
                setDrag({ source: 'clinic', fromJ: j, assumed: false, x, y, targetJ: j, overTray: false })
              }}
            />
          ) : null
        }
      />

      <EmberLayer ref={emberRef} />

      {/* 드래그 중 커서/손가락을 따라다니는 불씨 */}
      {drag && (
        <div
          className={`v2-drag-ember${drag.assumed ? ' is-assumed' : ''}${drag.targetJ !== null && drag.targetJ !== drag.fromJ ? ' is-snapped' : ''}`}
          style={{ transform: `translate(${drag.x}px, ${drag.y}px)` }}
          aria-hidden="true"
        />
      )}

      <V2TopBar
        screen={state.screen}
        isTop={isTop}
        deltaMode={state.deltaMode}
        metricsOpen={metricsOpen}
        notesOpen={notesOpen}
        notesUnlockedCount={unlockedNotes.length}
        numericPreview={state.numericPreview}
        showControls={state.screen !== 'title' && !isAct4Sheet}
        showNumericToggle={state.screen === 'act5' || state.screen === 'act2' || state.screen === 'act1'}
        lang={lang}
        onJump={jumpToScreen}
        onToggleTop={() => {
          const next = !isTop
          setIsTop(next)
          stageRef.current?.preset(next ? 'top' : 'overview')
        }}
        onResetView={() => {
          setIsTop(false)
          stageRef.current?.preset('overview')
        }}
        onToggleDelta={() => dispatch({ type: 'TOGGLE_DELTA' })}
        onToggleMetrics={() => {
          setMetricsOpen((v) => !v)
          setNotesOpen(false)
        }}
        onToggleNotes={() => {
          setNotesOpen((v) => !v)
          setMetricsOpen(false)
        }}
        onToggleNumeric={() => dispatch({ type: 'TOGGLE_NUMERIC_PREVIEW' })}
        onOpenLimits={() => setLimitsOpen(true)}
        onChangeLang={onLang}
      />

      {/* 각 막의 최소 HUD */}
      {state.screen === 'title' && (
        <TitleOverlay
          manifest={manifest}
          onStart={() => {
            sound.unlock()
            sound.play('confirm')
            dispatch({ type: 'START_PROLOGUE', current: scenario.current_allocation })
          }}
          onJumpLab={() => {
            sound.unlock()
            dispatch({ type: 'ENTER_ACT5', initialAlloc: scenario.current_allocation, initialBudget: 15, initialT: 15 })
          }}
        />
      )}

      {state.screen === 'prologue' && (
        <PrologueHud
          done={state.prologueDone}
          currentK={currentK}
          liveK={liveK}
          model={model}
          onNext={() => {
            clearTransient()
            dispatch({ type: 'ENTER_ACT1', keepCurrent: true, current: scenario.current_allocation })
          }}
          onSkip={() => {
            clearTransient()
            dispatch({ type: 'ENTER_ACT1', keepCurrent: false, current: scenario.current_allocation })
          }}
        />
      )}

      {state.screen === 'act1' && !state.debrief && <Act1Hud liveK={liveK} manifest={manifest} />}

      {state.screen === 'act2' && !state.debrief && (
        <Act2Hud state={state} scenario={scenario} model={model} landscape={landscape} liveK={liveK} />
      )}

      {state.screen === 'act3' && (
        <Act3Hud
          state={state}
          model={model}
          onThreshold={doThreshold}
          onSource={(source: Act3Source) =>
            dispatch({
              type: 'SET_ACT3_SOURCE',
              source,
              current: scenario.current_allocation,
              references: {
                m1: landscape.missions.m1.reference.x,
                m2: landscape.missions.m2.reference.x,
                m3: landscape.missions.m3.reference.x,
              },
            })
          }
          onNext={() => {
            clearTransient()
            dispatch({ type: 'ENTER_ACT4', tab: 'board' })
          }}
        />
      )}

      {state.screen === 'act4' && (
        <FinaleV2
          tab={state.act4Tab}
          results={fResults}
          compromiseAlloc={state.compromiseAlloc}
          liveAlloc={state.alloc}
          liveK15={liveK15}
          currentAlloc={scenario.current_allocation}
          currentK15={currentK15}
          scenario={scenario}
          geometry={geometry}
          model={model}
          landscape={landscape}
          manifest={manifest}
          hillshade={hillshade}
          world={world}
          overlapFocus={state.overlapFocus}
          onTab={(tab: Act4Tab) => {
            setSelectedFacility(null)
            setSelectedVillage(null)
            dispatch({ type: 'SET_ACT4_TAB', tab, fallbackAlloc: landscape.missions.m2.reference.x })
          }}
          onOverlapFocus={(cat) => dispatch({ type: 'SET_OVERLAP_FOCUS', cat })}
          onSaveCompromise={() => {
            sound.play('goal')
            setCelebrateSeq((s) => s + 1)
            dispatch({ type: 'SAVE_COMPROMISE' })
            addToast(copy.v2.act4.compromise.foundTitle, 'gain')
          }}
          onLoadCompromiseBase={(alloc) => dispatch({ type: 'LOAD_COMPROMISE_BASE', alloc })}
          onShareImage={() => setShareOpen(true)}
          onOpenLab={() => {
            clearTransient()
            dispatch({ type: 'ENTER_ACT5', initialAlloc: fResults[1].alloc, initialBudget: 15, initialT: 15 })
          }}
        />
      )}

      {state.screen === 'act5' && (
        <LabHud
          state={state}
          scenario={scenario}
          model={model}
          liveK={liveK}
          onBudget={(budget) => dispatch({ type: 'SET_BUDGET', budget })}
          onThreshold={doThreshold}
          onToggleNumeric={() => dispatch({ type: 'TOGGLE_NUMERIC_PREVIEW' })}
          onGhost={(ghost: LabGhost) => dispatch({ type: 'SET_LAB_GHOST', ghost })}
          onSaveSlot={(slot) => {
            dispatch({ type: 'SAVE_SLOT', slot })
            sound.play('select')
          }}
          onLoadSlot={(slot) => {
            dispatch({ type: 'LOAD_SLOT', slot })
            sound.play('confirm')
          }}
          onCompareCode={(c) => dispatch({ type: 'SET_COMPARE_CODE', code: c })}
        />
      )}

      {/* 하단 불씨 트레이(서막·1막·2막·4막 타협·5막 실험실) */}
      {(showTray || (state.screen === 'prologue' && !state.prologueDone)) && (
        <EmberTray
          left={rem}
          budget={state.budget}
          showSplit={state.budget > 10}
          draggingFromClinic={drag?.source === 'clinic'}
          dropZoneActive={Boolean(drag?.overTray)}
          trayRef={trayRef}
          canUndo={state.history.length > 0}
          onUndo={() => dispatch({ type: 'UNDO' })}
          onClearAll={
            state.screen === 'act1' || state.screen === 'act2' || state.screen === 'act5'
              ? () => dispatch({ type: 'CLEAR_ALL' })
              : undefined
          }
          onRestoreReal={state.screen === 'act1' || state.screen === 'act5' ? () => dispatch({ type: 'RESTORE_REAL', current: scenario.current_allocation }) : undefined}
          primaryLabel={trayPrimary?.label}
          primaryDisabled={trayPrimary?.disabled}
          primaryHint={trayPrimary?.hint}
          onPrimary={trayPrimary?.action}
          onStartDragFromTray={(assumed, x, y) => {
            sound.play('dragPickup')
            setSelectedFacility(null)
            setHoverChip(null)
            setDrag({ source: 'tray', fromJ: null, assumed, x, y, targetJ: null, overTray: false })
          }}
        />
      )}

      {/* 1막·2막 확정 후 성찰 오버레이(스포일러 없음) */}
      <ReflectionOverlay
        state={state}
        scenario={scenario}
        model={model}
        currentK={currentK15}
        onEditAgain={() => dispatch({ type: 'CLOSE_DEBRIEF' })}
        onProceed={proceedAfterDebrief}
      />

      {/* 마을 클릭 시 경로 점검 카드 */}
      {selectedVillage !== null && !isAct4Sheet && state.screen !== 'title' && (
        <VillageCard
          scenario={scenario}
          model={model}
          villageIndex={selectedVillage}
          T={state.T}
          alloc={state.alloc}
          villageDays={liveK.villageDays[selectedVillage]}
          onClose={() => setSelectedVillage(null)}
        />
      )}

      {/* 슬라이드 서랍: 지표·읍면 & 공주 관찰 노트 */}
      <MetricsDrawer
        open={metricsOpen}
        scenario={scenario}
        model={model}
        manifest={manifest}
        T={state.T}
        alloc={state.alloc}
        k={liveK}
        baseK={baseK}
        baseLabel={baseLabel}
        goalKey={goalKpiForDrawer}
        selectedEmd={selectedEmd}
        onSelectEmd={(m) => {
          setSelectedEmd(m)
          if (m !== null) stageRef.current?.focusEmd(m)
        }}
        onHoverEmd={setHoverEmd}
        onEmphasis={setEmphasis}
        onClose={() => setMetricsOpen(false)}
      />

      <FieldNotesDrawer open={notesOpen} unlocked={unlockedSet} onClose={() => setNotesOpen(false)} />

      {/* 결과 이미지 저장(2400px PNG) & 자료와 한계 */}
      {shareOpen && (
        <ShareDialog
          input={{
            results: fResults,
            scenario,
            geometry,
            model,
            manifest,
            hillshade,
            world,
          }}
          onClose={() => setShareOpen(false)}
        />
      )}

      {limitsOpen && <DataLimits manifest={manifest} onClose={() => setLimitsOpen(false)} />}

      <Toasts items={toasts} layout={layoutKey} pops={pops.map((p) => p.id).join(',')} />
    </div>
  )
}
