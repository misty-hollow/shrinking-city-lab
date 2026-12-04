/**
 * 전시 성능 점검(사람 보조, CI 밖). 운영 빌드(vite preview)를 실제 브라우저로 열어 잰다.
 *
 *   1. npm run build && npx vite preview --port 5198 --strictPort --host 127.0.0.1
 *   2. npm i --no-save playwright-core@1.63.0
 *   3. node scripts/perf-probe.mjs                 # 이 PC의 GPU + 저사양 흉내(CPU 4배 느리게, 소프트웨어 GL)
 *      PERF_PROFILES=gpu PERF_HEADED=1 node scripts/perf-probe.mjs   # 전시 기기에서: 실제 창·실제 화면으로 한 번
 *
 * 재는 것(설계안 6-12 5항·6-23: 기준 기기 최고 단계 60fps 이상, 저사양은 적응 화질이 내려가 조작 유지, 첫 상호작용 5초):
 *   - 첫 화면 조작 가능까지(탐색 시작 → 제목·[시작] 단추) · 무대 준비 표시(scl-stage-ready)
 *   - 제목 회전 무대 6초(처음·끝), 1막 조작 뒤 빛이 번지는 3초, 불씨를 끌고 지도 위를 지나는 2초(공간 미리보기),
 *     위에서 보기 카메라 이동 동안의 프레임 간격(가운데값·95%·20 ms 넘는 비율). v2(「다섯 번의 저녁」) 흐름으로 들어간다
 *   - 조작 → 결과 숫자가 뜰 때까지(계산은 즉시, 표시는 빛을 따른다)
 *   - 긴 작업(50 ms 넘는 메인 스레드 작업) 수·최대, JS 힙, 내려받은 바이트, 적응 화질이 낮춘 픽셀 비율과 단계(data-quality)
 * headless 창의 프레임은 실제 모니터 vsync와 다를 수 있다 — 전시 기기에서는 PERF_HEADED=1로 다시 잰다.
 */
import { writeFileSync, mkdirSync } from 'node:fs'
import { chromium } from 'playwright-core'

const BASE = process.env.QA_BASE_URL ?? 'http://127.0.0.1:5198/?kiosk=0'
const CHANNEL = process.env.QA_BROWSER_CHANNEL ?? 'msedge'
const HEADED = process.env.PERF_HEADED === '1'
const W = Number(process.env.PERF_WIDTH ?? 1920)
const H = Number(process.env.PERF_HEIGHT ?? 1080)
const OUT = new URL('../qa-shots/perf/', import.meta.url)

