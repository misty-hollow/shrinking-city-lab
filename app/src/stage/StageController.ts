/**
 * 3D 무대(설계안 6절, 6-16 v0.4 「불빛이 닿는 골짜기」). React와 떨어진 명령형 three.js 장면이다.
 * 화면 상태는 update(view)로만 받는다.
 *
 * 9월 말 해질녘의 공주 디오라마: 땅 덩어리·나무 덩이 위에 마을의 집(한 채 ≈ 주민 50명), 보건지소 건물과 진료등 탑.
 * 데이터 채널은 셋뿐이다 — 빛(진료가 닿는다), 등칸 수(진료일), ▲▼ 깃발(기준선 대비). 서비스권 원·버퍼·등시선 면은
 * 그리지 않는다(6-6): 도달은 마을의 빛으로 보이고, 개별 관계는 가리킬 때 실제 도로망 경로의 빛과 `도로망 n분`으로 읽는다.
 * 조작의 계산은 이미 끝나 있다. 무대는 그 결과를 빛의 순서(lightPlan)대로 보여 줄 뿐이다.
 *
 * v0.5(설계안 6-17 「세계가 먼저」): 지소 말풍선·마을 표지는 React가 그린 HTML이고, 무대는 그 자리(세계 좌표 → 화면)만
 * 맞춘다(`data-anchor="j:3"`, `"v:12"`). 놓기 전 미리보기는 바뀔 마을의 집 테두리 빛, 놓은 뒤에는 빛이 닿는 순간 불빛으로 바뀐다.
 * 위에서 보기도 같은 원근 카메라를 높이 올린 것이라 집·나무·받침이 그대로 보인다(평면 지도로 바꾸지 않는다).
 */

import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { Line2 } from 'three/examples/jsm/lines/Line2.js'
import { LineGeometry } from 'three/examples/jsm/lines/LineGeometry.js'
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js'

import { copy } from '../content/copy'
import type { AppData, PolygonRings } from '../data/types'
import { glyphSize } from '../engine/compare'
import { allocDays, dec, minUnit, people, roadMinutes, weekDays } from '../engine/format'
import { type Model, type Threshold, facilitiesReaching, nearestFacility, tierOf, villagesReachedBy } from '../engine/kpi'
import { ClinicLayer, CHAMBERS } from './clinics'
import { EngravedLabels } from './engraved'
import { CAMERA_SETTLED } from './events'
import { FlagLayer } from './flags'
import { OverlapMarks } from './overlapMarks'
import { HouseLayer, type VillageLevel } from './houses'
import { KeyPan, PAN_SPEED, panKeyOf } from './keyPan'
import type { LightPlan } from './lightPlan'
import { LightPaths } from './lightPaths'
import { PALETTE } from './palette'
import { SunShadow, markCasters, patchTerrainShadow } from './shadow'
import { type ProbeState, type QualityState, afterProbe, initialProbe, initialQuality, lowestQualityLevel, nextQuality, probeDue, qualityLadder, windowMedian } from './quality'
import { type GlowUniforms, makeGlowUniforms, makeSceneUniforms, type SceneUniforms } from './shaders'
import { BASE_Y, bakeTerrain } from './terrainBake'
import { type Heightmap, drapePath, pointInPolygons } from './terrain'
import { TreeLayer } from './trees'
import type { World } from './world'

export type Pick = { kind: 'facility' | 'village' | 'emd'; index: number } | null
export type Emphasis = 'worst' | 'zero' | 'thick' | null
export type StageMode = 'normal' | 'intro-villages' | 'intro-towers'

export interface StageEvent {
  plan: LightPlan
  /** 계획 시작(performance.now) */
  t0: number
  before: readonly number[]
  after: readonly number[]
}

export interface StageView {
  mode: StageMode
  alloc: readonly number[]
  T: Threshold
  villageDays: Float64Array
  baseDays: Float64Array | null
  deltaMode: boolean
  emdDays: number[]
  worstEmd: number | null
  ghostAlloc: readonly number[] | null
  hoverFacility: number | null
  selectedFacility: number | null
  /** 클릭해 고정한 마을(경로 점검기). 없으면 hover만 따른다 */
  selectedVillage?: number | null
  /** 드래그 중인 출발·도착 지소 */
  dragOriginFacility?: number | null
  dragTargetFacility?: number | null
  highlightEmd: number | null
  /** 디브리핑에서 고른 마을 묶음(차가운 윤곽) */
  highlightVillages?: readonly number[] | null
  emphasis: Emphasis
  /** 직전 조작·기준 변경의 빛 순서 */
  event: StageEvent | null
  autoRotate: boolean
  reducedMotion: boolean
  /** 읍·면 이름 아래 줄(미션 2 = 읍·면 평균 진료일, 미션 3 = 주 3일 이상 주민 비율). 없으면 이름만 */
  emdValues?: readonly string[] | null
  /** 결산(보고서 빛): 장면이 조금 밝아진다 */
  report?: boolean
  /** 목표 달성 순간(값이 바뀌면 장면 빛이 0.6초 따뜻해진다) */
  celebrate?: number
  /** 놓기 전 미리보기: 이 조작으로 단계가 바뀔 마을(단일 방향 또는 지소→지소 동시 얻음/잃음) */
  preview?: { villages?: readonly number[]; sign?: 1 | -1; gain?: readonly number[]; loss?: readonly number[] } | null
  /** 결산의 감상 시간: 카메라가 천천히 한 바퀴 일부를 돈다 */
  appreciate?: boolean
  /** W A S D 지도 이동을 받는가(설계안 6-21). 대화상자·감상 시간에는 false. 없으면 받는다 */
  keyPan?: boolean
  /**
   * S6 겹쳐 보기(설계안 6-19): 마을 갈래(engine overlapCategories)와 배분마다 닿음 비트, 세 배분의 A_i.
   * 있으면 villageDays는 셋 중 가장 낮은 값이고, 탑은 낮추고(한 배분의 진료일이 아니므로), 갈림 마을에 세 칸 기호를 띄운다.
   */
  overlap?: StageOverlap | null
  /** 불씨를 끌고 있는가: 그동안 지도 끌기·확대 제스처를 막는다 */
  dragging?: boolean
}

export interface StageOverlap {
  cat: Uint8Array
  hits: Uint8Array
  days: readonly Float64Array[]
  /** 판에서 고른(가리킨) 갈래: 그 마을들의 집을 청록으로 강조. 없으면 null */
  focus?: number | null
}

export interface StageCallbacks {
  onHover(p: Pick): void
  onClick(p: Pick): void
  onDoubleClick(p: Pick): void
}

export interface Insets {
  left: number
  right: number
  top: number
  bottom: number
}

/** 섬이 가리지 말아야 할 HUD 판(화면 좌표 px) */
export interface ScreenRect {
  x: number
  y: number
  w: number
  h: number
}

/** 해 그림자 지도 한 변(텍셀). 카메라가 보는 땅에 맞추므로 확대하면 그만큼 선명해진다 */
const SHADOW_SIZE = 4096

const EL_DEFAULT = (47 * Math.PI) / 180
/** 위에서 보기: 같은 원근 카메라를 높이(72°) 올린다 — 받침의 두께·집·나무가 그대로 남는다 */
const EL_TOP = (72 * Math.PI) / 180
const FOV = 28
const CELEBRATE_MS = 650

type Rect = { x: number; y: number; w: number; h: number }

function overlaps(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h
}


function levelOf(days: number): 0 | 1 | 2 {
  return tierOf(days)
}

type Tween = { t0: number; dur: number; from: THREE.Vector3; to: THREE.Vector3; fromPos: THREE.Vector3; toPos: THREE.Vector3 }

export class StageController {
  private readonly renderer: THREE.WebGLRenderer
  private readonly scene = new THREE.Scene()
  private readonly persp: THREE.PerspectiveCamera
  private readonly camera: THREE.PerspectiveCamera
  private readonly controls: OrbitControls
  /** 지금 시점(전체 비스듬히 / 위에서) */
  private viewMode: 'overview' | 'top' = 'overview'
  /** React가 그린 말풍선·표지 층(자리만 맞춘다) */
  private anchorLayer: HTMLElement | null = null
  private anchorObserver: MutationObserver | null = null
  private readonly hm: Heightmap
  private readonly model: Model
  private readonly world: World
  private readonly u: SceneUniforms
  private readonly gu: GlowUniforms
  /** 섬 윤곽 표본(윗면·받침 바닥): 전체 시점 맞추기 */
  private readonly fitPts: THREE.Vector3[] = []
  private fitTarget = new THREE.Vector3()
  private fitTop = { dist: 60, target: new THREE.Vector3() }
  private readonly houses: HouseLayer
  private readonly trees: TreeLayer
  /** 적응 화질: 이어서 그린 프레임 간격(ms)과 지금 단계(픽셀 비율 목록의 칸, 그다음 칸 = 나무 절반). 판단은 quality.ts */
  private readonly frameGaps: number[] = []
  private quality: QualityState = initialQuality()
  /** 정지 화면에서 되돌림을 확인하려고 같은 화면을 다시 그리는 중인가(quality.ts) */
  private probing = false
  private probe: ProbeState = initialProbe()
  /** 개발 서버 전용: 판단한 묶음마다 가운데값·프레임 수·단계(성능 창 qualityLog) */
  private readonly qualityLog: { t: number; med: number; frames: number; level: number; probe: boolean }[] = []
  private readonly pixelRatios: number[]
  private renderedLast = false
  private readonly clinics: ClinicLayer
  private readonly paths: LightPaths
  private readonly flags: FlagLayer
  private readonly marks: OverlapMarks
  private readonly engraved: EngravedLabels
  private readonly emdPolys: PolygonRings[][]
  private readonly center: THREE.Vector3
  private readonly extent: { w: number; h: number }
  private fitDistance = 60
  private insets: Insets = { left: 0, right: 0, top: 0, bottom: 0 }
  private occluders: ScreenRect[] = []
  private layoutKey = ''
  /** 사용자가 카메라를 움직이지 않았으면 배치가 바뀔 때 전체 시점을 다시 맞춘다 */
  private atOverview = true
  private width = 1
  private height = 1
  private view: StageView | null = null
  private dirty = true
  private raf = 0
  private lastFrame = performance.now()
  private pointer: { x: number; y: number } | null = null
  /** 지금 무대에 닿아 있는 포인터들(여러 손가락 제스처 판정) */
  private readonly activePointers = new Set<number>()
  /** 두 손가락 이상·취소된 제스처: 모두 뗄 때까지 탭(클릭)으로 보지 않는다 */
  private gestureSuppressed = false
  private pointerMoved = false
  private downAt: { x: number; y: number } | null = null
  private stageHover: Pick = null
  private tween: Tween | null = null
  private readonly keyPan = new KeyPan()
  /** 해 그림자(설계안 6-25). 처음 그릴 때 만든다(섬 크기가 정해진 뒤) */
  private sunShadow: SunShadow | null = null
  /** 그림자를 던지는 물체(집·지소·나무)가 바뀌었다: 다음 그리기에서 그림자 지도도 다시 */
  private castersDirty = true
  /**
   * 마지막 입력이 키보드였나(키를 누르면 true, 포인터를 누르면 false): 마우스로 눌러 생긴 포커스와 키보드 포커스를 가른다.
   * :focus-visible은 스크립트로 옮긴 포커스(↑ ↓로 옆 말풍선, 판을 닫은 뒤 복귀)에서 판단이 갈려 직접 센다
   */
  private keyboardInput = false
  private camMoving = false
  private readonly panRight = new THREE.Vector3()
  private readonly panUp = new THREE.Vector3()
  private readonly panStep = new THREE.Vector3()
  private lastEventSeq = -1
  private lastCelebrate = -1
  private celebrateAt = -1e9
  private worstKey = ''
  private highlightKey = ''
  private worstLine: THREE.Group = new THREE.Group()
  private highlightLine: THREE.Group = new THREE.Group()
  private readonly worstMat: LineMaterial
  private readonly highlightMat: LineMaterial
  private readonly lineMats: LineMaterial[] = []
  private readonly raycaster = new THREE.Raycaster()
  private readonly labels: HTMLElement
  private readonly villageLabels: (HTMLDivElement | null)[]
  private timeLabels: { el: HTMLDivElement; pos: THREE.Vector3 }[] = []
  private timeKey = ''
  private readonly tooltip: HTMLDivElement
  private readonly emdLabelPos: { x: number; y: number }[] = []
  private readonly villageTops: THREE.Vector3[]
  private readonly cb: StageCallbacks
  private readonly data: AppData
  private readonly ro: ResizeObserver
  private disposed = false

