/**
 * 닿는 날 v2 브라우저 QA — 실제 앱을 실제 브라우저(Edge)로 「다섯 번의 저녁」 한 판을 처음부터 끝까지 돌린다(설계안 v2.0).
 *
 * 무엇을 보나
 *   - 대표 경로(1440×900, 한국어): 제목 → 서막(마우스로 의당→반포 불빛 끌기) → 1막(키보드 배분, 막힌 조작·되돌리기·확정 조건,
 *     지도 마우스·W A S D·R, 지표 서랍·마을 점검 카드·포커스 복귀, 성찰 창 [다시 조정]·[다음]) → 2막 세 미션(목표 경계 미달 → 달성,
 *     golden.json의 boundary_* 배분) → 3막(10·20분 둘 다 눌러야 [4막], 기준별 지표) → 4막(탭 다섯·방향키, 겹쳐 보기 갈래 = 무대,
 *     「0.3%의 타협」 저장, 결과 이미지 미리보기·PNG 내려받기 2400px·Esc) → 5막 실험실(총량 20일, 기준 전환, 슬롯, 배분 코드 복사·
 *     링크에 전시 표시 없음, 코드 비교·잘못된 코드) → 관찰 노트 도감(직접 만든 배분으로 연 노트) → 자료와 한계.
 *   - 1280×800 움직임 줄이기, 1024×768 태블릿 터치(CDP 터치 이벤트: 끌기·빠른 플릭·트레이에서 끌기·길게 누르기·칩 조절 바),
 *     768×1024 세로 태블릿 안내, 전시 모드 90초 복귀(가짜 시계), 공유 링크(?code=) 열기, 390×844 휴대폰 안내.
 *   - 언어(설계안 v2.0 Phase 4): 영어 1440·1024, 베트남어 1440·1280·1024 — 화면마다 남은 한글, 판 밖으로 넘치거나 잘리거나
 *     겹친 글, DOM 기하, 결과 이미지 파일 이름, 판 도중 한국어로 돌아와도 배분·화면 유지.
 *   - 객관 검사: 지표 = 같은 계산(파이썬 golden.json과 대조한 이 스크립트의 계산), 콘솔·페이지 오류 0, WebGL canvas,
 *     창 단계 = tierOf(A_i)(개발 서버), 첫 입력 전 무음·조작 뒤 소리, GPU 한 장면 시간, 가로 넘침, qa-geometry.mjs.
 * 무엇을 못 보나: 사람의 이해도·재미·시각 품질(스크린샷을 사람이 본다), 실제 태블릿 손가락 감각, 저사양 실제 기기 성능,
 *   지형에 새긴 읍·면 이름(캔버스)·3D 탑과 HUD의 겹침, 소리의 듣기 품질(sound-audition.mjs).
 *
 * 실행(app/에서)
 *   1. npx vite --port 5199 --strictPort --host 127.0.0.1
 *   2. npm i --no-save --no-fund --no-audit playwright-core@1.63.0     (프로젝트 의존성에 넣지 않는다)
 *   3. npm run qa:browser                          (QA_BASE_URL, QA_BROWSER_CHANNEL, QA_STAGES 환경변수)
 *   결과: qa-shots/*.png, qa-shots/report.json { meta: 커밋·주소·브라우저·시각, results } (.gitignore)
 *   종료 코드: FAIL이 하나라도 있으면 1. 예외로 멈춘 묶음은 FAIL「실행 중단」과 fail-<묶음>.png를 남기고 다음 묶음을 돈다.
 *   묶음마다 새 브라우저·새 컨텍스트라 localStorage는 실제 프로필과 섞이지 않는다. 입력 순서는 고정이고 무작위는 없다.
 */

import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { layoutGeometry } from './qa-geometry.mjs'

const BASE = process.env.QA_BASE_URL ?? 'http://127.0.0.1:5199/?kiosk=0'
const CHANNEL = process.env.QA_BROWSER_CHANNEL ?? 'msedge'
/** 고치는 동안 몇 묶음만 돌릴 때(쉼표로 묶음 이름 앞부분, 예: `QA_STAGES=lang-en`). 비우면 모두 돈다 — 보고용 실행은 늘 모두 */
const ONLY = process.env.QA_STAGES ? process.env.QA_STAGES.split(',') : null
const OUT = new URL('../qa-shots/', import.meta.url)
mkdirSync(OUT, { recursive: true })
const outPath = (name) => new URL(name, OUT).pathname.replace(/^\/([A-Za-z]:)/, '$1')

// ── 자료와 같은 계산(엔진 kpi.ts와 같은 정의). golden.json(파이썬)과 먼저 맞춰 본 뒤 기대값으로 쓴다 ──────────────
const scenario = JSON.parse(readFileSync(new URL('../public/data/scenario.json', import.meta.url), 'utf-8'))
const golden = JSON.parse(readFileSync(new URL('../public/data/golden.json', import.meta.url), 'utf-8'))
const NF = scenario.facilities.length
const FAC = Object.fromEntries(scenario.facilities.map((f, j) => [f.id, j]))
const EMD = Object.fromEntries(scenario.emds.map((e, m) => [e.id, m]))
const POP = scenario.villages.map((v) => v.pop)
const VEMD = scenario.villages.map((v) => EMD[v.emd])
const TOTAL = POP.reduce((a, b) => a + b, 0)
const CURRENT = scenario.current_allocation

function kpiOf(x, T) {
  const lim = T * 10
  const emdNum = scenario.emds.map(() => 0)
  const emdPop = scenario.emds.map(() => 0)
  let num = 0
  let cov1 = 0
  let cov3 = 0
  scenario.villages.forEach((_, i) => {
    let raw = 0
    for (let j = 0; j < NF; j++) if (scenario.matrix.tenths[i][j] <= lim) raw += x[j]
    const a = Math.min(raw, 5)
    num += POP[i] * a
    emdNum[VEMD[i]] += POP[i] * a
    emdPop[VEMD[i]] += POP[i]
    if (a >= 1) cov1 += POP[i]
    if (a >= 3) cov3 += POP[i]
  })
  const emdDays = emdNum.map((v, m) => v / emdPop[m])
  return { meanDays: num / TOTAL, worstEmdDays: Math.min(...emdDays), cov1Pop: cov1, cov3Pop: cov3, zeroPop: TOTAL - cov1 }
}
const gcase = (name) => golden.cases.find((c) => c.name === name && c.threshold_min === 15).x
const L = {
  keep: [0, 1, 2, 0, 1, 4, 0, 0, 0, 2], // 서막에서 의당→반포 1일 + 1막의 하루 단위 맞춤(신풍 2, 탄천 2)
  one: gcase('one_each'),
  m1Below: gcase('boundary_m1_below'),
  m1At: gcase('boundary_m1_at'),
  m2Below: gcase('boundary_m2_below'),
  m2At: gcase('boundary_m2_at'),
  m3Below: gcase('boundary_m3_below'),
  m3At: gcase('boundary_m3_at'),
  comp: [5, 3, 0, 1, 1, 1, 1, 3, 0, 0], // 세 목표를 함께 넘는 2,680개 중 하나(15일, 하루 단위)
  twenty: Array(NF).fill(2),
}
const codeOf = (x) => `GJ${x.reduce((a, b) => a + b, 0)}-${x.join('')}`

const results = []
const meta = { startedAt: new Date().toISOString(), base: BASE, channel: CHANNEL, browser: null, playwright: null, commit: null }
try {
  meta.playwright = JSON.parse(readFileSync(new URL('../node_modules/playwright-core/package.json', import.meta.url), 'utf-8')).version
  meta.commit = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf-8' }).trim()
} catch {}
let current = null
const pass = (name, detail = '') => results.push({ status: 'PASS', name, detail })
const fail = (name, detail = '') => results.push({ status: 'FAIL', name, detail })
const check = (cond, name, detail = '') => (cond ? pass(name, detail) : fail(name, detail))
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
const close = (a, b) => Math.abs(a - b) < 1e-9

// 계산 대조: 이 스크립트의 계산이 파이썬 golden.json과 같은지(10·15·20분, 모든 경우)
{
  let bad = []
  for (const c of golden.cases) {
    const k = kpiOf(c.x, c.threshold_min)
    const g = c.kpis
    if (!close(k.meanDays, g.mean_days) || !close(k.worstEmdDays, g.worst_emd_days) || k.cov1Pop !== g.cov1_pop || k.cov3Pop !== g.cov3_pop || k.zeroPop !== g.zero_pop)
      bad.push(`${c.name}@${c.threshold_min}`)
  }
  check(bad.length === 0, '하네스 계산 = golden.json(파이썬) 모든 경우', bad.join(' '))
}