const PROFILES = {
  gpu: { args: ['--use-angle=d3d11', '--enable-webgl'], cpu: 1, note: '이 PC의 GPU' },
  'gpu-cpu4x': { args: ['--use-angle=d3d11', '--enable-webgl'], cpu: 4, note: '이 PC의 GPU + CPU 4배 느리게(저사양 CPU 흉내)' },
  swiftshader: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-webgl'], cpu: 1, note: '소프트웨어 GL(가장 약한 GPU 하한)' },
  'swiftshader-cpu2x': { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-webgl'], cpu: 2, note: '소프트웨어 GL + CPU 2배 느리게' },
}
const pick = (process.env.PERF_PROFILES ?? Object.keys(PROFILES).join(',')).split(',')

const RECORDER = () => {
  const w = window
  w.__perf = {
    long: [],
    frames(ms) {
      return new Promise((resolve) => {
        const gaps = []
        let last = performance.now()
        const end = last + ms
        const tick = (t) => {
          gaps.push(t - last)
          last = t
          if (t < end) requestAnimationFrame(tick)
          else resolve(gaps)
        }
        requestAnimationFrame(tick)
      })
    },
  }
  try {
    new PerformanceObserver((l) => {
      for (const e of l.getEntries()) w.__perf.long.push(e.duration)
    }).observe({ type: 'longtask', buffered: true })
  } catch {
    /* longtask 미지원 */
  }
}

function stats(gaps) {
  const g = gaps.slice(1).sort((a, b) => a - b)
  if (!g.length) return null
  const q = (p) => g[Math.min(g.length - 1, Math.floor(p * g.length))]
  const mean = g.reduce((a, b) => a + b, 0) / g.length
  return {
    frames: g.length,
    fps: +(1000 / mean).toFixed(1),
    median_ms: +q(0.5).toFixed(1),
    p95_ms: +q(0.95).toFixed(1),
    max_ms: +g[g.length - 1].toFixed(1),
    over20ms_pct: +((g.filter((x) => x > 20).length / g.length) * 100).toFixed(1),
  }
}

const dpr = (page) => page.evaluate(() => {
  const c = document.querySelector('canvas')
  return c ? +(c.width / c.clientWidth).toFixed(2) : null
})
/** 적응 화질 단계(0 = 이 화면의 픽셀 비율 … 마지막 = 나무 절반). 무대가 캔버스 data-quality에 남긴다 */
const qlevel = (page) => page.evaluate(() => {
  const q = document.querySelector('canvas')?.dataset.quality
  return q === undefined ? null : Number(q)
})

/** v2: 제목 → [시작] → 서막 건너뛰기 → 1막(지소 칩이 조작 가능할 때까지) */
async function toPlay(page) {
  await page.locator('.v2-title-actions .btn-primary').click()
  await page.waitForSelector('.v2-hud-card .link-button')
  await page.locator('.v2-hud-card .link-button').click()
  await page.waitForSelector('.v2-chips .chip-wrap.is-live')
  await page.waitForTimeout(1500)
}

async function probe(name) {
  const p = PROFILES[name]
  const browser = await chromium.launch({ channel: CHANNEL, headless: !HEADED, args: p.args })
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 })
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  await page.addInitScript(RECORDER)
  if (p.cpu > 1) {
    const cdp = await ctx.newCDPSession(page)
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: p.cpu })
  }
  const t0 = Date.now()
  await page.goto(BASE)
  await page.locator('.v2-title-actions .btn-primary').waitFor({ timeout: 60000 })
  const firstInteractiveMs = Date.now() - t0
  const load = await page.evaluate(() => {
    const ready = performance.getEntriesByName('scl-stage-ready')[0]
    const res = performance.getEntriesByType('resource')
    const nav = performance.getEntriesByType('navigation')[0]
    const bytes = res.reduce((a, r) => a + (r.encodedBodySize || 0), 0) + (nav?.encodedBodySize ?? 0)
    const gl = document.createElement('canvas').getContext('webgl2')
    const dbg = gl?.getExtension('WEBGL_debug_renderer_info')
    return {
      stage_ready_ms: ready ? Math.round(ready.startTime) : null,
      dom_content_loaded_ms: nav ? Math.round(nav.domContentLoadedEventEnd) : null,
      downloaded_kb: Math.round(bytes / 1024),
      renderer: dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl ? 'webgl2' : 'no webgl2',
    }
  })
  const dpr0 = await dpr(page)
  const q0 = await qlevel(page)
  // 제목 화면은 계속 그린다(회전 무대). 적응 화질은 느린 프레임 90개를 모아야 한 칸 내려가므로 20초를 재고 앞·뒤 6초를 나눠 본다.
  const s0gaps = await page.evaluate(() => window.__perf.frames(20000))
  const cut = (from, to) => {
    let t = 0
    return s0gaps.filter((g) => ((t += g), t >= from && t < to))
  }
  const s0 = stats(cut(0, 6000))
  const s0late = stats(cut(14000, 20000))
  const dprS0 = await dpr(page)
  const qS0 = await qlevel(page)

  await toPlay(page)
  const longBefore = await page.evaluate(() => window.__perf.long.length)
  // 조작 순간부터 3초: 빛이 번지는 동안의 프레임(기록을 먼저 켜고 누른다)
  await page.evaluate(() => (window.__perf.playGaps = window.__perf.frames(3000)))
  // 1막은 남은 불빛이 0이라 의당 칩에서 하루를 던다(키보드 −): 칩 위 결과 표지가 뜰 때까지
  const ta = Date.now()
  await page.locator('.v2-chips .chip-wrap[data-j="5"]').focus()
  await page.keyboard.press('-')
  await page.waitForSelector('.v2-chips .chip-wrap[data-j="5"] .marker-pop', { timeout: 10000 })
  const resultShownMs = Date.now() - ta
  const play = stats(await page.evaluate(() => window.__perf.playGaps))
  // 트레이의 불씨를 끌고 지도 위를 2초 동안 지나가는 동안(공간 미리보기: 도로망 빛 + 마을 윤곽)
  const tray = await page.locator('.tray-tokens').boundingBox()
  const vw = W
  await page.mouse.move(tray.x + tray.width / 2, tray.y + tray.height / 2)
  await page.mouse.down()
  await page.evaluate(() => (window.__perf.dragGaps = window.__perf.frames(2000)))
  for (let k = 1; k <= 40; k++) {
    await page.mouse.move(tray.x + ((vw * 0.75 - tray.x) * k) / 40, tray.y - (tray.y - H * 0.3) * (k / 40))
    await page.waitForTimeout(45)
  }
  const drag = stats(await page.evaluate(() => window.__perf.dragGaps))
  await page.mouse.move(tray.x + tray.width / 2, tray.y + tray.height / 2)
  await page.mouse.up()
  // 위에서 보기(상단 막대의 첫 aria-pressed 단추): 카메라가 옮겨 가는 동안
  const topBtn = page.locator('.v2-topbar-right .toggle[aria-pressed]').first()
  await topBtn.click()
  const top = stats(await page.evaluate(() => window.__perf.frames(1500)))
  await topBtn.click()
  await page.waitForTimeout(800)
  const tail = await page.evaluate((n) => {
    const l = window.__perf.long
    const heap = performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null
    return { longtasks_total: l.length, longtasks_in_play: l.length - n, longtask_max_ms: l.length ? Math.round(Math.max(...l)) : 0, js_heap_mb: heap }
  }, longBefore)
  const dprEnd = await dpr(page)
  const qEnd = await qlevel(page)
  await page.screenshot({ path: new URL(`${name}-act1.png`, OUT).pathname.replace(/^\/([A-Za-z]:)/, '$1') })
  await browser.close()
  return {
    profile: name,
    note: p.note,
    viewport: `${W}x${H}`,
    headed: HEADED,
    first_interactive_ms: firstInteractiveMs,
    ...load,
    s0_rotating_first6s: s0,
    s0_rotating_last6s: s0late,
    act1_after_op: play,
    act1_dragging: drag,
    act1_to_top_view: top,
    click_to_result_ms: resultShownMs,
    pixel_ratio: { start: dpr0, after_s0: dprS0, end: dprEnd },
    quality_level: { start: q0, after_s0: qS0, end: qEnd },
    ...tail,
    errors: errors.slice(0, 5),
  }
}

mkdirSync(OUT, { recursive: true })
const out = []
for (const name of pick) {
  const r = await probe(name)
  out.push(r)
  console.log(JSON.stringify(r))
}
writeFileSync(new URL('perf.json', OUT), JSON.stringify(out, null, 1))