  constructor(container: HTMLElement, labels: HTMLElement, data: AppData, model: Model, world: World, hm: Heightmap, cb: StageCallbacks) {
    this.cb = cb
    this.data = data
    this.model = model
    this.labels = labels
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' })
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    this.pixelRatios = [dpr, 1.5, 1, 0.75].filter((r, k, a) => r <= dpr && a.indexOf(r) === k)
    this.renderer.setPixelRatio(this.pixelRatios[0])
    this.renderer.domElement.dataset.quality = '0'
    this.renderer.setClearColor(0x000000, 0)
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    container.appendChild(this.renderer.domElement)
    this.renderer.domElement.setAttribute('aria-hidden', 'true')
    // GPU 재설정 뒤 three.js가 문맥을 되살려도, 움직임 없는 화면(플레이·결산·S6)은 다음 입력 전까지 다시 그리지 않는다.
    this.renderer.domElement.addEventListener('webglcontextrestored', this.onContextRestored)

    const sc = data.scenario
    this.hm = hm
    this.world = world
    this.u = makeSceneUniforms()
    this.gu = makeGlowUniforms()
    this.scene.fog = new THREE.Fog(PALETTE.haze, 60, 200)
    this.emdPolys = sc.emds.map((e) => data.geometry.emds.find((g) => g.id === e.id)!.polygons)

    const bake = bakeTerrain(this.hm, data.geometry, this.world, this.u, this.renderer.capabilities.getMaxAnisotropy())
    this.scene.add(bake.mesh, bake.plinth)
    this.terrainMat = bake.mesh.material as THREE.MeshBasicMaterial
    this.plinthMat = bake.plinth.material as THREE.MeshBasicMaterial
    this.topView = bake.topView
    const trees = new TreeLayer(this.world.trees, this.hm, bake.shadowAt, this.u)
    this.trees = trees
    // 땅도 집·나무·지소의 해 그림자를 받는다(설계안 6-25)
    patchTerrainShadow(this.terrainMat, this.u)
    this.houses = new HouseLayer(this.world, this.hm, bake.shadowAt, this.u, this.gu)
    this.clinics = new ClinicLayer(this.world.clinics, this.hm, bake.shadowAt, this.u, this.gu)
    const minutesOf = (i: number, j: number) => model.tenths[i * model.nF + j] / 10
    const outline = data.geometry.outer.polygons.map((p) => [p[0]])
    this.paths = new LightPaths(this.hm, data.geometry.routes.pairs, minutesOf, this.clinics.feet, model.nF, (x, y) => pointInPolygons(x, y, outline))
    this.paths.warm()
    this.villageTops = sc.villages.map((_, i) => this.houses.topOf(i))
    this.flags = new FlagLayer(this.villageTops, this.gu.uPxScale)
    this.marks = new OverlapMarks(this.villageTops, this.gu.uPxScale)
    this.scene.add(trees.group, this.houses.group, this.clinics.group, this.paths.group, this.flags.mesh, this.marks.mesh)

    // 읍·면 이름 자리: 그 읍·면 지소와 4 km 안이면 반대쪽으로 민다(명판과 겹치지 않게).
    sc.emds.forEach((e, m) => {
      let [lx, ly] = data.geometry.emds[m].label
      const f = sc.facilities.find((ff) => ff.emd === e.id)
      if (f) {
        let dx = lx - f.x
        let dy = ly - f.y
        const d = Math.hypot(dx, dy)
        if (d < 4) {
          if (d < 0.3) {
            dx = 0
            dy = -1
          } else {
            dx /= d
            dy /= d
          }
          lx = f.x + dx * 4
          ly = f.y + dy * 4
        }
      }
      this.emdLabelPos.push({ x: lx, y: ly })
    })
    const cl = data.geometry.city_core.label
    this.engraved = new EngravedLabels(this.hm, this.emdLabelPos, { x: cl[0], y: cl[1] })
    this.engraved.onRedraw = () => {
      this.dirty = true
    }
    this.scene.add(this.engraved.group)

    let minx = Infinity
    let miny = Infinity
    let maxx = -Infinity
    let maxy = -Infinity
    for (const p of data.geometry.outer.polygons) for (const [x, y] of p[0]) {
      minx = Math.min(minx, x)
      miny = Math.min(miny, y)
      maxx = Math.max(maxx, x)
      maxy = Math.max(maxy, y)
    }
    this.center = new THREE.Vector3((minx + maxx) / 2, 0.1, -(miny + maxy) / 2)
    this.extent = { w: maxx - minx, h: maxy - miny }
    this.fitTarget.copy(this.center)
    for (const p of data.geometry.outer.polygons) {
      const ring = p[0]
      const step = Math.max(1, Math.floor(ring.length / 160))
      for (let k = 0; k < ring.length; k += step) {
        const [x, y] = ring[k]
        this.fitPts.push(new THREE.Vector3(x, this.hm.sample(x, y) + 0.08, -y), new THREE.Vector3(x, BASE_Y, -y))
      }
    }

    this.persp = new THREE.PerspectiveCamera(FOV, 1, 1, 3000)
    this.camera = this.persp
    this.controls = new OrbitControls(this.persp, this.renderer.domElement)
    this.controls.target.copy(this.center)
    this.controls.enableDamping = true
    this.controls.dampingFactor = 0.12
    this.controls.minPolarAngle = 0
    this.controls.maxPolarAngle = (60 * Math.PI) / 180
    this.controls.screenSpacePanning = false
    // 마우스(설계안 6-2, 2026-10-15 변경): 일반 웹 지도처럼 왼쪽 끌기 = 평행 이동(땅을 따라), 오른쪽 끌기 = 돌리기·기울이기,
    // 휠 = 확대·축소. 왼쪽 클릭(5 px 이하로 움직임)은 그대로 지소 선택·배치다(onPointerUp). 오른쪽 끌기의 브라우저 메뉴는
    // OrbitControls가 캔버스에서 막는다. 이동 범위(clampTarget)·거리 제한·앙각 제한은 그대로다.
    this.controls.mouseButtons = { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE }
    // 태블릿: 한 손가락 = 평행 이동(마우스 왼쪽 끌기와 같게), 두 손가락 = 확대·축소와 돌리기
    this.controls.touches = { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_ROTATE }
    this.controls.autoRotateSpeed = 0.5
    this.controls.addEventListener('change', () => this.clampTarget(this.controls))
    this.controls.addEventListener('start', () => {
      this.atOverview = false
    })

    this.worstMat = this.lineMat(PALETTE.worstLine, 3.2, 0.95, true, 0.5, 0.32)
    this.highlightMat = this.lineMat(PALETTE.select, 2.6, 0.95)
    this.scene.add(this.worstLine, this.highlightLine)

    // HTML 라벨: 마을 이름(가까이서만), 시간, 마을 명판. 지소 말풍선은 React가 그린다(setAnchors).
    this.villageLabels = sc.villages.map(() => null)
    this.tooltip = this.div('stage-tooltip')
    this.tooltip.style.display = 'none'

    const el = this.renderer.domElement
    el.addEventListener('pointermove', this.onPointerMove)
    el.addEventListener('pointerleave', this.onPointerLeave)
    el.addEventListener('pointerdown', this.onPointerDown)
    el.addEventListener('pointerup', this.onPointerUp)
    el.addEventListener('pointercancel', this.onPointerCancel)
    el.addEventListener('dblclick', this.onDblClick)
    window.addEventListener('keydown', this.onInputKey, true)
    window.addEventListener('pointerdown', this.onInputPointer, true)
    window.addEventListener('keydown', this.onKeyDown)
    window.addEventListener('keyup', this.onKeyUp)
    window.addEventListener('blur', this.onPanReset)
    document.addEventListener('visibilitychange', this.onPanReset)
    this.ro = new ResizeObserver(() => this.resize())
    this.ro.observe(container)
    this.resize()
    this.preset('overview', true)
    this.raf = requestAnimationFrame(this.frame)
    performance.mark('scl-stage-ready')
    // 개발·검사용 성능 창(운영 빌드에는 없다): 드로우 수·삼각형 수·마지막 그리기 시간
    if (import.meta.env.DEV) {
      ;(window as unknown as { __sclStage?: unknown }).__sclStage = {
        info: () => ({
          ...this.renderer.info.render,
          geometries: this.renderer.info.memory.geometries,
          textures: this.renderer.info.memory.textures,
          lastRenderMs: this.lastRenderMs,
          quality: { ...this.quality, pixelRatio: this.renderer.getPixelRatio(), pixelRatios: this.pixelRatios, trees: this.trees.shown(), shadow: this.u.uShadowOn.value === 1, detailedTrees: this.trees.detailed },
        }),
        qualityLog: () => [...this.qualityLog],
        /** 카메라(검사용, 읽기만): 초점·방위각·앙각·거리 */
        camera: () => ({
          target: this.controls.target.toArray().map((v) => Math.round(v * 1000) / 1000),
          azimuth: Math.round(this.controls.getAzimuthalAngle() * 1000) / 1000,
          polar: Math.round(this.controls.getPolarAngle() * 1000) / 1000,
          distance: Math.round(this.persp.position.distanceTo(this.controls.target) * 1000) / 1000,
        }),
        /** 같은 시점 비교 촬영용(개발 서버, 검사에는 쓰지 않는다): 초점·방위·앙각·거리로 카메라를 바로 놓는다 */
        setCamera: (c: { target: [number, number, number]; azimuth: number; polar: number; distance: number }) => {
          const t = new THREE.Vector3(...c.target)
          this.atOverview = false
          this.moveCamera(t, new THREE.Vector3().setFromSpherical(new THREE.Spherical(c.distance, c.polar, c.azimuth)).add(t), true)
        },
        /** S6 겹쳐 보기: 세 칸 기호·청록 강조가 마을 갈래와 맞는지. 갈래별 마을 수와 어긋난 마을 수 */
        overlapCheck: () => {
          const ov = this.view?.overlap
          if (!ov) return null
          const counts = [0, 0, 0, 0]
          let mismatch = 0
          let focused = 0
          for (let i = 0; i < this.model.nV; i++) {
            const c = ov.cat[i]
            counts[c]++
            const isFocus = ov.focus !== null && ov.focus !== undefined && ov.focus === c
            const lit = this.houses.isFocused(i)
            if (lit !== isFocus) mismatch++
            if (lit) focused++
          }
          return { counts, mismatch, marks: this.marks.count(), focus: ov.focus ?? null, focused }
        },
        /** 창 단계 = tierOf(A_i)인지(빛이 다 닿은 뒤에 부른다). 소개 화면이면 모두 중립(창 없음). 단계별 마을 수와 어긋난 마을 수 */
        windowCheck: () => {
          const v = this.view
          if (!v) return null
          const counts = [0, 0, 0]
          let mismatch = 0
          let neutral = 0
          for (let i = 0; i < this.model.nV; i++) {
            const t = this.houses.targetOf(i)
            if (v.mode !== 'normal') {
              if (t === 3) neutral++
              else mismatch++
              continue
            }
            const want = tierOf(v.villageDays[i])
            counts[want]++
            if (t !== want) mismatch++
          }
          return { counts, mismatch, neutral }
        },
        /** n번 그리고 1픽셀을 읽어 GPU가 끝날 때까지 기다린다: 한 장면의 실제 비용(ms) */
        bench: (n = 30) => {
          const gl = this.renderer.getContext()
          const px = new Uint8Array(4)
          this.renderScene()
          gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px)
          const t0 = performance.now()
          for (let k = 0; k < n; k++) {
            this.renderScene()
            gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px)
          }
          return (performance.now() - t0) / n
        },
      }
    }
  }

  private lastRenderMs = 0

  private readonly terrainMat: THREE.MeshBasicMaterial
  private readonly plinthMat: THREE.MeshBasicMaterial
  private readonly topView: (w: number) => string | null

  // --- 공개 API -------------------------------------------------------------------

  update(view: StageView): void {
    const prev = this.view
    this.view = view
    const now = performance.now()
    const reduced = view.reducedMotion
    const intro = view.mode !== 'normal'
    const ov = view.overlap ?? null
    this.clinics.setRise(view.mode === 'intro-villages' || ov ? 0 : 1, now, reduced || !prev)

    // 1) 새 빛의 순서: 그 계획대로 시각을 잡는다.
    const ev = view.event
    const fresh = ev && ev.plan.seq !== this.lastEventSeq
    // 이번 갱신에서 빛 순서대로 점등 시각을 예약한 지소: 아래 2)의 일괄 갱신이 now로 덮어쓰지 않게 건너뛴다
    const scheduled = new Set<number>()
    if (ev && fresh) {
      this.lastEventSeq = ev.plan.seq
      const plan = ev.plan
      if (plan.kind === 'op' && plan.j !== null) {
        this.clinics.setLevel(plan.j, view.alloc[plan.j], ev.t0 + plan.chamberMs)
        scheduled.add(plan.j)
      } else if (plan.kind === 'move' && plan.fromJ !== undefined && plan.fromJ !== null && plan.j !== null) {
        this.clinics.setLevel(plan.fromJ, view.alloc[plan.fromJ], ev.t0)
        this.clinics.setLevel(plan.j, view.alloc[plan.j], ev.t0 + plan.chamberMs)
        scheduled.add(plan.fromJ)
        scheduled.add(plan.j)
      }
      if (!intro) {
        for (const a of plan.arrivals) {
          // 단계가 바뀌는 마을은 빛이 닿을 때까지 테두리 빛(미리보기에서 본 그 마을)이 남는다
          const was = this.houses.targetOf(a.i)
          const next = levelOf(view.villageDays[a.i])
          if (!reduced && was !== 3 && was !== next) this.houses.markUntil(a.i, next > was ? 1 : -1, ev.t0 + a.at)
          this.houses.retime(a.i, next, ev.t0 + a.at)
        }
      }
      if (!reduced && !intro) this.paths.pulse(plan, ev.t0, ev.before, ev.after)
    }
    // 2) 나머지는 바로(미션 전환·결산 등).
    this.data.scenario.facilities.forEach((_, j) => {
      const days = view.mode === 'intro-villages' ? 0 : view.alloc[j]
      if (!prev) this.clinics.setLevelNow(j, days)
      else if (!scheduled.has(j)) this.clinics.setLevel(j, days, now)
      this.clinics.setGhost(j, view.ghostAlloc ? view.ghostAlloc[j] : null)
    })
    for (let i = 0; i < this.model.nV; i++) {
      const level: VillageLevel = intro ? 3 : levelOf(view.villageDays[i])
      if (!prev) this.houses.setNow(i, level)
      else this.houses.setTarget(i, level, now)
    }
    // S6 겹쳐 보기(설계안 6-20·6-25): 창 불빛 = 셋 중 가장 낮은 단계, 갈림 = 세 칸 기호, 판에서 고른 갈래 = 그 마을 집이 청록으로
    const focusSet: number[] = []
    for (let i = 0; i < this.model.nV; i++) {
      const c = ov ? ov.cat[i] : 0
      if (ov && ov.focus !== null && ov.focus !== undefined && ov.focus === c) focusSet.push(i)
      this.marks.set(i, ov && c === 1 ? ov.hits[i] : null)
    }
    this.houses.setFocus(focusSet)
    // 겹쳐 보기: 빛 번짐을 낮춘다(창 불빛 = 닿음은 그대로). 갈래를 고르면 더 낮춰 청록 강조가 드러나게
    const focusOn = !!ov && ov.focus !== null && ov.focus !== undefined
    if (this.houses.setGlowGain(!ov ? 1 : focusOn ? 0.18 : 0.45)) this.dirty = true
    this.houses.setEmphasis(view.emphasis === 'zero' || view.emphasis === 'thick' ? view.emphasis : null)
    this.houses.setHighlight(view.highlightVillages ?? null)
    if (intro || !view.preview) this.houses.setPreviewDual(null, null)
    else if (view.preview.gain || view.preview.loss) this.houses.setPreviewDual(view.preview.gain ?? null, view.preview.loss ?? null)
    else this.houses.setPreview(view.preview.villages ?? null, view.preview.sign ?? 1)
    this.clinics.setSelected(intro ? null : view.selectedFacility)
    this.clinics.setDragState(intro ? null : (view.dragOriginFacility ?? null), intro ? null : (view.dragTargetFacility ?? null))
    // 3) ▲▼ 깃발
    for (let i = 0; i < this.model.nV; i++) {
      if (!view.deltaMode || !view.baseDays || intro) this.flags.set(i, 0, true, now)
      else {
        const size = glyphSize(view.villageDays[i], view.baseDays[i])
        this.flags.set(i, size, view.villageDays[i] > view.baseDays[i], now)
      }
    }
    this.paths.setContext(view.T, view.alloc)
    this.rebuildWorst(view)
    this.rebuildHighlight(view.highlightEmd)
    this.updateEngraved(view)
    this.controls.enabled = !view.dragging
    this.controls.autoRotate = (view.autoRotate || !!view.appreciate) && !reduced
    this.controls.autoRotateSpeed = view.appreciate ? 1.8 : 0.5
    if (view.celebrate !== undefined && view.celebrate !== this.lastCelebrate) {
      if (this.lastCelebrate !== -1 && !reduced) this.celebrateAt = now
      this.lastCelebrate = view.celebrate
    }
    this.renderer.domElement.dataset.mode = view.mode
    if (view.keyPan === false) this.keyPan.clear()
    this.dirty = true
  }

  /** HUD 배치: 가장자리 여백과 섬이 피해야 할 판들. 사용자가 카메라를 움직이지 않았으면 전체 시점을 다시 맞춘다. */
  setLayout(i: Insets, rects: ScreenRect[]): void {
    const key = JSON.stringify([i, rects.map((r) => [Math.round(r.x), Math.round(r.y), Math.round(r.w), Math.round(r.h)])])
    if (key === this.layoutKey) return
    const first = this.layoutKey === ''
    this.layoutKey = key
    this.insets = { ...i }
    this.occluders = rects
    this.resize(true)
    if (!this.atOverview) return
    const moving = this.tween
    this.preset(this.viewMode, first || !this.view || !!this.view.reducedMotion)
    // 막을 옮긴 직후처럼 전체 시점으로 가는 중에 판 크기가 조금씩 바뀌면(조작마다 카드 글이 바뀜) 새로 출발하지 않고 목적지만 고친다.
    // 그러지 않으면 바뀔 때마다 0.6초 이동이 처음부터 다시 시작해 카메라가 몇 초 동안 기어간다
    if (moving && this.tween && this.tween !== moving) this.tween = { ...this.tween, t0: moving.t0, dur: moving.dur, from: moving.from, fromPos: moving.fromPos }
  }

  preset(name: 'overview' | 'north' | 'top', instant = false): void {
    if (name === 'north') {
      const target = this.controls.target.clone()
      const dist = this.persp.position.distanceTo(this.controls.target)
      const el = Math.PI / 2 - this.controls.getPolarAngle()
      this.moveCamera(target, new THREE.Vector3(target.x, target.y + dist * Math.sin(el), target.z + dist * Math.cos(el)), instant || !!this.view?.reducedMotion)
      return
    }
    this.viewMode = name
    const top = name === 'top'
    const target = top ? this.fitTop.target.clone() : this.fitTarget.clone()
    const dist = top ? this.fitTop.dist : this.fitDistance
    const el = top ? EL_TOP : EL_DEFAULT
    const pos = new THREE.Vector3(target.x, target.y + dist * Math.sin(el), target.z + dist * Math.cos(el))
    this.moveCamera(target, pos, instant || !!this.view?.reducedMotion)
    this.atOverview = true
  }

  /** 지금 시점이 위에서 보기인가 */
  get isTop(): boolean {
    return this.viewMode === 'top'
  }

  /** React가 그린 말풍선·표지 층. 자식이 바뀌면 다음 프레임에 자리를 다시 맞춘다. */
  setAnchors(el: HTMLElement | null): void {
    this.anchorObserver?.disconnect()
    this.anchorLayer?.removeEventListener('focusin', this.onAnchorFocus)
    this.anchorLayer?.removeEventListener('focusout', this.onAnchorFocus)
    this.anchorLayer = el
    if (el) {
      this.anchorObserver = new MutationObserver(() => {
        this.dirty = true
      })
      this.anchorObserver.observe(el, { childList: true, subtree: true })
      // HUD 판 뒤에 흐려 둔 말풍선에 포커스가 오고 가면 다음 프레임에 다시 보이거나 숨긴다
      el.addEventListener('focusin', this.onAnchorFocus)
      el.addEventListener('focusout', this.onAnchorFocus)
    }
    this.dirty = true
  }

  private readonly onAnchorFocus = (e: FocusEvent): void => {
    this.dirty = true
    // 키보드로 화면 밖·HUD 뒤에 흐려 둔 말풍선에 왔으면 전체 시점(또는 위에서 보기)으로 돌아가 보이게 한다
    if (e.type !== 'focusin' || !this.keyboardInput || !(e.target instanceof HTMLElement)) return
    const anchor = e.target.closest<HTMLElement>('[data-anchor]')
    if (anchor?.classList.contains('is-occluded') && !this.atOverview) this.preset(this.isTop ? 'top' : 'overview')
  }

  /** 읍·면 초점 이동(설계안 6-2: 읍·면 클릭·더블클릭만 카메라를 움직인다). */
  focusEmd(m: number): void {
    const polys = this.emdPolys[m]
    let minx = Infinity
    let miny = Infinity
    let maxx = -Infinity
    let maxy = -Infinity
    for (const p of polys) for (const [x, y] of p[0]) {
      minx = Math.min(minx, x)
      miny = Math.min(miny, y)
      maxx = Math.max(maxx, x)
      maxy = Math.max(maxy, y)
    }
    const target = new THREE.Vector3((minx + maxx) / 2, 0.2, -(miny + maxy) / 2)
    this.atOverview = false
    const size = Math.max(maxx - minx, maxy - miny)
    const dist = Math.max(this.fitDistance / 6, Math.min(this.fitDistance, (this.fitDistance * size * 1.5) / Math.max(this.extent.w, this.extent.h)))
    const el = Math.PI / 2 - this.controls.getPolarAngle()
    const az = this.controls.getAzimuthalAngle()
    const pos = new THREE.Vector3(target.x + dist * Math.cos(el) * Math.sin(az), target.y + dist * Math.sin(el), target.z + dist * Math.cos(el) * Math.cos(az))
    this.moveCamera(target, pos, !!this.view?.reducedMotion)
  }

  /** 지소 j의 등칸 k(0부터)가 화면 어디에 있나(불씨가 날아갈 자리). 보이지 않으면 null. */
  chamberScreen(j: number, k: number): { x: number; y: number } | null {
    const p = this.clinics.chamberCenter(j, Math.max(0, Math.min(CHAMBERS - 1, k)))
    const s = this.project(p)
    if (!s.ok) return null
    const r = this.renderer.domElement.getBoundingClientRect()
    return { x: r.left + s.x, y: r.top + s.y }
  }

  /** 지소 j 탑 꼭대기의 화면 좌표(드래그 출발점·불씨 궤적용). */
  clinicScreen(j: number): { x: number; y: number } | null {
    const s = this.project(this.clinics.tops[j])
    if (!s.ok) return null
    const r = this.renderer.domElement.getBoundingClientRect()
    return { x: r.left + s.x, y: r.top + s.y }
  }

  /** 화면 좌표(clientX, clientY)에서 가장 가까운 지소(radiusPx 안). 드래그 놓기 판정에 쓴다. */
  clinicAtScreen(clientX: number, clientY: number, radiusPx = 56): number | null {
    const r = this.renderer.domElement.getBoundingClientRect()
    const lx = clientX - r.left
    const ly = clientY - r.top
    let bestJ: number | null = null
    let bestD = radiusPx
    for (let j = 0; j < this.clinics.tops.length; j++) {
      // 탑 중간과 꼭대기(칩 자리) 중 더 가까운 쪽으로 넉넉히 잡는다
      const mid = this.project(this.clinics.chamberCenter(j, 2))
      const top = this.project(this.clinics.tops[j])
      const dMid = mid.ok ? Math.hypot(mid.x - lx, mid.y - ly) : Infinity
      const dTop = top.ok ? Math.hypot(top.x - lx, top.y - 14 - ly) : Infinity
      const d = Math.min(dMid, dTop)
      if (d < bestD) {
        bestD = d
        bestJ = j
      }
    }
    return bestJ
  }

  /** 마을 i의 화면 좌표 */
  villageScreen(i: number): { x: number; y: number } | null {
    const s = this.project(this.villageTops[i])
    if (!s.ok) return null
    const r = this.renderer.domElement.getBoundingClientRect()
    return { x: r.left + s.x, y: r.top + s.y }
  }

  /** 마을 i가 화면 가로 어디쯤인가(−1 왼쪽 … 1 오른쪽): 소리의 좌우 */
  villagePan(i: number): number {
    const s = this.project(this.villageTops[i])
    return Math.max(-1, Math.min(1, (s.x / this.width) * 2 - 1))
  }

  clinicPan(j: number): number {
    const s = this.project(this.clinics.tops[j])
    return Math.max(-1, Math.min(1, (s.x / this.width) * 2 - 1))
  }

  /** S6 작은 지도가 쓰는 위에서 본 땅(같은 해질녘 빛) */
  landImage(width: number): string | null {
    return this.topView(width)
  }

  /** 세계(집 자리) — S6 지도가 같은 집 묶음을 그리게 */
  get worldData(): World {
    return this.world
  }

  dispose(): void {
    this.disposed = true
    cancelAnimationFrame(this.raf)
    this.ro.disconnect()
    const el = this.renderer.domElement
    el.removeEventListener('pointermove', this.onPointerMove)
    el.removeEventListener('pointerleave', this.onPointerLeave)
    el.removeEventListener('pointerdown', this.onPointerDown)
    el.removeEventListener('pointerup', this.onPointerUp)
    el.removeEventListener('pointercancel', this.onPointerCancel)
    el.removeEventListener('dblclick', this.onDblClick)
    window.removeEventListener('keydown', this.onInputKey, true)
    window.removeEventListener('pointerdown', this.onInputPointer, true)
    window.removeEventListener('keydown', this.onKeyDown)
    window.removeEventListener('keyup', this.onKeyUp)
    window.removeEventListener('blur', this.onPanReset)
    document.removeEventListener('visibilitychange', this.onPanReset)
    el.removeEventListener('webglcontextrestored', this.onContextRestored)
    this.controls.dispose()
    this.anchorObserver?.disconnect()
    this.anchorLayer?.removeEventListener('focusin', this.onAnchorFocus)
    this.anchorLayer?.removeEventListener('focusout', this.onAnchorFocus)
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh
      m.geometry?.dispose()
      const mat = m.material as THREE.Material | THREE.Material[] | undefined
      if (Array.isArray(mat)) mat.forEach((x) => x.dispose())
      else mat?.dispose()
    })
    this.renderer.dispose()
    this.renderer.forceContextLoss()
    el.remove()
    this.labels.replaceChildren()
  }

  // --- 구성 -----------------------------------------------------------------------

  private div(cls: string, text = ''): HTMLDivElement {
    const el = document.createElement('div')
    el.className = cls
    el.textContent = text
    this.labels.appendChild(el)
    return el
  }

  private lineMat(color: string, width: number, opacity: number, dashed = false, dashSize = 0.55, gapSize = 0.35): LineMaterial {
    const m = new LineMaterial({ color: new THREE.Color(color).getHex(), linewidth: width, transparent: true, opacity, dashed, dashSize, gapSize, worldUnits: false })
    this.lineMats.push(m)
    return m
  }

  private ringsToLines(polys: PolygonRings[], mat: LineMaterial, lift: number): THREE.Group {
    const g = new THREE.Group()
    for (const p of polys) for (const r of p) {
      const lg = new LineGeometry()
      lg.setPositions(drapePath(this.hm, r, lift, 0.2))
      const line = new Line2(lg, mat)
      line.computeLineDistances()
      line.renderOrder = 6
      g.add(line)
    }
    return g
  }

  private disposeGroup(g: THREE.Group): void {
    g.traverse((o) => (o as THREE.Mesh).geometry?.dispose())
    this.scene.remove(g)
  }

  private rebuildWorst(view: StageView): void {
    const m = view.worstEmd !== null && view.mode === 'normal' ? view.worstEmd : null
    const key = String(m)
    if (key === this.worstKey) return
    this.worstKey = key
    this.disposeGroup(this.worstLine)
    this.worstLine = m === null ? new THREE.Group() : this.ringsToLines(this.emdPolys[m], this.worstMat, 0.05)
    this.scene.add(this.worstLine)
  }

  private rebuildHighlight(m: number | null): void {
    const key = String(m)
    if (key === this.highlightKey) return
    this.highlightKey = key
    this.disposeGroup(this.highlightLine)
    this.highlightLine = m === null ? new THREE.Group() : this.ringsToLines(this.emdPolys[m], this.highlightMat, 0.045)
    this.scene.add(this.highlightLine)
  }

  private updateEngraved(view: StageView): void {
    const sc = this.data.scenario
    sc.emds.forEach((e, m) => {
      const worst = view.mode === 'normal' && view.worstEmd === m
      const sub = view.mode === 'normal' ? (view.emdValues?.[m] ?? '') : ''
      this.engraved.set(m, e.name, sub, worst ? copy.village.worstTag : null)
    })
    this.engraved.set(sc.emds.length, copy.village.cityCore, '', null)
    // 검사용: 새긴 글씨의 내용(화면 읽기용이 아니다)
    this.labels.dataset.emdValues = sc.emds.map((e, m) => `${e.name} ${view.mode === 'normal' ? (view.emdValues?.[m] ?? '') : ''}`.trim()).join(' | ')
  }

  // --- 카메라 ------------------------------------------------------------------------

  private resize(refit = true): void {
    const el = this.renderer.domElement.parentElement
    if (!el) return
    const w = Math.max(1, el.clientWidth)
    const h = Math.max(1, el.clientHeight)
    if (w !== this.width || h !== this.height) refit = true
    this.width = w
    this.height = h
    this.renderer.setSize(this.width, this.height)
    const { left, right, top, bottom } = this.insets
    const aspect = this.width / this.height
    this.persp.aspect = aspect
    const ox = (right - left) / 2
    const oy = (bottom - top) / 2
    this.persp.setViewOffset(this.width, this.height, ox, oy, this.width, this.height)
    this.persp.updateProjectionMatrix()
    if (refit) this.fitCamera()
    this.gu.uPxScale.value = this.height / (2 * Math.tan((this.persp.fov * Math.PI) / 360))
    this.controls.minDistance = this.fitDistance / 6
    // 위에서 보기는 더 멀리서 맞춘다(원근이 줄어 남북이 길게 보인다): 두 시점 중 먼 쪽까지 허용
    this.controls.maxDistance = Math.max(this.fitDistance, this.fitTop.dist) * 1.1
    for (const m of this.lineMats) m.resolution.set(this.width, this.height)
    this.clinics.setResolution(this.width, this.height)
    this.dirty = true
  }

  /**
   * 전체 시점: 섬 윤곽(윗면·받침 바닥)을 실제로 투영해, HUD 가장자리를 뺀 빈 곳에 꼭 들어오는 거리와 초점을 찾는다.
   * 원근 때문에 가까운 쪽이 커 보이는 것까지 맞춘다.
   */
  private fitCamera(): void {
    // 말풍선·표지 머리까지 빈 곳에 들어오게 맞춘다. 그럴 수 없으면(판이 너무 넓을 때) 섬 윤곽만 맞춘다.
    const heads = this.anchorHeads()
    const a = this.fitFor(EL_DEFAULT, heads) ?? this.fitFor(EL_DEFAULT, [])
    if (a) {
      this.fitDistance = a.dist
      this.fitTarget.copy(a.target)
    }
    const b = this.fitFor(EL_TOP, heads) ?? this.fitFor(EL_TOP, [])
    if (b) this.fitTop = b
  }

  /** 세계에 붙은 말풍선·잃은 마을 표지의 자리와 머리 크기(줄기를 들어 올리기 전). 화면 끝이나 HUD 판에 머리가 걸치지 않게 맞출 때 쓴다. */
  private anchorHeads(): { p: THREE.Vector3; hw: number; h: number }[] {
    const out: { p: THREE.Vector3; hw: number; h: number }[] = []
    if (!this.anchorLayer) return out
    for (const el of this.anchorLayer.querySelectorAll<HTMLElement>('[data-anchor]')) {
      const [kind, raw] = (el.dataset.anchor ?? '').split(':')
      const idx = Number(raw)
      const p = kind === 'j' ? this.clinics.tops[idx] : kind === 'v' ? this.villageTops[idx] : null
      const body = el.querySelector<HTMLElement>('.mk-head, .chip-head, .vpin > span')
      if (!p || !body || body.offsetWidth === 0) continue
      // 머리 아래 꼬리·받침 자리(updateLabels의 h0 + 10과 같다)
      out.push({ p, hw: body.offsetWidth / 2, h: body.offsetHeight + 10 })
    }
    return out
  }

  private fitFor(elev: number, heads: { p: THREE.Vector3; hw: number; h: number }[]): { dist: number; target: THREE.Vector3 } | null {
    const { left, right, top, bottom } = this.insets
    const m = 12
    const x0 = left + m
    const x1 = this.width - right - m
    const y0 = top + m
    const y1 = this.height - bottom - m
    if (x1 - x0 < 100 || y1 - y0 < 100) return null
    const cam = this.persp.clone()
    cam.setViewOffset(this.width, this.height, (right - left) / 2, (bottom - top) / 2, this.width, this.height)
    cam.updateProjectionMatrix()
    const v = new THREE.Vector3()
    const n = this.fitPts.length
    const sx = new Float32Array(n)
    const sy = new Float32Array(n)
    const rects = this.occluders
      .map((r) => ({ x0: r.x - 6, y0: r.y - 6, x1: r.x + r.w + 6, y1: r.y + r.h + 6 }))
      .filter((r) => r.x1 > x0 && r.x0 < x1 && r.y1 > y0 && r.y0 < y1)
    const project = (target: THREE.Vector3, dist: number) => {
      cam.position.set(target.x, target.y + dist * Math.sin(elev), target.z + dist * Math.cos(elev))
      cam.lookAt(target)
      cam.updateMatrixWorld()
      for (let k = 0; k < n; k++) {
        v.copy(this.fitPts[k]).project(cam)
        sx[k] = (v.x * 0.5 + 0.5) * this.width
        sy[k] = (-v.y * 0.5 + 0.5) * this.height
      }
    }
    // 윗면 윤곽(짝수 번째 점)을 화면 다각형으로 보고 HUD 판과 겹치는지 본다.
    const inside = (px: number, py: number) => {
      let c = false
      for (let a = 0, b = n - 2; a < n; b = a, a += 2) {
        const ya = sy[a]
        const yb = sy[b]
        if (ya > py !== yb > py && px < ((sx[b] - sx[a]) * (py - ya)) / (yb - ya) + sx[a]) c = !c
      }
      return c
    }
    const fits = (target: THREE.Vector3, dist: number) => {
      project(target, dist)
      for (let k = 0; k < n; k++) if (sx[k] < x0 || sx[k] > x1 || sy[k] < y0 || sy[k] > y1) return false
      for (const a of heads) {
        v.copy(a.p).project(cam)
        const ax = (v.x * 0.5 + 0.5) * this.width
        const ay = (-v.y * 0.5 + 0.5) * this.height
        const hx0 = ax - a.hw
        const hx1 = ax + a.hw
        const hy0 = ay - a.h
        if (hx0 < x0 || hx1 > x1 || hy0 < y0 || ay > y1) return false
        for (const r of rects) if (hx0 < r.x1 && hx1 > r.x0 && hy0 < r.y1 && ay > r.y0) return false
      }
      for (const r of rects) {
        for (let k = 0; k < n; k += 2) if (sx[k] > r.x0 && sx[k] < r.x1 && sy[k] > r.y0 && sy[k] < r.y1) return false
        for (const [px, py] of [
          [r.x0, r.y0],
          [r.x1, r.y0],
          [r.x0, r.y1],
          [r.x1, r.y1],
          [(r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2],
        ])
          if (inside(px, py)) return false
      }
      return true
    }
    let best = { dist: Infinity, target: this.center.clone() }
    const ew = this.extent.w
    const eh = this.extent.h
    for (const fx of [0, -0.07, 0.07, -0.14, 0.14, -0.21, 0.21]) {
      for (const fz of [0, -0.07, 0.07, -0.13, 0.13]) {
        const target = new THREE.Vector3(this.center.x + fx * ew, this.center.y, this.center.z + fz * eh)
        let lo = 8
        let hi = 900
        if (!fits(target, hi)) continue
        for (let k = 0; k < 24; k++) {
          const mid = (lo + hi) / 2
          if (fits(target, mid)) hi = mid
          else lo = mid
        }
        if (hi < best.dist - 0.01) best = { dist: hi, target }
      }
    }
    if (!Number.isFinite(best.dist)) return null
    return best
  }

  private clampTarget(c: OrbitControls): void {
    const t = c.target
    const hx = this.extent.w / 2 + 2
    const hz = this.extent.h / 2 + 2
    const cx = Math.min(Math.max(t.x, this.center.x - hx), this.center.x + hx)
    const cz = Math.min(Math.max(t.z, this.center.z - hz), this.center.z + hz)
    if (cx !== t.x || cz !== t.z) {
      const d = new THREE.Vector3(cx - t.x, 0, cz - t.z)
      t.add(d)
      c.object.position.add(d)
    }
    t.y = this.center.y
    this.dirty = true
  }

  private moveCamera(target: THREE.Vector3, pos: THREE.Vector3, instant: boolean): void {
    if (instant) {
      this.controls.target.copy(target)
      this.persp.position.copy(pos)
      this.controls.update()
      this.tween = null
      this.dirty = true
      return
    }
    this.tween = { t0: performance.now(), dur: 600, from: this.controls.target.clone(), to: target, fromPos: this.persp.position.clone(), toPos: pos }
  }

  /**
   * 한 프레임 그리기. 해 그림자가 켜져 있으면(적응 화질 0단계) 카메라가 보는 땅에 맞춰 그림자 지도를 먼저 준비한다:
   * 카메라가 움직였거나 집·지소·나무가 바뀐 때만 다시 그린다(설계안 6-25).
   */
  private renderScene(): void {
    const on = qualityLadder(this.quality.level, this.pixelRatios.length).shadow
    this.u.uShadowOn.value = on ? 1 : 0
    if (on) {
      if (!this.sunShadow) {
        this.sunShadow = new SunShadow(SHADOW_SIZE, this.u, { cx: this.center.x, cz: this.center.z, hw: this.extent.w / 2 + 2, hd: this.extent.h / 2 + 2 })
        for (const g of [this.houses.group, this.trees.group, this.clinics.group]) markCasters(g)
      }
      this.persp.updateMatrixWorld()
      if (this.castersDirty) this.sunShadow.dirty = true
      this.castersDirty = false
      this.sunShadow.update(this.renderer, this.scene, this.persp)
    }
    this.renderer.render(this.scene, this.camera)
  }

  /** 전체 시점 대비 확대 배율(1 = 전체) */
  private zoom(): number {
    return (this.viewMode === 'top' ? this.fitTop.dist : this.fitDistance) / Math.max(1e-3, this.persp.position.distanceTo(this.controls.target))
  }

  // --- 입력 ------------------------------------------------------------------------

  private readonly onPointerMove = (e: PointerEvent): void => {
    // 터치에는 가리키기(hover)가 없다: 손가락 아래 픽·툴팁을 띄우지 않아 마을 점검 카드와 겹치지 않게 한다
    if (e.pointerType === 'touch') {
      if (this.pointer) {
        this.pointer = null
        this.pointerMoved = true
      }
      return
    }
    const r = this.renderer.domElement.getBoundingClientRect()
    this.pointer = { x: e.clientX - r.left, y: e.clientY - r.top }
    this.pointerMoved = true
  }

  private readonly onPointerLeave = (): void => {
    this.pointer = null
    this.pointerMoved = true
  }

  private readonly onPointerDown = (e: PointerEvent): void => {
    this.activePointers.add(e.pointerId)
    // 두 손가락 이상이 함께 닿은 제스처(확대·돌리기)는 끝날 때까지 탭으로 보지 않는다
    if (this.activePointers.size > 1) this.gestureSuppressed = true
    this.downAt = this.gestureSuppressed ? null : { x: e.clientX, y: e.clientY }
  }

  private readonly onPointerCancel = (e: PointerEvent): void => {
    this.activePointers.delete(e.pointerId)
    this.downAt = null
    this.gestureSuppressed = this.activePointers.size > 0
  }

  private readonly onPointerUp = (e: PointerEvent): void => {
    this.activePointers.delete(e.pointerId)
    const suppressed = this.gestureSuppressed
    if (this.activePointers.size === 0) this.gestureSuppressed = false
    if (suppressed || !this.downAt) {
      this.downAt = null
      return
    }
    const moved = Math.hypot(e.clientX - this.downAt.x, e.clientY - this.downAt.y)
    this.downAt = null
    if (moved > 5 || e.button !== 0) return
    const r = this.renderer.domElement.getBoundingClientRect()
    this.cb.onClick(this.pick(e.clientX - r.left, e.clientY - r.top))
  }

  private readonly onInputKey = (): void => {
    if (this.keyboardInput) return
    this.keyboardInput = true
    this.dirty = true
  }

  private readonly onInputPointer = (): void => {
    if (!this.keyboardInput) return
    this.keyboardInput = false
    this.dirty = true
  }

  /** el 안의 요소가 키보드로 받은 포커스를 갖고 있나 */
  private keyFocused(el: HTMLElement): boolean {
    const a = document.activeElement
    return this.keyboardInput && !!a && el.contains(a)
  }

  // W A S D(설계안 6-21): 말풍선·탭·단추의 키 처리(React)가 먼저 돈다. 그쪽이 쓴 키(defaultPrevented)와 입력창은 건드리지 않는다.
  private readonly onKeyDown = (e: KeyboardEvent): void => {
    if (e.defaultPrevented || this.view?.keyPan === false) return
    const code = panKeyOf(e)
    if (!code) return
    e.preventDefault()
    if (this.keyPan.press(code)) {
      // 손으로 움직인 카메라: 배치가 바뀌어도 전체 시점으로 돌아가지 않고(6-2), 진행 중인 초점 이동은 여기서 멈춘다
      this.atOverview = false
      this.tween = null
    }
  }

  private readonly onKeyUp = (e: KeyboardEvent): void => {
    this.keyPan.release(e.code)
  }

  private readonly onPanReset = (): void => {
    this.keyPan.clear()
  }

  /** 누르고 있는 키만큼 초점과 카메라를 땅을 따라 함께 옮긴다(방위·앙각·거리는 그대로). 움직였으면 true */
  private stepKeyPan(dt: number, reduced: boolean): boolean {
    if (!this.keyPan.active) return false
    const [vx, vy] = this.keyPan.step(dt, reduced)
    if (vx === 0 && vy === 0) return false
    // 화면 오른쪽·위를 땅에 눕힌 방향: 비스듬히 볼 때 화면 위 = 화면 안쪽, 위에서 볼 때도 화면 위 그대로
    const q = this.persp.quaternion
    this.panRight.set(1, 0, 0).applyQuaternion(q).setY(0).normalize()
    this.panUp.set(0, 1, 0).applyQuaternion(q).setY(0).normalize()
    const dist = this.persp.position.distanceTo(this.controls.target)
    const s = PAN_SPEED * dist * dt
    this.panStep.copy(this.panRight).multiplyScalar(vx * s).addScaledVector(this.panUp, vy * s)
    this.controls.target.add(this.panStep)
    this.persp.position.add(this.panStep)
    this.clampTarget(this.controls)
    // 땅이 포인터 밑으로 지나간다: 마우스로 끌 때처럼 가리킴(말풍선 미리보기·커서)을 다시 고른다
    if (this.pointer) this.pointerMoved = true
    return true
  }

  private readonly onContextRestored = (): void => {
    this.dirty = true
  }

  private readonly onDblClick = (e: MouseEvent): void => {
    const r = this.renderer.domElement.getBoundingClientRect()
    this.cb.onDoubleClick(this.pick(e.clientX - r.left, e.clientY - r.top))
  }

  /** 광선과 지형의 첫 만남(높이 격자를 따라 걷는다: 12만 삼각형 광선 검사보다 싸다) */
  private rayGround(ray: THREE.Ray): THREE.Vector3 | null {
    const o = ray.origin
    const d = ray.direction
    if (d.y >= 0) return null
    // 받침 윗면 위(0 ~ 1.6 km)만 걷는다.
    const tTop = (1.7 - o.y) / d.y
    const tBot = (BASE_Y - o.y) / d.y
    const t0 = Math.max(0, tTop)
    const t1 = tBot
    const steps = 220
    const dt = (t1 - t0) / steps
    let prevAbove = true
    for (let s = 0; s <= steps; s++) {
      const t = t0 + dt * s
      const x = o.x + d.x * t
      const y = o.y + d.y * t
      const z = o.z + d.z * t
      const ground = this.hm.sample(x, -z)
      const above = y > ground
      if (!above && prevAbove && s > 0) {
        let a = t - dt
        let b = t
        for (let k = 0; k < 10; k++) {
          const mid = (a + b) / 2
          const my = o.y + d.y * mid
          if (my > this.hm.sample(o.x + d.x * mid, -(o.z + d.z * mid))) a = mid
          else b = mid
        }
        return new THREE.Vector3(o.x + d.x * b, o.y + d.y * b, o.z + d.z * b)
      }
      prevAbove = above
    }
    return null
  }

  private pick(x: number, y: number): Pick {
    const ndc = new THREE.Vector2((x / this.width) * 2 - 1, -(y / this.height) * 2 + 1)
    this.raycaster.setFromCamera(ndc, this.camera)
    const v = this.view
    const objs: THREE.Object3D[] = []
    if (v?.mode !== 'intro-villages') objs.push(...this.clinics.hits)
    objs.push(this.houses.hit)
    const hits = this.raycaster.intersectObjects(objs, false)
    if (hits.length > 0) {
      const facility = hits.find((h) => h.object.userData.kind === 'facility')
      if (facility) return { kind: 'facility', index: facility.object.userData.index as number }
      const h = hits[0]
      if (h.instanceId !== undefined) return { kind: 'village', index: this.houses.villageOf(h.instanceId) }
    }
    const g = this.rayGround(this.raycaster.ray)
    if (g) {
      const px = g.x
      const py = -g.z
      for (let m = 0; m < this.emdPolys.length; m++) if (pointInPolygons(px, py, this.emdPolys[m])) return { kind: 'emd', index: m }
    }
    return null
  }

  // --- 프레임 ------------------------------------------------------------------------

  private focusFacility(): number | null {
    const v = this.view
    if (!v || v.mode === 'intro-villages') return null
    if (this.stageHover?.kind === 'facility') return this.stageHover.index
    return v.hoverFacility ?? v.selectedFacility
  }

  private readonly frame = (now: number): void => {
    if (this.disposed) return
    this.raf = requestAnimationFrame(this.frame)
    const dt = Math.min(0.1, (now - this.lastFrame) / 1000)
    this.lastFrame = now
    const view = this.view
    const reduced = !!view?.reducedMotion
    let animating = false

    let camMoving = !!this.tween
    if (this.tween) {
      const k = Math.min(1, (now - this.tween.t0) / this.tween.dur)
      const e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2
      this.controls.target.lerpVectors(this.tween.from, this.tween.to, e)
      this.persp.position.lerpVectors(this.tween.fromPos, this.tween.toPos, e)
      if (k >= 1) this.tween = null
      animating = true
    }
    if (this.stepKeyPan(dt, reduced)) camMoving = true
    if (this.controls.update(dt)) camMoving = true
    if (camMoving) animating = true
    // 카메라가 멈춘 순간 한 번: 떠 있는 소식이 말풍선을 덮지 않는지 다시 잰다(Toasts). 움직이는 동안은 재지 않는다
    if (this.camMoving && !camMoving) window.dispatchEvent(new Event(CAMERA_SETTLED))
    this.camMoving = camMoving

    if (this.pointerMoved) {
      this.pointerMoved = false
      const p = this.pointer ? this.pick(this.pointer.x, this.pointer.y) : null
      if (JSON.stringify(p) !== JSON.stringify(this.stageHover)) {
        this.stageHover = p
        this.renderer.domElement.style.cursor = p && p.kind !== 'emd' ? 'pointer' : 'grab'
        this.cb.onHover(p)
        this.dirty = true
      }
    }

    if (view) {
      const hv = this.stageHover?.kind === 'village' && view.mode === 'normal' ? this.stageHover.index : null
      const inspectedVillage = hv ?? (view.mode === 'normal' ? (view.selectedVillage ?? null) : null)
      this.houses.setHover(inspectedVillage)
      const dragOrig = view.dragOriginFacility ?? null
      const dragTarg = view.dragTargetFacility ?? null
      const fj = inspectedVillage === null ? this.focusFacility() : null
      // 겹쳐 보기에서는 길의 빛을 세우지 않는다(어느 배분의 운영 지소인지 하나로 정할 수 없다). 명판이 세 배분의 값을 말한다
      const lightOk = view.mode === 'normal' && !view.overlap
      this.paths.setFocus(lightOk ? fj : null)
      this.paths.setDragFocus(lightOk ? dragOrig : null, lightOk ? dragTarg : null)
      this.clinics.setHover(fj)
      if (inspectedVillage !== null && lightOk) {
        const reach = facilitiesReaching(this.model, inspectedVillage, view.T)
        let excess: { j: number; minutes: number } | null = null
        if (reach.length === 0) {
          const near = nearestFacility(this.model, inspectedVillage)
          if (near.tenths <= 200) excess = { j: near.j, minutes: near.tenths / 10 }
        }
        this.paths.setVillage(
          inspectedVillage,
          reach.filter((r) => view.alloc[r.j] > 0).map((r) => r.j),
          reach.filter((r) => view.alloc[r.j] <= 0).map((r) => r.j),
          now,
          excess,
        )
      } else this.paths.setVillage(null, [], [], now, null)
      this.updateTimeLabels(view, inspectedVillage, fj)
    }

    if (this.houses.update(now, reduced)) {
      animating = true
      this.castersDirty = true
    }
    if (this.clinics.update(now, reduced)) {
      animating = true
      this.castersDirty = true
    }
    if (this.paths.update(now, reduced, dt)) animating = true
    if (this.flags.update(now, reduced)) animating = true
    if (this.marks.flush()) this.dirty = true

    // 가장 불리한 읍·면 강조(6개 지표의 그 타일을 가리킬 때)
    if (view?.emphasis === 'worst' && !reduced) {
      this.worstMat.linewidth = 3.2 + 1.8 * (0.5 + 0.5 * Math.sin(now / 160))
      animating = true
    } else if (view?.emphasis === 'worst') {
      // 움직임 줄이기: 맥동 없이 굵은 선으로 고정
      if (this.worstMat.linewidth !== 5) {
        this.worstMat.linewidth = 5
        this.dirty = true
      }
    } else if (this.worstMat.linewidth !== 3.2) {
      this.worstMat.linewidth = 3.2
      this.dirty = true
    }

    // 장면 빛: 결산은 조금 밝게, 목표 달성 순간은 0.6초 따뜻하게
    const ck = (now - this.celebrateAt) / CELEBRATE_MS
    const warm = ck >= 0 && ck <= 1 ? Math.sin(Math.PI * ck) : 0
    if (warm > 0) animating = true
    const ex = view?.report ? 1.08 : 1
    const ev = this.u.uExposure.value
    const er = ex * (1 + 0.1 * warm)
    const eg = ex * (1 + 0.04 * warm)
    const eb = ex * (1 - 0.05 * warm)
    if (ev.r !== er || ev.g !== eg || ev.b !== eb) {
      ev.setRGB(er, eg, eb)
      this.terrainMat.color.setRGB(er, eg, eb)
      this.plinthMat.color.setRGB(er, eg, eb)
      this.dirty = true
    }

    this.gu.uOrthoPx.value = 0
    // 안개: 카메라 거리에 맞춘 옅은 대기(먼 쪽 섬의 깊이감). 정보는 가리지 않는 수준.
    const dist = this.persp.position.distanceTo(this.controls.target)
    const fog = this.scene.fog as THREE.Fog
    const near = dist * 0.92
    const far = dist * 2.4
    if (fog.near !== near || fog.far !== far) {
      fog.near = near
      fog.far = far
      this.u.uFogNear.value = near
      this.u.uFogFar.value = far
    }
    if (view) {
      const az = this.controls.getAzimuthalAngle()
      const flip = Math.abs(az) > (100 * Math.PI) / 180
      this.engraved.setView(
        this.zoom(),
        (k) => k === view.worstEmd || k === view.highlightEmd || (this.stageHover?.kind === 'emd' && this.stageHover.index === k),
        !!view.emdValues,
        flip,
      )
    }

    if (!animating && !this.dirty) {
      if (!this.probing && probeDue(this.quality, this.probe, now)) this.probing = true
      if (!this.probing) {
        this.renderedLast = false
        return
      }
    }
    this.adaptQuality(dt, now)
    this.dirty = false
    const r0 = performance.now()
    this.renderScene()
    this.updateLabels()
    this.lastRenderMs = performance.now() - r0
  }

  /**
   * 적응 화질(설계안 6-12 5항·6-18·6-23: 기준 기기는 최고 단계 유지, 저사양 기기는 프레임에 맞춰 내려간다): 이어서 그린 프레임이 느리면 픽셀 비율을 한 칸 낮추고, 가장 낮은 칸에서도
   * 느리면 나무를 절반으로 줄인다. 일시적 멈춤으로 내려갔으면 넉넉한 프레임이 이어질 때 한 칸씩 되돌린다(판단 규칙은 quality.ts).
   * 해 그림자 → 단순한 나무 → 픽셀 비율 → 나무 절반 순서다. 데이터 표현(집·창·빛 번짐·길의 빛·진료등)은 줄이지 않는다. 캔버스의 data-quality에 지금 단계를 남긴다(성능 점검이 읽는다).
   */
  private adaptQuality(dt: number, now: number): void {
    if (this.renderedLast) this.frameGaps.push(dt * 1000)
    this.renderedLast = true
    const med = windowMedian(this.frameGaps)
    if (med === null) return
    const frames = this.frameGaps.length
    this.frameGaps.length = 0
    const next = nextQuality(this.quality, med, now, lowestQualityLevel(this.pixelRatios.length))
    if (import.meta.env.DEV) {
      this.qualityLog.push({ t: Math.round(now), med: Math.round(med * 10) / 10, frames, level: next.level, probe: this.probing })
      if (this.qualityLog.length > 400) this.qualityLog.shift()
    }
    if (this.probing) {
      this.probing = false
      this.probe = afterProbe(this.probe, next.level < this.quality.level, now)
    }
    if (next === this.quality) return
    this.quality = next
    // 적응 화질 단계(설계안 6-18·6-25): 해 그림자 → 단순한 나무 → 픽셀 비율 → 나무 절반. 데이터 표현은 그대로다
    const lad = qualityLadder(next.level, this.pixelRatios.length)
    this.trees.setDetail(lad.detailedTrees)
    this.trees.thin(lad.halfTrees ? 0.5 : 1)
    this.castersDirty = true
    const pr = this.pixelRatios[lad.pixelRatioIndex]
    if (this.renderer.getPixelRatio() !== pr) {
      this.renderer.setPixelRatio(pr)
      this.resize(false)
    }
    this.renderer.domElement.dataset.quality = String(next.level)
    this.dirty = true
  }

  private project(p: THREE.Vector3): { x: number; y: number; ok: boolean } {
    const v = p.clone().project(this.camera)
    const x = (v.x * 0.5 + 0.5) * this.width
    const y = (-v.y * 0.5 + 0.5) * this.height
    return { x, y, ok: v.z < 1 && v.z > -1 && x > -40 && x < this.width + 40 && y > -40 && y < this.height + 40 }
  }

  private measure(el: HTMLElement): [number, number] {
    const key = `${el.className}|${el.textContent ?? ''}`
    if (el.dataset.mk !== key) {
      el.dataset.mk = key
      el.dataset.mw = String(el.offsetWidth)
      el.dataset.mh = String(el.offsetHeight)
    }
    return [Number(el.dataset.mw), Number(el.dataset.mh)]
  }

  /** 결과 판을 HUD 판·화면 끝과 겹치지 않는 가장 가까운 가로 자리로 옮긴다(--pop-dx). 줄기가 판 안에 남는 만큼만 옮긴다. */
  private placePop(pop: HTMLElement, c: DOMRect, hud: Rect[]): void {
    const r = pop.getBoundingClientRect()
    const cur = Number(pop.dataset.dx ?? 0)
    const base = { x: r.left - c.left - cur, y: r.top - c.top, w: r.width, h: r.height }
    const gap = 4
    const free = (dx: number) => {
      const at = { ...base, x: base.x + dx }
      return at.x >= gap && at.y >= 0 && at.x + at.w <= this.width - gap && !hud.some((h) => overlaps(h, at))
    }
    const cands = [0, gap - base.x, this.width - gap - (base.x + base.w)]
    for (const h of hud) cands.push(h.x + h.w + gap - base.x, h.x - gap - (base.x + base.w))
    const max = base.w / 2 - 12
    const dx = cands
      .filter((d) => Math.abs(d) <= max)
      .sort((a, b) => Math.abs(a) - Math.abs(b))
      .find(free)
    const next = dx ?? 0
    if (next !== cur) {
      pop.dataset.dx = String(next)
      pop.style.setProperty('--pop-dx', `${next.toFixed(1)}px`)
    }
    pop.style.visibility = dx === undefined ? 'hidden' : ''
  }

  private updateTimeLabels(view: StageView, hv: number | null, fj: number | null): void {
    const key = `${hv}|${fj}|${view.T}|${view.mode}`
    if (key === this.timeKey) return
    this.timeKey = key
    for (const t of this.timeLabels) t.el.remove()
    this.timeLabels = []
    if (view.mode !== 'normal') return
    const sc = this.data.scenario
    if (hv !== null) {
      const reach = facilitiesReaching(this.model, hv, view.T)
      if (reach.length > 0) {
        for (const { j, tenths } of reach) {
          const el = this.div('stage-label time-label', `${sc.facilities[j].short} · ${roadMinutes(tenths)}`)
          this.timeLabels.push({ el, pos: this.clinics.feet[j].clone().add(new THREE.Vector3(0, -0.05, 0.45)) })
        }
      } else {
        const near = nearestFacility(this.model, hv)
        const over = dec((near.tenths - view.T * 10) / 10, 1)
        const el = this.div('stage-label time-label is-excess', `${sc.facilities[near.j].short} · ${minUnit(dec(near.tenths / 10, 1))} (+${minUnit(over)})`)
        this.timeLabels.push({ el, pos: this.clinics.feet[near.j].clone().add(new THREE.Vector3(0, -0.05, 0.45)) })
      }
      return
    }
    if (fj === null) return
    const targets = villagesReachedBy(this.model, fj, view.T)
    const far = [...targets].sort((a, b) => this.model.tenths[b * this.model.nF + fj] - this.model.tenths[a * this.model.nF + fj]).slice(0, 3)
    for (const i of far) {
      const el = this.div('stage-label time-label', `${sc.villages[i].name} · ${roadMinutes(this.model.tenths[i * this.model.nF + fj])}`)
      this.timeLabels.push({ el, pos: this.villageTops[i].clone().add(new THREE.Vector3(0, 0.12, 0)) })
    }
  }

  /**
   * 라벨 배치. 우선순위(지소 명판 > 시간 > 마을 이름)대로 놓고, 겹치는 낮은 순위 라벨은 그 프레임에 숨긴다.
   * 가까이 갈수록 이름이 생긴다: 마을 이름은 확대 2.2배부터, 명판의 `주 n일`은 가리키거나 확대했을 때.
   */
  private updateLabels(): void {
    const v = this.view
    if (!v) return
    const sc = this.data.scenario

    const zoom = this.zoom()
    // HUD 판(data-occlude)은 배경 없이 씬 위에 쓰는 글이다. 세계 라벨이 그 위에 그려지면 글자를 가리므로, 판 자리는 처음부터 차지된 자리로 본다.
    const c = this.renderer.domElement.getBoundingClientRect()
    const hud: Rect[] = this.occluders.map((r) => ({ x: r.x - c.left, y: r.y - c.top, w: r.w, h: r.h }))
    const placed: Rect[] = [...hud]
    const claim = (el: HTMLElement, p: THREE.Vector3, anchor: 'bottom' | 'center', visible: boolean, cull: boolean): boolean => {
      const s = this.project(p)
      if (!visible || !s.ok) {
        el.style.visibility = 'hidden'
        return false
      }
      const [w, h] = this.measure(el)
      const rect = { x: s.x - w / 2, y: anchor === 'bottom' ? s.y - h : s.y - h / 2, w, h }
      const outside = rect.x < 0 || rect.y < 0 || rect.x + rect.w > this.width || rect.y + rect.h > this.height
      if (outside || (cull && placed.some((r) => overlaps(r, rect)))) {
        el.style.visibility = 'hidden'
        return false
      }
      placed.push(rect)
      el.style.visibility = 'visible'
      el.style.transform = `translate(${s.x.toFixed(1)}px, ${s.y.toFixed(1)}px)`
      return true
    }
    // React가 그린 말풍선·표지: 세계 자리에 붙인다(겹침 판정의 맨 앞 순위).
    // 앞(화면 아래)에 있는 것부터 놓고, 겹치는 뒤쪽 말풍선은 줄기를 늘려 위로 든다(--lift). 들어 올린 높이는 부드럽게 옮긴다.
    // 전체 시점을 벗어나(읍·면 초점·확대·끌기) 머리가 화면 끝에 걸리거나 HUD 판 뒤로 들어간 것은 흐려 숨긴다(is-occluded).
    // 전체 시점에서는 숨기지 않는다: 시점 맞춤이 머리까지 HUD를 피해 놓고, 그럴 수 없는 화면에서도 주 조작인 말풍선이 사라지지 않게.
    // 키보드로는 그대로 갈 수 있고(Tab 순서 유지), 포커스가 있는 말풍선은 숨기지 않는다.
    if (this.anchorLayer) {
      const items: { el: HTMLElement; x: number; y: number }[] = []
      for (const el of this.anchorLayer.querySelectorAll<HTMLElement>('[data-anchor]')) {
        const [kind, raw] = (el.dataset.anchor ?? '').split(':')
        const idx = Number(raw)
        const p = kind === 'j' ? this.clinics.tops[idx] : kind === 'v' ? this.villageTops[idx] : null
        if (!p) continue
        const s = this.project(p)
        if (!s.ok) {
          // 화면 밖: 숨긴다. 단 포커스가 있는 말풍선(키보드로 고른 채 W A S D·끌기로 지도를 옮김)은 visibility를 끄면
          // 포커스가 몸으로 빠지므로, 흐리기만 해서(is-occluded, 층은 overflow: hidden) 포커스와 + − ↑ ↓ 조작을 지킨다
          // 키보드로 고르는 조작(v2 지소 칩, tabindex=0)도 숨기지 않고 흐리기만 한다: visibility를 끄면 Tab·↑↓·포커스로 닿지 못해
          // 화면 밖 지소를 키보드로 조절할 수 없다. 그 칩에 키보드 포커스가 오면 onAnchorFocus가 전체 시점으로 돌린다
          if (el.contains(document.activeElement) || el.querySelector('[tabindex="0"]')) {
            el.style.visibility = ''
            el.classList.add('is-occluded')
            if (Number.isFinite(s.x) && Number.isFinite(s.y)) {
              const x = Math.min(this.width, Math.max(0, s.x))
              const y = Math.min(this.height, Math.max(0, s.y))
              el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`
            }
          } else {
            el.style.visibility = 'hidden'
            el.classList.remove('is-occluded')
          }
          continue
        }
        el.style.visibility = ''
        el.style.transform = `translate(${s.x.toFixed(1)}px, ${s.y.toFixed(1)}px)`
        items.push({ el, x: s.x, y: s.y })
      }
      items.sort((a, b) => b.y - a.y)
      const bodies: Rect[] = []
      for (const it of items) {
        const body = it.el.querySelector<HTMLElement>('.mk-head, .chip-head, .vpin > span')
        if (!body) continue
        const [w, h0] = this.measure(body)
        const h = h0 + 10
        let lift = 0
        let rect = { x: it.x - w / 2, y: it.y - h, w, h }
        for (let k = 0; k < 10; k++) {
          const hit = bodies.find((r) => overlaps(r, rect))
          if (!hit) break
          lift += rect.y + rect.h - hit.y + 2
          rect = { ...rect, y: it.y - h - lift }
          if (lift > 110) break
        }
        const outside = rect.x < 0 || rect.y < 0 || rect.x + rect.w > this.width || rect.y + rect.h > this.height
        // 키보드로 받은 포커스가 있는 말풍선만 숨기지 않는다. 마우스로 누른 말풍선도 포커스는 남지만, 그것까지 남기면
        // 가까이 보기에서 HUD 판 위에 그대로 그려진다(WORKLOG 「마우스로 누른 말풍선」)
        const occluded = !this.atOverview && (outside || hud.some((r) => overlaps(r, rect))) && !this.keyFocused(it.el)
        it.el.classList.toggle('is-occluded', occluded)
        if (occluded) continue
        const prev = Number(it.el.dataset.lift ?? 0)
        const next = Math.abs(lift - prev) < 0.5 || this.view?.reducedMotion ? lift : prev + (lift - prev) * 0.35
        if (next !== lift) this.dirty = true
        if (Math.abs(next - prev) > 0.01) {
          it.el.dataset.lift = String(next)
          it.el.style.setProperty('--lift', `${next.toFixed(1)}px`)
        }
        bodies.push(rect)
        placed.push(rect)
        // 결과 판(말풍선 위)이 HUD 판·화면 끝에 걸리면 옆으로 비켜 놓는다(줄기는 말풍선을 가리킨 채). 비킬 자리가 없으면 그 프레임에 숨긴다.
        for (const pop of it.el.querySelectorAll<HTMLElement>('.marker-pop')) this.placePop(pop, c, hud)
        // 미리보기 숫자·떠오르는 숫자 자리도 라벨이 피한다
        for (const extra of it.el.querySelectorAll<HTMLElement>('.mk-preview, .marker-pop')) {
          if (extra.style.visibility === 'hidden') continue
          const r = extra.getBoundingClientRect()
          placed.push({ x: r.left - c.left, y: r.top - c.top, w: r.width, h: r.height })
        }
      }
    }
    for (const t of this.timeLabels) claim(t.el, t.pos, 'center', true, true)
    // 마을 이름: 가까이서만, 인구 큰 마을부터
    const showNames = zoom >= 2.2 && v.mode !== 'intro-villages'
    const order = sc.villages.map((_, i) => i).sort((a, b) => sc.villages[b].pop - sc.villages[a].pop)
    for (const i of order) {
      let el = this.villageLabels[i]
      if (!showNames) {
        if (el) el.style.visibility = 'hidden'
        continue
      }
      if (!el) {
        el = this.div('stage-label village-label', sc.villages[i].name)
        this.villageLabels[i] = el
      }
      const unlit = v.mode === 'normal' && tierOf(v.villageDays[i]) === 0
      el.classList.toggle('is-unlit', unlit)
      claim(el, this.villageTops[i].clone().add(new THREE.Vector3(0, 0.06, 0)), 'bottom', true, true)
    }

    // 마을 명판(6-4 hover): 이름·읍면·인구·기준 안 지소와 도로망 시간·접근 진료일.
    const hv = this.stageHover?.kind === 'village' ? this.stageHover.index : null
    if (hv === null) {
      this.tooltip.style.display = 'none'
    } else {
      const vil = sc.villages[hv]
      const emd = sc.emds.find((e) => e.id === vil.emd)!
      const reach = facilitiesReaching(this.model, hv, v.T)
      const lines = [
        `<strong>${vil.name}</strong>`,
        copy.village.tooltipPop(emd.name, people(vil.pop)),
        v.mode !== 'normal'
          ? ''
          : v.overlap
            ? `<span class="tt-days">${copy.village.tooltipOverlap(weekDays(v.overlap.days[0][hv]), weekDays(v.overlap.days[1][hv]), weekDays(v.overlap.days[2][hv]))}</span>`
            : `<span class="tt-days">${copy.village.tooltipDays(weekDays(v.villageDays[hv]))}</span>`,
        reach.length === 0
          ? copy.village.tooltipNone(v.T)
          : reach.map((r) => `${sc.facilities[r.j].short} ${roadMinutes(r.tenths)} · ${v.alloc[r.j] > 0 ? allocDays(v.alloc[r.j]) : copy.facility.closed}`).join('<br>'),
      ].filter(Boolean)
      this.tooltip.innerHTML = lines.join('<br>')
      this.tooltip.style.display = 'block'
      const s = this.project(this.villageTops[hv])
      this.tooltip.style.transform = `translate(${s.x.toFixed(1)}px, ${(s.y - 10).toFixed(1)}px)`
    }

  }
}

export function webglAvailable(): boolean {
  try {
    const c = document.createElement('canvas')
    return !!(c.getContext('webgl2') || c.getContext('webgl'))
  } catch {
    return false
  }
}