// ── 공통 도우미 ─────────────────────────────────────────────────────────────────────────────────
async function shot(page, name) {
  await page.waitForTimeout(350)
  await page.screenshot({ path: outPath(`${name}.png`) })
}
const gs = async (page) => JSON.parse(await page.getByTestId('game-state').textContent())
async function settle(page) {
  await page.waitForFunction(() => performance.now() > Number(document.querySelector('[data-testid="light-until"]')?.textContent ?? 0) + 80, null, { timeout: 8000 })
}
const chip = (page, j) => page.locator(`.v2-chips .chip-wrap[data-j="${j}"]`)
const trayPrimary = (page) => page.locator('.ember-tray .tray-actions .btn-primary')
const liveText = (page) => page.locator('.v2-app > [role="status"].sr-only').textContent()
const discoveries = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('scl.v2.discoveries') ?? '[]'))

function kpiSame(st, x, T) {
  const e = kpiOf(x, T)
  const k = st.kpis
  return close(k.meanDays, e.meanDays) && close(k.worstEmdDays, e.worstEmdDays) && k.cov1Pop === e.cov1Pop && k.cov3Pop === e.cov3Pop && k.zeroPop === e.zeroPop
}
async function kpiCheck(page, label, x, T = 15) {
  const st = await gs(page)
  check(same(st.alloc, x) && st.T === T && kpiSame(st, x, T), `${label}: 배분·지표 = 같은 계산(${T}분)`, `${JSON.stringify(st.alloc)} ${JSON.stringify(st.kpis)}`)
}

/** 칩 하나에 키 하나: 포커스 → 키 → 배분이 바뀔 때까지 */
async function chipKey(page, j, key) {
  const before = (await gs(page)).alloc[j]
  await chip(page, j).focus()
  await page.keyboard.press(key)
  try {
    await page.waitForFunction(
      ([j, v]) => JSON.parse(document.querySelector('[data-testid="game-state"]').textContent).alloc[j] !== v,
      [j, before],
      { timeout: 3000 },
    )
  } catch {
    const d = await page.evaluate((j) => {
      const g = JSON.parse(document.querySelector('[data-testid="game-state"]').textContent)
      return { active: `${document.activeElement?.tagName}.${document.activeElement?.className}`, chip: document.querySelector(`.v2-chips .chip-wrap[data-j="${j}"]`)?.className, screen: g.screen, mission: g.act2Mission, alloc: g.alloc }
    }, j)
    d.before = before
    throw new Error(`칩 ${j} 키 ${key}가 배분을 바꾸지 않음: ${JSON.stringify(d)}`)
  }
}
/** 키보드로 배분을 target까지(덜 것을 먼저 덜고 더한다) */
async function setAlloc(page, target) {
  let cur = (await gs(page)).alloc
  for (const dir of [-1, 1])
    for (let j = 0; j < NF; j++)
      while (dir < 0 ? cur[j] > target[j] + 1e-9 : cur[j] < target[j] - 1e-9) {
        await chipKey(page, j, dir < 0 ? '-' : '=')
        cur = (await gs(page)).alloc
      }
}
async function headingFocused(page) {
  try {
    await page.waitForFunction(() => document.activeElement?.hasAttribute('data-screen-heading'), null, { timeout: 2500 })
    return true
  } catch {
    return false
  }
}
async function waitScreen(page, screen, mission) {
  await page.waitForFunction(
    ([s, m]) => {
      const g = JSON.parse(document.querySelector('[data-testid="game-state"]')?.textContent ?? '{}')
      return g.screen === s && (!m || g.act2Mission === m)
    },
    [screen, mission],
    { timeout: 8000 },
  )
  await camSettled(page)
}
/** 막을 옮기면 카메라가 전체 시점으로 돌아간다(clearTransient). 그 이동이 끝난 뒤에 재고 조작한다 */
async function camSettled(page) {
  let prev = ''
  for (let k = 0; k < 40; k++) {
    const c = JSON.stringify(await page.evaluate(() => window.__sclStage?.camera?.() ?? null))
    if (c === prev) return
    prev = c
    await page.waitForTimeout(150)
  }
}
async function windowCheck(page, label) {
  await settle(page)
  await page.waitForTimeout(450)
  const g = await page.evaluate(() => (window.__sclStage?.windowCheck ? window.__sclStage.windowCheck() : null))
  if (!g) return
  check(g.mismatch === 0 && g.counts[0] + g.counts[1] + g.counts[2] === 161, `${label}: 창 단계 = tierOf(A_i), 161곳`, JSON.stringify(g))
}
async function noHorizontalOverflow(page, label) {
  const o = await page.evaluate(() => ({ sw: document.scrollingElement.scrollWidth, vw: window.innerWidth, sh: document.scrollingElement.scrollHeight, vh: window.innerHeight }))
  check(o.sw <= o.vw + 1 && o.sh <= o.vh + 1, `${label}: 문서 넘침(스크롤) 없음`, JSON.stringify(o))
}

/** 화면에 남은 한글(글자·aria-label·title·placeholder·alt). 언어 고르기는 뺀다. dataPage = 출처 원문 이름(「…」·괄호 안)은 허용 */
async function noHangul(page, label, dataPage = false) {
  const left = await page.evaluate((dp) => {
    const H = /[가-힣]/
    const strip = (t) => (dp ? t.replace(/「[^」]*」/g, '').replace(/\([^()]*[가-힣][^()]*\)/g, '') : t)
    const skip = (el) => !!el.closest('.lang-switch, .lang-select, [hidden]')
    const out = []
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    while (w.nextNode()) {
      const n = w.currentNode
      if (!n.parentElement || skip(n.parentElement)) continue
      if (H.test(strip(n.textContent))) out.push(n.textContent.trim().slice(0, 50))
    }
    for (const el of document.querySelectorAll('[aria-label],[title],[placeholder],[alt]')) {
      if (skip(el)) continue
      for (const a of ['aria-label', 'title', 'placeholder', 'alt']) {
        const v = el.getAttribute(a)
        if (v && H.test(strip(v))) out.push(`@${a} ${v.slice(0, 50)}`)
      }
    }
    return out
  }, dataPage)
  check(left.length === 0, `${label}: 한글이 남지 않음`, left.slice(0, 4).join(' | '))
}

const FIT_ROOTS =
  '.v2-title-overlay, .v2-topbar, .v2-hud-card, .v2-reflection, .v2-drawer, .ember-tray, .v2-act4-bar, .v2-act4-sheet, .village-card, .share-sheet, .data-page, .toasts, .mobile, .rotate-card'
/** 판 안의 글이 판 밖으로 나가거나(가로) 말줄임·숨김으로 잘리거나 서로 겹치지 않는지 */
async function fitsCheck(page, label) {
  const bad = await page.evaluate((sel) => {
    const out = []
    const roots = document.querySelectorAll(sel)
    const vis = (el) => {
      const r = el.getBoundingClientRect()
      if (r.width < 2 || r.height < 2) return null
      const cs = getComputedStyle(el)
      if (cs.visibility === 'hidden' || el.closest('.sr-only')) return null
      if (!el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return null
      const d = el.closest('details:not([open])')
      if (d && !el.closest('summary') && el !== d) return null
      return r
    }
    const nameOf = (el) => (typeof el.className === 'string' ? el.className : (el.className?.baseVal ?? '')).split(' ')[0] || el.tagName
    for (const root of roots) {
      const R = vis(root)
      if (!R) continue
      for (const el of root.querySelectorAll('*')) {
        if (el.closest('svg') && el.tagName.toLowerCase() !== 'svg') continue
        // 고르기(select)의 펼친 목록 항목은 상자가 없다
        if (el.tagName === 'OPTION') continue
        const r = vis(el)
        if (!r) continue
        const name = `${nameOf(root)} > ${nameOf(el)}`
        if (r.right > R.right + 1.5 || r.left < R.left - 1.5) out.push(`넘침 ${name} ${Math.round(r.left)}..${Math.round(r.right)} / ${Math.round(R.left)}..${Math.round(R.right)}`)
        const cs = getComputedStyle(el)
        if ((cs.textOverflow === 'ellipsis' || cs.overflowX === 'hidden' || cs.overflowX === 'clip') && el.scrollWidth > el.clientWidth + 1 && el.textContent.trim())
          out.push(`잘림 ${name} "${el.textContent.trim().slice(0, 30)}"`)
      }
    }
    const sticky = (el, root) => {
      for (let e = el; e && e !== root; e = e.parentElement) if (['sticky', 'fixed'].includes(getComputedStyle(e).position)) return true
      return false
    }
    const boxes = []
    const seen = new Set()
    const modal = document.querySelector('.share-page, .data-page, .rotate-notice')
    for (const root of roots) {
      const RV = vis(root)
      if (!RV) continue
      const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
      while (w.nextNode()) {
        const n = w.currentNode
        if (!n.textContent.trim() || !n.parentElement || !vis(n.parentElement) || seen.has(n)) continue
        if (n.parentElement.closest('select')) continue
        if (modal && !modal.contains(n)) continue
        seen.add(n)
        if (sticky(n.parentElement, root)) continue
        // 스크롤 판 안에서 위·아래로 밀려나 보이지 않는 줄은 세지 않는다(그 판의 보이는 창으로 자른다)
        let clip = { left: RV.left, top: RV.top, right: RV.right, bottom: RV.bottom }
        for (let e = n.parentElement; e && e !== root.parentElement; e = e.parentElement) {
          const cs = getComputedStyle(e)
          if (cs.overflowX === 'visible' && cs.overflowY === 'visible') continue
          const er = e.getBoundingClientRect()
          clip = { left: Math.max(clip.left, er.left), top: Math.max(clip.top, er.top), right: Math.min(clip.right, er.right), bottom: Math.min(clip.bottom, er.bottom) }
        }
        const range = document.createRange()
        range.selectNodeContents(n)
        // 글자 상자 높이는 글꼴의 위·아래 여백(명조 Hahmlet은 큼)을 다 담아 줄 간격보다 크다. 줄 높이로 줄여 잰다.
        // 단 글자 크기보다 작게는 줄이지 않아, 줄 간격이 글자보다 좁아 실제로 포개지는 것은 그대로 잡힌다
        const pcs = getComputedStyle(n.parentElement)
        const fs = parseFloat(pcs.fontSize)
        const lh = pcs.lineHeight === 'normal' ? Infinity : parseFloat(pcs.lineHeight)
        const keepH = Math.max(fs, lh)
        for (const q0 of range.getClientRects()) {
          const mid = (q0.top + q0.bottom) / 2
          const h = Math.min(q0.height, keepH)
          const q = { left: q0.left, right: q0.right, width: q0.width, height: h, top: mid - h / 2, bottom: mid + h / 2 }
          const r = { left: Math.max(q.left, clip.left), top: Math.max(q.top, clip.top), right: Math.min(q.right, clip.right), bottom: Math.min(q.bottom, clip.bottom) }
          if (q.width > 1 && q.height > 1 && r.right - r.left > 1 && r.bottom - r.top > 1) boxes.push({ r, t: n.textContent.trim().slice(0, 24), el: n.parentElement, root })
        }
      }
    }
    for (let a = 0; a < boxes.length; a++)
      for (let b = a + 1; b < boxes.length; b++) {
        const A = boxes[a].r
        const B = boxes[b].r
        const ox = Math.min(A.right, B.right) - Math.max(A.left, B.left)
        const oy = Math.min(A.bottom, B.bottom) - Math.max(A.top, B.top)
        if (!(ox > 2 && oy > 4 && boxes[a].el !== boxes[b].el)) continue
        // 서로 다른 판이 일부러 겹쳐 쌓인 경우(마을 카드가 서랍 위에 뜸): 겹친 자리의 맨 위가 한쪽 판뿐이면 아래 글은 가려진 것이다
        if (boxes[a].root !== boxes[b].root) {
          const top = document.elementFromPoint((Math.max(A.left, B.left) + Math.min(A.right, B.right)) / 2, (Math.max(A.top, B.top) + Math.min(A.bottom, B.bottom)) / 2)
          const inA = !!top && boxes[a].root.contains(top)
          const inB = !!top && boxes[b].root.contains(top)
          if (inA !== inB) continue
        }
        out.push(`겹침 ${nameOf(boxes[a].root)}·${nameOf(boxes[b].root)} "${boxes[a].t}" ↔ "${boxes[b].t}"`)
      }
    return [...new Set(out)]
  }, FIT_ROOTS)
  check(bad.length === 0, `${label}: 판 밖으로 넘치거나 잘리거나 서로 겹친 글 없음`, bad.slice(0, 4).join(' | '))
}

/** 화면 한 장의 배치 검사: 넘침·잘림·겹침·기하(+ 다른 언어면 남은 한글) */
async function screenCheck(page, label, o = {}) {
  if (o.lang && o.lang !== 'ko') await noHangul(page, label, o.dataPage)
  await fitsCheck(page, label)
  await noHorizontalOverflow(page, label)
  if (o.geometry !== false) await layoutGeometry(page, label, check, { overview: !!o.overview })
}

async function newPage(width, height, o = {}) {
  const browser = await chromium.launch({ channel: CHANNEL, headless: true, args: ['--use-angle=d3d11', '--enable-webgl'] })
  meta.browser ??= browser.version()
  const ctx = await browser.newContext({
    viewport: { width, height },
    reducedMotion: o.reducedMotion ?? 'no-preference',
    hasTouch: !!o.touch,
    deviceScaleFactor: 1,
    acceptDownloads: true,
  })
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(BASE).origin })
  const page = await ctx.newPage()
  page.__errors = []
  page.on('pageerror', (e) => page.__errors.push(String(e).slice(0, 200)))
  page.on('console', (m) => {
    if (m.type() === 'error') page.__errors.push(m.text().slice(0, 200))
  })
  current = page
  return { browser, ctx, page }
}
function errorsCheck(page, label) {
  check(page.__errors.length === 0, `${label}: 콘솔·페이지 오류 0`, page.__errors.slice(0, 3).join(' | '))
}
async function gotoApp(page, url = BASE) {
  await page.goto(url)
  await page.waitForSelector('.v2-title-actions, .v2-app', { timeout: 20000 })
  await page.waitForTimeout(600)
}

// ── 터치(CDP 터치 이벤트 → 브라우저가 pointerType touch로 바꾼다) ──────────────────────────────────────────
async function touch(page) {
  const cdp = await page.context().newCDPSession(page)
  const tp = (x, y) => [{ x, y, id: 7, radiusX: 8, radiusY: 8, force: 1 }]
  return {
    async drag(from, to, steps = 12, liftAware = true) {
      const ty = to.y + (liftAware ? 34 : 0)
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: tp(from.x, from.y) })
      for (let k = 1; k <= steps; k++)
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: tp(from.x + ((to.x - from.x) * k) / steps, from.y + ((ty - from.y) * k) / steps) })
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    },
    async tap(p, holdMs = 40) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: tp(p.x, p.y) })
      await page.waitForTimeout(holdMs)
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    },
  }
}
const center = async (loc) => {
  const b = await loc.boundingBox()
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 }
}
/** 지소 탑 꼭대기(칩 줄기 끝)보다 조금 위: 놓기 판정 자리 */
const dropAt = async (page, j) => {
  const b = await chip(page, j).locator('.chip-stem').boundingBox()
  return { x: b.x + b.width / 2, y: b.y + b.height - 10 }
}
async function mouseDrag(page, from, to, steps = 12) {
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  for (let k = 1; k <= steps; k++) await page.mouse.move(from.x + ((to.x - from.x) * k) / steps, from.y + ((to.y - from.y) * k) / steps)
  await page.mouse.up()
}

// ── 지도 조작(마우스·W A S D·R) ─────────────────────────────────────────────────────────────────────
const cam = (page) => page.evaluate(() => (window.__sclStage?.camera ? window.__sclStage.camera() : null))
async function mapChecks(page, tag) {
  const c0 = await cam(page)
  if (!c0) return
  const a0 = (await gs(page)).alloc
  const vp = page.viewportSize()
  // 빈 땅(오른쪽 아래 바다 쪽이 아닌 섬 가운데에서 조금 오른쪽)
  const p = { x: vp.width * 0.66, y: vp.height * 0.5 }
  await mouseDrag(page, p, { x: p.x + 90, y: p.y + 40 }, 8)
  await page.waitForTimeout(400)
  const c1 = await cam(page)
  const moved = Math.hypot(c1.target[0] - c0.target[0], c1.target[2] - c0.target[2])
  check(moved > 0.2 && Math.abs(c1.azimuth - c0.azimuth) < 0.005, `${tag} 지도: 왼쪽 끌기 = 평행 이동`, JSON.stringify({ moved: +moved.toFixed(2) }))
  await page.evaluate(() => {
    window.__ctx = []
    window.addEventListener('contextmenu', (e) => window.__ctx.push(e.defaultPrevented))
  })
  await page.mouse.move(p.x, p.y)
  await page.mouse.down({ button: 'right' })
  for (let k = 1; k <= 8; k++) await page.mouse.move(p.x + k * 14, p.y - k * 4)
  await page.mouse.up({ button: 'right' })
  await page.waitForTimeout(400)
  const c2 = await cam(page)
  const ctx = await page.evaluate(() => window.__ctx)
  check(Math.abs(c2.azimuth - c1.azimuth) > 0.05 && ctx.every(Boolean), `${tag} 지도: 오른쪽 끌기 = 돌리기, 브라우저 메뉴 없음`, JSON.stringify({ az: [c1.azimuth, c2.azimuth], ctx }))
  await page.mouse.wheel(0, -240)
  await page.waitForTimeout(500)
  const c3 = await cam(page)
  check(c3.distance < c2.distance, `${tag} 지도: 휠 = 확대`, `${c2.distance} → ${c3.distance}`)
  // W A S D: 칩에 포커스가 있어도 지도만 움직인다. R = 처음 시점
  await chip(page, FAC.gyeryong).focus()
  await page.keyboard.down('KeyD')
  await page.waitForTimeout(450)
  await page.keyboard.up('KeyD')
  await page.waitForTimeout(450)
  const c4 = await cam(page)
  check(Math.hypot(c4.target[0] - c3.target[0], c4.target[2] - c3.target[2]) > 0.3, `${tag} 지도: D = 평행 이동(칩에 포커스가 있어도)`)
  await page.keyboard.press('r')
  await page.waitForTimeout(900)
  const c5 = await cam(page)
  check(Math.hypot(c5.target[0] - c0.target[0], c5.target[2] - c0.target[2]) < 0.02 && Math.abs(c5.azimuth - c0.azimuth) < 0.01, `${tag} 지도: R = 처음 시점`, JSON.stringify({ c0: c0.target, c5: c5.target }))
  check(same((await gs(page)).alloc, a0), `${tag} 지도: 지도 조작 뒤에도 배분 그대로`)
}

// ── 막별 진행 ─────────────────────────────────────────────────────────────────────────────────────
async function startCampaign(page) {
  await page.locator('.v2-title-actions .btn-primary').click()
  await waitScreen(page, 'prologue')
  await page.waitForTimeout(900)
}
async function skipPrologue(page) {
  await page.locator('.v2-hud-card .v2-hud-actions .link-button').click()
  await waitScreen(page, 'act1')
}
async function confirmAndProceed(page, label, o = {}) {
  await trayPrimary(page).click()
  await page.waitForSelector('.v2-reflection', { timeout: 5000 })
  if (o.focus !== false) {
    const inDialog = await page.waitForFunction(() => document.activeElement?.closest('.v2-reflection') !== null, null, { timeout: 2500 }).then(
      () => true,
      () => false,
    )
    check(inDialog, `${label}: 확정 뒤 성찰 창으로 포커스`)
  }
  if (o.onDebrief) await o.onDebrief()
  await page.locator('.v2-reflection .v2-ref-actions .btn-primary').click()
}
async function act3Through(page, label, o = {}) {
  const next = page.locator('.v2-act3-card .v2-hud-actions .btn-primary')
  check(await next.isDisabled(), `${label} 3막: 10·20분을 보기 전에는 [4막] 꺼짐(안내 연결)`, String(await next.getAttribute('aria-describedby')))
  const st = await gs(page)
  await page.locator('.v2-dial-btn').nth(0).click()
  await settle(page)
  await kpiCheck(page, `${label} 3막 10분`, st.alloc, 10)
  check(await next.isDisabled(), `${label} 3막: 10분만 보면 아직 꺼짐`)
  if (o.shot10) await shot(page, o.shot10)
  await page.locator('.v2-dial-btn').nth(2).click()
  await settle(page)
  await kpiCheck(page, `${label} 3막 20분`, st.alloc, 20)
  check(!(await next.isDisabled()), `${label} 3막: 10·20분을 모두 보면 [4막] 켜짐`)
  if (o.beforeNext) await o.beforeNext()
  await next.click()
  await waitScreen(page, 'act4')
}

/** 결과 이미지: 미리보기·PNG 내려받기(파일 이름·2400px)·Esc 닫기·포커스 복귀 */
async function shareImage(page, label, o) {
  const opener = page.locator('.v2-act4-bar-actions .btn:not(.btn-primary)')
  await opener.click()
  await page.waitForSelector('.share-page .share-preview img', { timeout: 20000 })
  await page.locator('.share-name input').fill(o.group)
  await page.waitForFunction(() => !document.querySelector('.share-preview')?.classList.contains('is-busy'), null, { timeout: 20000 })
  await page.waitForTimeout(500)
  if (o.shot) await shot(page, o.shot)
  if (o.screen) await screenCheck(page, `${label} 결과 이미지`, { lang: o.lang, geometry: false })
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 20000 }), page.locator('.share-actions .btn-primary').click()])
  const name = dl.suggestedFilename()
  const file = outPath(`${o.shot ?? 'share'}-download.png`)
  await dl.saveAs(file)
  const buf = readFileSync(file)
  const w = buf.readUInt32BE(16)
  const h = buf.readUInt32BE(20)
  check(o.file.test(name), `${label} 결과 이미지: 파일 이름`, name)
  check(buf.subarray(1, 4).toString() === 'PNG' && w === 2400, `${label} 결과 이미지: PNG 가로 2400px`, `${w}×${h}`)
  await page.keyboard.press('Escape')
  await page.waitForTimeout(300)
  const back = await page.evaluate(() => ({ open: !!document.querySelector('.share-page'), at: document.activeElement?.closest('.v2-act4-bar-actions') !== null }))
  check(!back.open && back.at, `${label} 결과 이미지: Esc로 닫으면 포커스가 연 단추로`, JSON.stringify(back))
}

const LANG = {
  ko: { group: '4모둠', file: /^닿는날_결과_\d{4}-\d{2}-\d{2}_4모둠\.png$/ },
  en: { group: 'Group 4', file: /^days-within-reach_results_\d{4}-\d{2}-\d{2}_Group_4\.png$/ },
  vi: { group: 'Nhóm 4', file: /^ngay-kham-trong-tam-voi_ket-qua_\d{4}-\d{2}-\d{2}_Nhóm_4\.png$/ },
}

// ── 1. 대표 경로(한국어, 1440×900 전체 / 1280×800 움직임 줄이기 축약) ─────────────────────────────────────────
async function mainRun(width, height, full, reducedMotion = 'no-preference') {
  const tag = `${width}x${height}${reducedMotion === 'reduce' ? '-reduce' : ''}`
  const { browser, page } = await newPage(width, height, { reducedMotion })
  await gotoApp(page)

  // 제목
  const webgl = await page.evaluate(() => !!document.querySelector('.stage canvas') && !document.querySelector('.v2-app.is-flat'))
  check(webgl, `${tag} 제목: WebGL 무대`)
  const snd0 = await page.evaluate(() => (window.__sclSound ? window.__sclSound.debug() : null))
  // 소리·무대 검사 창(__sclSound·__sclStage)은 개발 서버에만 있다. 운영 빌드(테스트 사이트 등)에서는 그 검사들을 건너뛴다
  if (snd0) check(snd0.played === 0, `${tag} 제목: 첫 입력 전에는 소리를 내지 않는다`, JSON.stringify(snd0))
  if (full) await shot(page, `${tag}-s0-title`)
  await screenCheck(page, `${tag} 제목`, { overview: true })

  // 서막: 마우스로 의당 → 반포 끌기
  await startCampaign(page)
  check(await headingFocused(page), `${tag} 서막: 제목으로 포커스`)
  const st0 = await gs(page)
  check(same(st0.alloc, CURRENT), `${tag} 서막: 실제 일정(격주 0.5일 포함)에서 시작`, JSON.stringify(st0.alloc))
  const from = await center(chip(page, FAC.uidang).locator('.chip-btn'))
  await mouseDrag(page, from, await dropAt(page, FAC.banpo))
  await page.waitForTimeout(500)
  const st1 = await gs(page)
  const want1 = [...CURRENT]
  want1[FAC.uidang] -= 1
  want1[FAC.banpo] += 1
  check(same(st1.alloc, want1), `${tag} 서막: 마우스 끌기로 의당 하루가 반포로`, JSON.stringify(st1.alloc))
  check((await page.locator('.v2-drag-ember').count()) === 0, `${tag} 서막: 놓은 뒤 끌던 불씨가 남지 않음`)
  // 같은 조작으로 관찰 노트 1(반포)이 열려도 옮긴 결과 문장이 지워지지 않고 노트 문장이 뒤에 잇는다
  const live1 = await liveText(page)
  check(live1.includes('→') && live1.includes(scenario.facilities[FAC.banpo].short), `${tag} 서막: 스크린리더 문장(옮긴 결과 + 열린 노트)`, live1)
  if (snd0) {
    const snd1 = await page.evaluate(() => window.__sclSound.debug())
    check(snd1.played > 0, `${tag} 서막: 끌어 놓으면 소리`, JSON.stringify(snd1))
  }
  await settle(page)
  if (full) await shot(page, `${tag}-s1-prologue`)
  await screenCheck(page, `${tag} 서막`)
  await page.locator('.v2-hud-card .v2-hud-actions .btn-primary').click()

  // 1막
  await waitScreen(page, 'act1')
  check(await headingFocused(page), `${tag} 1막: 제목으로 포커스`)
  await kpiCheck(page, `${tag} 1막 시작(서막 이동 유지 + 하루 단위)`, L.keep)
  check(!(await trayPrimary(page).isDisabled()), `${tag} 1막: 남은 불빛 0이면 확정 켜짐`)
  // 남은 불빛 0에서 + = 막힘(배분 그대로, 스크린리더에 이유)
  await chip(page, FAC.yugu).focus()
  await page.keyboard.press('=')
  await page.waitForTimeout(300)
  check(same((await gs(page)).alloc, L.keep), `${tag} 1막: 남은 불빛이 없으면 + 막힘`)
  const liveDeny = await liveText(page)
  check(liveDeny.startsWith(scenario.facilities[FAC.yugu].short) || liveDeny.length > 4, `${tag} 1막: 막힌 이유를 스크린리더에`, liveDeny)
  // 하나 덜면 확정 꺼짐, Ctrl+Z로 되돌림
  await chipKey(page, FAC.uidang, '-')
  check(await trayPrimary(page).isDisabled(), `${tag} 1막: 남은 불빛이 있으면 확정 꺼짐`)
  await page.keyboard.press('Control+z')
  await page.waitForTimeout(300)
  check(same((await gs(page)).alloc, L.keep), `${tag} 1막: Ctrl+Z 되돌리기`)
  if (full) {
    await mapChecks(page, tag)
    const ms = await page.evaluate(() => (window.__sclStage?.bench ? window.__sclStage.bench(30) : null))
    if (ms !== null) check(ms < 40, `${tag} 1막: GPU 한 장면 ${ms.toFixed(1)} ms(40 ms 미만)`, String(ms))
  }
  await setAlloc(page, L.one)
  await kpiCheck(page, `${tag} 1막 모두 1일`, L.one)
  check((await page.locator('.v2-hud-card.is-achieved').count()) === 1, `${tag} 1막: 닿지 않는 주민 ${kpiOf(L.one, 15).zeroPop}명 ≤ 1,500 → 달성 표시`)
  await windowCheck(page, `${tag} 1막`)
  if (full) {
    await shot(page, `${tag}-s2-act1`)
    // 지표 서랍 → 읍·면 → 마을 점검 카드(키보드), 닫으면 포커스 복귀
    const metricsBtn = page.locator('.v2-topbar-right .toggle[aria-expanded]').first()
    await metricsBtn.click()
    await page.waitForSelector('.v2-metrics-drawer')
    const inDrawer = await page.evaluate(() => document.activeElement?.closest('.v2-metrics-drawer') !== null)
    check(inDrawer, `${tag} 지표 서랍: 열면 제목으로 포커스`)
    await page.locator('.drawer-emd-btn:has(.emd-row-zero:not(:empty))').first().click() // 닿지 않는 마을이 있는 읍·면
    const vb = page.locator('.region-zero-btn').first()
    if ((await vb.count()) > 0) {
      await vb.focus()
      await page.keyboard.press('Enter')
      await page.waitForSelector('.village-card')
      const card = await page.evaluate(() => {
        const c = document.querySelector('.village-card').getBoundingClientRect()
        const d = document.querySelector('.v2-metrics-drawer').getBoundingClientRect()
        return { overlap: Math.max(0, Math.min(c.right, d.right) - Math.max(c.left, d.left)) * Math.max(0, Math.min(c.bottom, d.bottom) - Math.max(c.top, d.top)), focus: document.activeElement?.closest('.village-card') !== null }
      })
      check(card.overlap === 0 && card.focus, `${tag} 마을 점검 카드: 서랍과 겹치지 않고 포커스가 카드로`, JSON.stringify(card))
      await shot(page, `${tag}-s2-village`)
      await screenCheck(page, `${tag} 지표 서랍 + 마을 카드`, { geometry: false })
      await page.keyboard.press('Escape')
      await page.waitForTimeout(200)
      check(await page.evaluate(() => document.activeElement?.classList.contains('region-zero-btn')), `${tag} 마을 카드: Esc로 닫으면 마을 단추로 포커스`)
    } else fail(`${tag} 지표 서랍: 닿지 않는 마을이 있는 읍·면을 골라도 마을 목록이 없다`)
    await page.keyboard.press('Escape')
    await page.waitForTimeout(200)
    const back = await page.evaluate(() => ({ open: !!document.querySelector('.v2-metrics-drawer'), focusBtn: document.activeElement?.getAttribute('aria-expanded') === 'false' }))
    check(!back.open && back.focusBtn, `${tag} 지표 서랍: Esc로 닫으면 연 단추로 포커스`, JSON.stringify(back))
  }
  // 확정 → 성찰 → [다시 조정] → 확정 단추로 포커스 → 다시 확정 → [다음]
  await trayPrimary(page).click()
  await page.waitForSelector('.v2-reflection')
  check(await page.evaluate(() => document.activeElement?.closest('.v2-reflection') !== null), `${tag} 1막: 확정 뒤 성찰 창으로 포커스`)
  if (full) await shot(page, `${tag}-s3-act1-debrief`)
  await screenCheck(page, `${tag} 1막 성찰`, { geometry: false })
  await page.locator('.v2-reflection .v2-ref-actions .btn:not(.btn-primary)').click()
  await page.waitForTimeout(300)
  check(await page.evaluate(() => document.activeElement?.matches('.ember-tray .btn-primary')), `${tag} 1막: [다시 조정]으로 닫으면 확정 단추로 포커스`)
  await confirmAndProceed(page, `${tag} 1막 재확정`)

  // 2막 세 미션: 목표 경계 미달 → 달성 → 확정
  const missions = [
    ['m1', L.m1Below, L.m1At],
    ['m2', L.m2Below, L.m2At],
    ['m3', L.m3Below, L.m3At],
  ]
  let prev = L.one
  for (const [m, below, at] of missions) {
    await waitScreen(page, 'act2', m)
    check(await headingFocused(page), `${tag} 2막 ${m}: 제목으로 포커스`)
    const st = await gs(page)
    check(st.budget === 15 && same(st.alloc, prev), `${tag} 2막 ${m}: 직전 배분에서 이어서(15일)`, JSON.stringify(st.alloc))
    if (m === 'm1') check(await trayPrimary(page).isDisabled(), `${tag} 2막 m1: 가정 5일이 남아 있으면 확정 꺼짐`)
    await setAlloc(page, below)
    await kpiCheck(page, `${tag} 2막 ${m} 경계 미달`, below)
    check((await page.locator('.v2-hud-card.is-achieved').count()) === 0, `${tag} 2막 ${m}: 경계 바로 아래는 미달`)
    await setAlloc(page, at)
    await kpiCheck(page, `${tag} 2막 ${m} 경계 달성`, at)
    check((await page.locator('.v2-hud-card.is-achieved').count()) === 1, `${tag} 2막 ${m}: 경계 값이면 달성`)
    if (full && m === 'm2') {
      await settle(page)
      await shot(page, `${tag}-s4-act2-m2`)
    }
    await screenCheck(page, `${tag} 2막 ${m}`)
    await confirmAndProceed(page, `${tag} 2막 ${m}`, {
      onDebrief: full && m === 'm1' ? async () => {
        await shot(page, `${tag}-s4-act2-debrief`)
        await screenCheck(page, `${tag} 2막 m1 성찰`, { geometry: false })
      } : undefined,
    })
    prev = at
  }

  // 3막
  await waitScreen(page, 'act3')
  check(await headingFocused(page), `${tag} 3막: 제목으로 포커스`)
  await kpiCheck(page, `${tag} 3막 시작(2-2 배분)`, L.m2At)
  await act3Through(page, tag, {
    shot10: full ? `${tag}-s5-act3-10` : undefined,
    beforeNext: async () => {
      await screenCheck(page, `${tag} 3막 20분`)
      if (full) await shot(page, `${tag}-s5-act3-20`)
    },
  })

  // 4막
  check(await headingFocused(page), `${tag} 4막: 제목으로 포커스`)
  check((await page.locator('.v2-board-col').count()) === 3, `${tag} 4막: 세 결과 나란히`)
  if (full) await shot(page, `${tag}-s6-board`)
  await screenCheck(page, `${tag} 4막 나란히 보기`, { geometry: false })
  const tabs = []
  for (let i = 0; i < (await page.locator('.v2-tab-btn').count()); i++) {
    await page.locator('.v2-tab-btn').nth(i).click()
    await page.waitForTimeout(250)
    tabs.push((await gs(page)).act4Tab)
  }
  check(same(tabs, ['board', 'overlap', 'table', 'landscape', 'compromise']), `${tag} 4막: 탭 다섯`, tabs.join(','))
  // 방향키로 탭 이동(포커스·선택 함께)
  await page.locator('.v2-tab-btn').nth(0).click()
  await page.locator('.v2-tab-btn').nth(0).focus()
  await page.keyboard.press('ArrowRight')
  await page.waitForTimeout(250)
  const k1 = await page.evaluate(() => document.activeElement?.getAttribute('aria-selected'))
  check((await gs(page)).act4Tab === 'overlap' && k1 === 'true', `${tag} 4막: → 키로 다음 탭(포커스·선택)`)
  // 겹쳐 보기: 갈래를 고르면 무대 강조 = 그 갈래
  await page.locator('.v2-ov-btn').first().click()
  await page.waitForTimeout(600)
  const ov = await page.evaluate(() => (window.__sclStage?.overlapCheck ? window.__sclStage.overlapCheck() : null))
  if (ov) check(ov.mismatch === 0 && ov.counts.reduce((a, b) => a + b, 0) === 161, `${tag} 4막 겹쳐 보기: 강조 마을 = 고른 갈래, 161곳`, JSON.stringify(ov))
  if (full) await shot(page, `${tag}-s6-overlap`)
  await screenCheck(page, `${tag} 4막 겹쳐 보기`)
  for (const [i, name] of [
    [2, 'table'],
    [3, 'landscape'],
  ]) {
    await page.locator('.v2-tab-btn').nth(i).click()
    await page.waitForTimeout(400)
    if (full) await shot(page, `${tag}-s6-${name}`)
    await screenCheck(page, `${tag} 4막 ${name}`, { geometry: false })
  }
  // 「0.3%의 타협」
  await page.locator('.v2-tab-btn').nth(4).click()
  await page.waitForTimeout(400)
  check(same((await gs(page)).alloc, L.m2At), `${tag} 4막 타협: 내 2-2 배분에서 시작`)
  check(await trayPrimary(page).isDisabled(), `${tag} 4막 타협: 세 목표를 못 넘으면 저장 꺼짐`)
  await setAlloc(page, L.comp)
  await kpiCheck(page, `${tag} 4막 타협 배분`, L.comp)
  check((await page.locator('.v2-compromise-card.is-achieved').count()) === 1 && !(await trayPrimary(page).isDisabled()), `${tag} 4막 타협: 세 목표를 함께 넘으면 저장 켜짐`)
  if (full) await shot(page, `${tag}-s6-compromise`)
  await screenCheck(page, `${tag} 4막 타협`)
  await trayPrimary(page).click()
  await page.waitForTimeout(500)
  check((await discoveries(page)).includes('compromise_03'), `${tag} 4막 타협: 저장하면 노트 6(0.3%의 좁은 문)`)
  await page.locator('.v2-tab-btn').nth(0).click()
  await page.waitForTimeout(300)
  await shareImage(page, tag, { group: LANG.ko.group, file: LANG.ko.file, shot: full ? `${tag}-s6-share` : undefined, screen: full })

  // 5막 실험실
  await page.locator('.v2-act4-bar-actions .btn-primary').click()
  await waitScreen(page, 'act5')
  check(await headingFocused(page), `${tag} 5막: 제목으로 포커스`)
  const st5 = await gs(page)
  check(st5.budget === 15 && same(st5.alloc, L.m2At), `${tag} 5막: 2-2 배분·15일로 시작`, JSON.stringify(st5))
  for (let i = 0; i < 5; i++) await page.locator('.v2-stepper button').nth(1).click()
  check((await gs(page)).budget === 20 && (await page.locator('.v2-stepper button').nth(1).isDisabled()), `${tag} 5막: 총량 20일까지(그 위로 막힘)`)
  await setAlloc(page, L.twenty)
  await kpiCheck(page, `${tag} 5막 20일`, L.twenty)
  await page.waitForTimeout(400)
  check((await discoveries(page)).includes('twenty_day_limit'), `${tag} 5막: 20일을 다 놓아도 865명 → 노트 7`)
  const code = (await page.locator('.v2-code-box code').textContent()).trim()
  check(code === codeOf(L.twenty), `${tag} 5막: 배분 코드`, code)
  if (full) {
    await page.locator('.v2-code-box button').nth(0).click()
    await page.waitForTimeout(200)
    const clip = await page.evaluate(() => navigator.clipboard.readText()).catch(() => null)
    check(clip === code, `${tag} 5막: [코드 복사] = 코드`, String(clip))
    await page.locator('.v2-code-box button').nth(1).click()
    await page.waitForTimeout(200)
    const link = await page.evaluate(() => navigator.clipboard.readText()).catch(() => '')
    check(link.includes(`code=${code}`) && !link.includes('kiosk'), `${tag} 5막: [링크 복사]에는 코드·언어만(전시 표시 없음)`, link)
    // 기준 전환·슬롯
    await page.locator('.v2-lab-card .v2-lab-block .v2-pill-row button').nth(0).click()
    await settle(page)
    await kpiCheck(page, `${tag} 5막 10분`, L.twenty, 10)
    await page.locator('.v2-lab-card .v2-lab-block .v2-pill-row button').nth(1).click()
    await page.locator('.v2-slot-cell').nth(0).locator('button').nth(0).click()
    await chipKey(page, FAC.yugu, '-')
    await page.locator('.v2-slot-cell').nth(0).locator('button').nth(1).click()
    await page.waitForTimeout(300)
    check(same((await gs(page)).alloc, L.twenty), `${tag} 5막: 슬롯 A 저장 → 불러오기`)
    // 코드 비교·잘못된 코드
    await page.locator('.v2-compare-input input').fill('GJ15-12345')
    await page.locator('.v2-compare-input button').first().click()
    check((await page.locator('.v2-lab-share .v2-code-err').count()) >= 1, `${tag} 5막: 잘못된 코드는 안내`)
    await page.locator('.v2-compare-input input').fill(codeOf(L.m2At))
    await page.locator('.v2-compare-input button').first().click()
    await page.waitForSelector('.v2-compare-summary')
    check(same((await gs(page)).alloc, L.twenty), `${tag} 5막: 코드 비교는 내 배분을 바꾸지 않는다`)
    await settle(page)
    await shot(page, `${tag}-s7-lab`)
  }
  await screenCheck(page, `${tag} 5막 실험실`)

  // 관찰 노트 도감: 직접 만든 배분으로 연 노트
  const notes = await discoveries(page)
  const want = ['banpo_island', 'eight_blindspots', 'equal_paradox', 'threshold_cliff', 'compromise_03', 'twenty_day_limit']
  check(want.every((n) => notes.includes(n)), `${tag} 관찰 노트: 서막~5막에서 연 노트`, notes.join(','))
  const notesBtn = page.locator('.v2-topbar-right .toggle[aria-expanded]').last()
  await notesBtn.click()
  await page.waitForSelector('.v2-notes-drawer')
  check((await page.locator('.v2-notes-drawer .note-card.is-unlocked').count()) === notes.length, `${tag} 관찰 노트 도감: 연 노트 수 = 기록`, String(notes.length))
  if (full) await shot(page, `${tag}-s7-notes`)
  await screenCheck(page, `${tag} 관찰 노트 도감`, { geometry: false })
  await page.keyboard.press('Escape')

  // 자료와 한계
  await page.locator('.v2-topbar-right > button.btn-small:not(.toggle)').last().click()
  await page.waitForSelector('.data-page')
  if (full) await shot(page, `${tag}-s8-data`)
  await screenCheck(page, `${tag} 자료와 한계`, { geometry: false })
  await page.keyboard.press('Escape')
  await page.waitForTimeout(200)
  check((await page.locator('.data-page').count()) === 0, `${tag} 자료와 한계: Esc로 닫힘`)

  // 제목으로 돌아가면 [이어서 하기]
  await page.locator('.v2-brand').click()
  await waitScreen(page, 'title')
  check((await page.locator('.v2-title-actions .btn').count()) >= 2, `${tag} 제목: 진행이 있으면 [이어서 하기]`)
  errorsCheck(page, tag)
  await browser.close()
}

// ── 2. 태블릿 터치(1024×768) ─────────────────────────────────────────────────────────────────────
async function tabletRun() {
  const tag = '1024x768-touch'
  const { browser, page } = await newPage(1024, 768, { touch: true })
  await gotoApp(page)
  check(await page.evaluate(() => matchMedia('(pointer: coarse)').matches), `${tag}: 굵은 포인터(터치) 흉내`)
  await screenCheck(page, `${tag} 제목`, { overview: true })
  await startCampaign(page)
  const t = await touch(page)
  // 서막: 손가락으로 끌기(불씨는 손가락 위 34px, 놓는 곳도 불씨 자리)
  await t.drag(await center(chip(page, FAC.uidang).locator('.chip-btn')), await dropAt(page, FAC.banpo))
  await page.waitForTimeout(500)
  const want1 = [...CURRENT]
  want1[FAC.uidang] -= 1
  want1[FAC.banpo] += 1
  check(same((await gs(page)).alloc, want1), `${tag} 서막: 터치로 끌어 놓기`, JSON.stringify((await gs(page)).alloc))
  check((await page.locator('.v2-drag-ember').count()) === 0, `${tag} 서막: 놓은 뒤 불씨가 남지 않음`)
  await settle(page)
  await shot(page, `${tag}-s1-prologue`)
  await page.locator('.v2-hud-card .v2-hud-actions .btn-primary').click()
  await waitScreen(page, 'act1')
  await kpiCheck(page, `${tag} 1막 시작`, L.keep)
  // 길게 누르기(남은 불빛 0): 배분 그대로
  await t.tap(await center(chip(page, FAC.sinpung).locator('.chip-btn')), 900)
  await page.waitForTimeout(300)
  check(same((await gs(page)).alloc, L.keep), `${tag} 1막: 길게 눌러도 하루가 빠지지 않음`)
  // 탭(남은 불빛 0) = 조절 바 열기 → [−]
  const bar = chip(page, FAC.sinpung).locator('.chip-bar')
  if ((await bar.count()) === 0) await t.tap(await center(chip(page, FAC.sinpung).locator('.chip-btn')))
  await page.waitForTimeout(250)
  check((await bar.count()) === 1, `${tag} 1막: 남은 불빛이 없을 때 탭하면 조절 바`)
  await t.tap(await center(bar.locator('.chip-step').nth(0)))
  await page.waitForTimeout(300)
  const a1 = (await gs(page)).alloc
  check(a1[FAC.sinpung] === L.keep[FAC.sinpung] - 1, `${tag} 1막: 조절 바 [−] 탭 = 하루 덜기`, JSON.stringify(a1))
  // 트레이에서 손가락으로 끌어 놓기(남은 1일 → 유구)
  await t.drag(await center(page.locator('.tray-tokens')), await dropAt(page, FAC.yugu))
  await page.waitForTimeout(500)
  const a2 = (await gs(page)).alloc
  check(a2[FAC.yugu] === 1 && a2.reduce((a, b) => a + b, 0) === 10, `${tag} 1막: 트레이에서 끌어 지소에 놓기`, JSON.stringify(a2))
  // 빠른 플릭(두 번 움직이고 바로 놓기): 옮겨지고 끌던 불씨가 남지 않는다
  await t.drag(await center(chip(page, FAC.uidang).locator('.chip-btn')), await dropAt(page, FAC.gyeryong), 2)
  await page.waitForTimeout(500)
  const a3 = (await gs(page)).alloc
  check(a3[FAC.gyeryong] === 1 && a3[FAC.uidang] === a2[FAC.uidang] - 1, `${tag} 1막: 빠른 플릭으로 옮기기`, JSON.stringify(a3))
  check((await page.locator('.v2-drag-ember').count()) === 0, `${tag} 1막: 빠른 플릭 뒤 불씨가 남지 않음`)
  await setAlloc(page, L.one)
  await settle(page)
  await shot(page, `${tag}-s2-act1`)
  await screenCheck(page, `${tag} 1막`)
  await confirmAndProceed(page, `${tag} 1막`)
  for (const [m, at] of [
    ['m1', L.m1At],
    ['m2', L.m2At],
    ['m3', L.m3At],
  ]) {
    await waitScreen(page, 'act2', m)
    await setAlloc(page, at)
    if (m === 'm1') {
      await settle(page)
      await shot(page, `${tag}-s4-act2`)
      await screenCheck(page, `${tag} 2막 m1`)
    }
    await confirmAndProceed(page, `${tag} 2막 ${m}`, { focus: false })
  }
  await waitScreen(page, 'act3')
  // 3막 다이얼은 탭으로
  await act3Through(page, tag, { beforeNext: () => screenCheck(page, `${tag} 3막`) })
  await shot(page, `${tag}-s6-board`)
  await screenCheck(page, `${tag} 4막 나란히 보기`, { geometry: false })
  await page.locator('.v2-tab-btn').nth(1).click()
  await page.waitForTimeout(500)
  await screenCheck(page, `${tag} 4막 겹쳐 보기`)
  await page.locator('.v2-tab-btn').nth(4).click()
  await page.waitForTimeout(400)
  await screenCheck(page, `${tag} 4막 타협`)
  await page.locator('.v2-tab-btn').nth(0).click()
  await shareImage(page, tag, { group: LANG.ko.group, file: LANG.ko.file, screen: true })
  await page.locator('.v2-act4-bar-actions .btn-primary').click()
  await waitScreen(page, 'act5')
  await settle(page)
  await shot(page, `${tag}-s7-lab`)
  await screenCheck(page, `${tag} 5막 실험실`)
  errorsCheck(page, tag)
  await browser.close()
}

// ── 3. 그 밖: 세로 태블릿, 전시 모드 90초, 공유 링크, 휴대폰 ─────────────────────────────────────────────
async function extras() {
  // 세로로 세운 태블릿: 돌려 달라는 안내 → 닫으면 제목
  {
    const { browser, page } = await newPage(768, 1024, { touch: true })
    await gotoApp(page)
    check((await page.locator('.rotate-notice').count()) === 1, '768x1024 세로: 가로로 돌려 달라는 안내')
    await shot(page, '768x1024-rotate')
    await screenCheck(page, '768x1024 세로 안내', { geometry: false })
    await page.locator('.rotate-notice .btn-primary').click()
    check((await page.locator('.rotate-notice').count()) === 0 && (await page.locator('.v2-title-actions').count()) === 1, '768x1024 세로: 닫으면 제목 화면')
    errorsCheck(page, '768x1024')
    await browser.close()
  }
  // 전시 모드: 90초 무입력 → 처음 상태(가짜 시계). 일반 접속은 그대로
  {
    const { browser, page } = await newPage(1280, 800)
    await page.clock.install()
    const u = new URL(BASE)
    u.searchParams.set('kiosk', '1')
    await gotoApp(page, u.toString())
    await startCampaign(page)
    await skipPrologue(page)
    await chipKey(page, FAC.uidang, '-')
    await page.clock.fastForward(60_000)
    check((await gs(page)).screen === 'act1', '전시 모드: 60초 무입력이면 아직 그대로')
    await page.clock.fastForward(31_000)
    await page.waitForTimeout(500)
    const st = await gs(page)
    check(st.screen === 'title' && same(st.alloc, CURRENT) && (await page.locator('.v2-title-actions .btn').count()) === 1, '전시 모드: 90초 무입력 → 제목·처음 상태(이어서 하기 없음)', JSON.stringify(st))
    await shot(page, 'kiosk-reset')
    errorsCheck(page, '전시 모드')
    await browser.close()
  }
  {
    const { browser, page } = await newPage(1280, 800)
    await page.clock.install()
    await gotoApp(page)
    await startCampaign(page)
    await skipPrologue(page)
    await page.clock.fastForward(91_000)
    check((await gs(page)).screen === 'act1', '일반 접속: 90초가 지나도 진행 그대로')
    await browser.close()
  }
  // 공유 링크: 실험실 1:1 비교, 내 배분은 실제 일정, 노트를 열지 않음
  {
    const { browser, page } = await newPage(1440, 900)
    const u = new URL(BASE)
    u.searchParams.set('code', codeOf(L.m3At))
    await gotoApp(page, u.toString())
    await waitScreen(page, 'act5')
    await page.waitForSelector('.v2-compare-summary')
    const st = await gs(page)
    check(same(st.alloc, CURRENT) && st.budget === 15, '공유 링크: 실험실, 내 지도는 실제 일정', JSON.stringify(st))
    await page.waitForTimeout(1200)
    check((await discoveries(page)).length === 0, '공유 링크: 받은 배분으로 노트가 열리지 않음', JSON.stringify(await discoveries(page)))
    await settle(page)
    await shot(page, '1440x900-code-link')
    await screenCheck(page, '공유 링크 실험실')
    errorsCheck(page, '공유 링크')
    await browser.close()
  }
  // 휴대폰: 안내 화면, 자료와 한계
  {
    const { browser, page } = await newPage(390, 844, { touch: true })
    await page.goto(BASE)
    await page.waitForSelector('main.mobile')
    await shot(page, '390x844-mobile')
    await screenCheck(page, '390x844 휴대폰 안내', { geometry: false })
    await page.locator('main.mobile > button.btn').click()
    await page.waitForSelector('.data-page')
    await shot(page, '390x844-data')
    await screenCheck(page, '390x844 자료와 한계', { geometry: false })
    errorsCheck(page, '390x844')
    await browser.close()
  }
}

// ── 4. 언어(영어·베트남어) ───────────────────────────────────────────────────────────────────────────
async function langRun(lang, width, height, full) {
  const tag = `${width}x${height}-${lang}`
  const o = { lang }
  const { browser, page } = await newPage(width, height)
  await gotoApp(page)
  await page.locator('.lang-select select').selectOption(lang)
  await page.waitForTimeout(800)
  check((await page.evaluate(() => document.documentElement.lang)) === lang, `${tag}: 문서 언어`)
  if (full) await shot(page, `${tag}-s0-title`)
  await screenCheck(page, `${tag} 제목`, { ...o, overview: true })
  await startCampaign(page)
  await screenCheck(page, `${tag} 서막`, o)
  await skipPrologue(page)
  await setAlloc(page, L.one)
  await settle(page)
  if (full) await shot(page, `${tag}-s2-act1`)
  await screenCheck(page, `${tag} 1막`, o)
  await confirmAndProceed(page, `${tag} 1막`, { focus: false, onDebrief: () => screenCheck(page, `${tag} 1막 성찰`, { ...o, geometry: false }) })
  for (const [m, at] of [
    ['m1', L.m1At],
    ['m2', L.m2At],
    ['m3', L.m3At],
  ]) {
    await waitScreen(page, 'act2', m)
    await setAlloc(page, at)
    await settle(page)
    if (m === 'm2' && full) await shot(page, `${tag}-s4-act2-m2`)
    await screenCheck(page, `${tag} 2막 ${m}`, o)
    await confirmAndProceed(page, `${tag} 2막 ${m}`, {
      focus: false,
      onDebrief: m === 'm3' ? () => screenCheck(page, `${tag} 2막 m3 성찰`, { ...o, geometry: false }) : undefined,
    })
  }
  await waitScreen(page, 'act3')
  await act3Through(page, tag, {
    beforeNext: async () => {
      await screenCheck(page, `${tag} 3막`, o)
      if (full) await shot(page, `${tag}-s5-act3`)
    },
  })
  if (full) await shot(page, `${tag}-s6-board`)
  await screenCheck(page, `${tag} 4막 나란히 보기`, { ...o, geometry: false })
  for (const [i, name] of [
    [1, 'overlap'],
    [2, 'table'],
    [3, 'landscape'],
    [4, 'compromise'],
  ]) {
    await page.locator('.v2-tab-btn').nth(i).click()
    await page.waitForTimeout(450)
    if (i === 1) await page.locator('.v2-ov-btn').first().click()
    await screenCheck(page, `${tag} 4막 ${name}`, { ...o, geometry: i === 1 || i === 4 })
  }
  await page.locator('.v2-tab-btn').nth(0).click()
  await shareImage(page, tag, { ...LANG[lang], lang, shot: full ? `${tag}-s6-share` : undefined, screen: true })
  await page.locator('.v2-act4-bar-actions .btn-primary').click()
  await waitScreen(page, 'act5')
  await page.locator('.v2-compare-input input').fill(codeOf(L.m3At))
  await page.locator('.v2-compare-input button').first().click()
  await page.waitForSelector('.v2-compare-summary')
  await settle(page)
  if (full) await shot(page, `${tag}-s7-lab`)
  await screenCheck(page, `${tag} 5막 실험실`, o)
  // 서랍·마을 카드·노트·자료
  await page.locator('.v2-topbar-right .toggle[aria-expanded]').first().click()
  await page.waitForSelector('.v2-metrics-drawer')
  await page.locator('.drawer-emd-btn:has(.emd-row-zero:not(:empty))').first().click()
  if ((await page.locator('.region-zero-btn').count()) > 0) {
    await page.locator('.region-zero-btn').first().click()
    await page.waitForSelector('.village-card')
  }
  await screenCheck(page, `${tag} 지표 서랍 + 마을 카드`, { ...o, geometry: false })
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')
  await page.locator('.v2-topbar-right .toggle[aria-expanded]').last().click()
  await page.waitForSelector('.v2-notes-drawer')
  await screenCheck(page, `${tag} 관찰 노트`, { ...o, geometry: false })
  await page.keyboard.press('Escape')
  await page.locator('.v2-topbar-right > button.btn-small:not(.toggle)').last().click()
  await page.waitForSelector('.data-page')
  if (full) await shot(page, `${tag}-s8-data`)
  await screenCheck(page, `${tag} 자료와 한계`, { ...o, dataPage: true, geometry: false })
  await page.keyboard.press('Escape')
  // 판 도중 한국어로: 화면·배분 그대로
  const before = await gs(page)
  await page.locator('.lang-select select').selectOption('ko')
  await page.waitForTimeout(800)
  const after = await gs(page)
  check(after.screen === 'act5' && same(after.alloc, before.alloc) && after.budget === before.budget, `${tag}: 한국어로 바꿔도 실험실·배분 그대로`)
  errorsCheck(page, tag)
  await browser.close()
}

async function langMobile() {
  const { browser, page } = await newPage(390, 844, { touch: true })
  await page.goto(BASE)
  await page.waitForSelector('main.mobile')
  await page.locator('.lang-switch button').nth(2).click()
  await page.waitForTimeout(500)
  await shot(page, '390x844-vi-mobile')
  await screenCheck(page, '390x844 vi 휴대폰 안내', { lang: 'vi', geometry: false })
  await page.locator('main.mobile > button.btn').click()
  await page.waitForSelector('.data-page')
  await screenCheck(page, '390x844 vi 자료와 한계', { lang: 'vi', dataPage: true, geometry: false })
  await browser.close()
}

/** 한 묶음이 예외로 멈춰도 그때까지의 결과와 멈춘 화면(fail-<묶음>.png)을 남기고 다음 묶음으로 간다. 종료 코드는 1 */
async function stage(name, fn) {
  if (ONLY && !ONLY.some((o) => name.startsWith(o))) return
  try {
    await fn()
  } catch (e) {
    fail(`${name}: 실행 중단`, String(e?.message ?? e).split('\n')[0])
    await current?.screenshot({ path: outPath(`fail-${name}.png`) }).catch(() => {})
    await current?.context().browser()?.close().catch(() => {})
  }
}

await stage('1440x900', () => mainRun(1440, 900, true))
await stage('1280x800-reduce', () => mainRun(1280, 800, false, 'reduce'))
await stage('1024x768-touch', () => tabletRun())
await stage('extras', () => extras())
await stage('lang-en-1440', () => langRun('en', 1440, 900, true))
await stage('lang-vi-1440', () => langRun('vi', 1440, 900, true))
await stage('lang-en-1024', () => langRun('en', 1024, 768, false))
await stage('lang-vi-1280', () => langRun('vi', 1280, 800, false))
await stage('lang-vi-1024', () => langRun('vi', 1024, 768, false))
await stage('lang-mobile', () => langMobile())
meta.finishedAt = new Date().toISOString()
writeFileSync(new URL('report.json', OUT), JSON.stringify({ meta, results }, null, 1))
for (const r of results) console.log(`${r.status} ${r.name}${r.detail ? `  — ${r.detail.slice(0, 160)}` : ''}`)
const fails = results.filter((r) => r.status === 'FAIL').length
console.log(`\n${results.length - fails} PASS / ${fails} FAIL`)
process.exit(fails ? 1 : 0)
