/**
 * Shrinking City Lab 브라우저 QA — 실제 앱을 실제 브라우저(Edge)로 처음부터 끝까지 한 판 돌린다.
 *
 * 무엇을 보나: S0 → S1(3장) → S2(3단계) → S3 → S4(키보드로 15일 배분) → S5 → S8
 *   → 미션 2(S3·S4·S5, 목표 경계 미달/달성, 10·20분에서도 15분 판정, 다시 배분) → 미션 3(같은 검사)
 *   → S6 세 개의 공주(세 결과·15일 분해·크게 보기·돌아오기), 건너뛰기만 한 판(참고 배분 칩), 콘솔 오류,
 *   KPI가 조작마다 바뀌는지, 풀 제한(0~5·총량), 확정 버튼 활성 조건, 1024·1440 폭 레이아웃 넘침.
 *   DOM 기하(qa-geometry.mjs): HUD 판과 세계 라벨 겹침, 화면 가장자리에서 잘린 세계 라벨, 판 안 가로 잘림.
 *   v0.4(설계안 6-16): 지표가 빛을 따라 오르는지(조작 직후엔 이전 값, 빛이 다 닿으면 새 값), 라이브 문장은 즉시,
 *   불씨·소식 한 줄, 도크 서→동 순서, 기준일 칩 상시 표시, 소리 끄기(버튼·저장), 무대 성능 창(개발 서버에서만).
 *   소리(개발 서버에서만): 첫 입력 전 무음, 오프라인 렌더로 최고 레벨 상한·빨리 누르기·앞 조작의 남은 음 거두기, 끈 채 시작하면 무예약.
 *   v0.5(설계안 6-17 「세계가 먼저」): 지소 말풍선으로 놓기·빼기(키보드·클릭·− 손잡이), 놓기 전 미리보기 숫자 = 놓은 뒤 결과,
 *   되돌리기(↶, 미리보기 포함), 위에서 보기(같은 원근 세계), 막힌 조작 피드백, 결산 감상(건너뛰기)·세계 위 결과 글·잃은 마을 표지,
 *   S6 세계 탭(미션 고르기 · 6개 지표 한 표) ↔ 세 배분 나란히 보기.
 *   6-2(2026-10-15 마우스): 왼쪽 끌기 = 평행 이동, 오른쪽 끌기 = 돌리기(브라우저 메뉴 없음), 지소 위에서 끌고 놓아도 배치되지 않음.
 *   6-22(2026-10-18): R = 처음 시점, ? 또는 [조작법] = 조작법 판(Esc로 닫으면 포커스가 연 자리로), 지역 카드·결과 자세히를 닫으면 포커스 복귀,
 *     위에서 보기 단추 이름은 상태와 상관없이 하나(aria-pressed).
 *   6-21(2026-10-18 W A S D): 화면 방향 평행 이동(돌린 뒤에도), 놓으면 섬, 대각선 속도, 경계, 배분·포커스 그대로, 대화상자·감상 중에는 안 움직임.
 *   6-20: S5 결과 글 읽는 순서(판정 → 미션 지표 → 얻은 것·잃은 것 → 6개 지표), S6 갈래 줄을 누르면 그 마을들을 지도에서 강조.
 *   6-19(S6 겹쳐 보기): 탭 넷(겹쳐 보기 기본), 갈래 넷의 합 = 161곳·전체 주민, 보건지소별 진료일 표 = 세 배분, 세 칸 기호·청록 집 = 갈래.
 *   6-25(마을 받침 없앰): 소개 화면엔 창이 없고, 빛이 다 닿은 뒤 161곳 모두 창 단계 = tierOf(A_i)(10·15·20분, 개발 서버에서만).
 *   목표 경계 배분은 파이썬 전처리가 만든 golden.json(boundary_*)에서 읽는다.
 * 무엇을 못 보나: 사람의 이해도·시각 품질 판단(스크린샷을 사람이 본다), 저사양 실제 기기(통합 GPU)의 성능.
 *
 * 실행
 *   1. cd app && npx vite --port 5199 --strictPort --host 127.0.0.1
 *   2. npm i --no-save playwright-core@1.63.0     (프로젝트 의존성에 넣지 않는다)
 *   3. npm run qa:browser                          (QA_BASE_URL, QA_BROWSER_CHANNEL, QA_STAGES 환경변수)
 *   결과: qa-shots/*.png, qa-shots/report.json { meta: 커밋·주소·브라우저·시각, results } (.gitignore)
 *   종료 코드: FAIL이 하나라도 있으면 1. 예외로 멈춘 묶음은 FAIL「실행 중단」과 fail-<묶음>.png를 남기고 다음 묶음을 돈다.
 *   화면 크기마다 새 브라우저·새 컨텍스트라 localStorage는 실제 프로필과 섞이지 않는다.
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

const golden = JSON.parse(readFileSync(new URL('../public/data/golden.json', import.meta.url), 'utf-8'))
const boundary = (name) => golden.cases.find((c) => c.name === name && c.threshold_min === 15).x

const results = []
/** 재현 조건: 같은 커밋·주소·브라우저로 다시 돌리면 같은 순서로 같은 입력을 넣는다(시드·시계 외 무작위 없음) */
const meta = { startedAt: new Date().toISOString(), base: BASE, channel: CHANNEL, browser: null, playwright: null, commit: null }
try {
  meta.playwright = JSON.parse(readFileSync(new URL('../node_modules/playwright-core/package.json', import.meta.url), 'utf-8')).version
  meta.commit = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf-8' }).trim()
} catch {}
/** 지금 조작 중인 페이지. 예외로 멈추면 그 화면을 남긴다 */
let current = null
const pass = (name, detail = '') => results.push({ status: 'PASS', name, detail })
const fail = (name, detail = '') => results.push({ status: 'FAIL', name, detail })
const check = (cond, name, detail = '') => (cond ? pass(name, detail) : fail(name, detail))

async function shot(page, name) {
  await page.waitForTimeout(350)
  await page.screenshot({ path: new URL(`${name}.png`, OUT).pathname.replace(/^\/([A-Za-z]:)/, '$1') })
}

async function kpiText(page) {
  return page.locator('.kpi-grid').innerText()
}

async function gameState(page) {
  return JSON.parse(await page.getByTestId('game-state').textContent())
}

/** 빛이 다 닿을 때까지(무대·지표 표시가 조작 결과에 도착할 때까지) 기다린다. 계산은 이미 끝나 있다. */
async function settle(page) {
  await page.waitForFunction(() => performance.now() > Number(document.querySelector('[data-testid="light-until"]')?.textContent ?? 0) + 80, null, {
    timeout: 6000,
  })
}

/**
 * 마을 창 단계(설계안 6-16·6-25): 빛이 다 닿은 뒤 161곳 모두 창 단계 = tierOf(A_i)인지(개발 서버의 무대 검사 창).
 * intro = 소개 화면이면 161곳 모두 중립(창 없음)이어야 한다. 2026-10-18까지는 같은 자리에서 마을 받침 단계를 함께 봤다.
 */
async function windowCheck(page, label, intro = false) {
  await page.waitForTimeout(450) // 창이 바뀌는 230 ms + 마을 안 깨어나는 순서 150 ms
  const g = await page.evaluate(() => (window.__sclStage?.windowCheck ? window.__sclStage.windowCheck() : null))
  if (!g) return
  if (intro) check(g.neutral === 161 && g.mismatch === 0, `${label}: 소개 화면에는 창이 없다(161곳 중립)`, JSON.stringify(g))
  else check(g.mismatch === 0 && g.counts[0] + g.counts[1] + g.counts[2] === 161, `${label}: 창 단계 = tierOf(A_i), 161곳`, JSON.stringify(g))
}

/** 카메라 상태(개발 서버의 무대 검사 창, 읽기만) */
const cam = (page) => page.evaluate(() => (window.__sclStage?.camera ? window.__sclStage.camera() : null))

/**
 * 지도 마우스(설계안 6-2, 2026-10-15): 왼쪽 끌기 = 평행 이동, 오른쪽 끌기 = 돌리기·기울이기. 지소 건물 위에서 눌러 끌고 놓아도
 * 진료일이 놓이지 않는다(클릭과 끌기는 5 px로 가른다). 오른쪽 끌기에서 브라우저 메뉴가 뜨지 않는다(기본 동작 막힘).
 */
async function mouseChecks(page, tag) {
  const c0 = await cam(page)
  if (!c0) return
  const pool0 = await page.getByTestId('pool-remaining').textContent()
  // 지소(계룡) 건물: 말풍선 줄기 끝 바로 아래
  const stem = await page.locator('.marker[data-j="3"] .mk-stem').boundingBox()
  const px = stem.x + stem.width / 2
  const py = stem.y + stem.height + 10
  await page.mouse.move(px, py)
  await page.mouse.down()
  for (let k = 1; k <= 8; k++) await page.mouse.move(px + k * 12, py + k * 5)
  await page.mouse.up()
  await page.waitForTimeout(400)
  const c1 = await cam(page)
  const pool1 = await page.getByTestId('pool-remaining').textContent()
  const moved = Math.hypot(c1.target[0] - c0.target[0], c1.target[2] - c0.target[2])
  check(moved > 0.2 && Math.abs(c1.azimuth - c0.azimuth) < 0.005 && Math.abs(c1.polar - c0.polar) < 0.005, `${tag} 마우스: 왼쪽 끌기 = 평행 이동(방위·앙각 그대로)`, JSON.stringify({ moved: +moved.toFixed(2), c0, c1 }))
  check(pool1 === pool0, `${tag} 마우스: 지소 위에서 끌고 놓아도 진료일이 놓이지 않는다`, `${pool0} → ${pool1}`)
  await page.evaluate(() => {
    window.__ctx = []
    window.addEventListener('contextmenu', (e) => window.__ctx.push(e.defaultPrevented))
  })
  const cx = (await page.viewportSize()).width * 0.62
  const cy = (await page.viewportSize()).height * 0.55
  await page.mouse.move(cx, cy)
  await page.mouse.down({ button: 'right' })
  for (let k = 1; k <= 8; k++) await page.mouse.move(cx + k * 14, cy - k * 4)
  await page.mouse.up({ button: 'right' })
  await page.waitForTimeout(400)
  const c2 = await cam(page)
  const ctx = await page.evaluate(() => window.__ctx)
  const still = Math.hypot(c2.target[0] - c1.target[0], c2.target[2] - c1.target[2])
  check(Math.abs(c2.azimuth - c1.azimuth) > 0.05 && still < 0.01, `${tag} 마우스: 오른쪽 끌기 = 돌리기(초점 그대로)`, JSON.stringify({ c1, c2 }))
  check(ctx.every(Boolean), `${tag} 마우스: 오른쪽 끌기에 브라우저 메뉴가 뜨지 않는다(기본 동작 막힘)`, JSON.stringify(ctx))
  check((await page.getByTestId('pool-remaining').textContent()) === pool0, `${tag} 마우스: 오른쪽 끌기 뒤에도 배분 그대로`)
  // 휠 = 확대(거리가 준다), 범위 제한 안
  await page.mouse.move(cx, cy)
  await page.mouse.wheel(0, -240)
  await page.waitForTimeout(500)
  const c3 = await cam(page)
  check(c3.distance < c2.distance, `${tag} 마우스: 휠 = 확대·축소`, `${c2.distance} → ${c3.distance}`)
}

/** 키(KeyboardEvent.code)들을 함께 ms 동안 누르고 있다가 놓는다 */
async function holdKeys(page, keys, ms) {
  for (const k of keys) await page.keyboard.down(k)
  await page.waitForTimeout(ms)
  for (const k of keys) await page.keyboard.up(k)
}

/** 땅 위 초점의 이동(x, z) */
const panOf = (a, b) => [b.target[0] - a.target[0], b.target[2] - a.target[2]]
const sameView = (a, b) => Math.abs(a.azimuth - b.azimuth) < 0.005 && Math.abs(a.polar - b.polar) < 0.005 && Math.abs(a.distance - b.distance) < 0.01

/**
 * 지도 W A S D(설계안 6-21): 말풍선에 포커스가 있어도 D = 화면 오른쪽, W = 화면 안쪽(지금 방위 기준), 방위·앙각·거리는 그대로,
 * 놓으면 선다(움직임 줄이기면 바로), 대각선이 한 방향보다 빠르지 않다, 경계 밖으로 나가지 않는다, 배분·화면·포커스는 그대로.
 */
async function keyChecks(page, tag, reduced) {
  const c0 = await cam(page)
  if (!c0) return
  const labels = () => page.locator('.fac-row').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')))
  const pool0 = await page.getByTestId('pool-remaining').textContent()
  const st0 = await gameState(page)
  const lab0 = await labels()
  await row(page, 3).focus()
  const az = c0.azimuth
  const right = [Math.cos(az), -Math.sin(az)]
  const fwd = [-Math.sin(az), -Math.cos(az)]
  const along = (d, u) => (d[0] * u[0] + d[1] * u[1]) / Math.max(1e-9, Math.hypot(d[0], d[1]))
  await holdKeys(page, ['KeyD'], 500)
  await page.waitForTimeout(reduced ? 60 : 450)
  const c1 = await cam(page)
  await page.waitForTimeout(300)
  const c1b = await cam(page)
  const dD = panOf(c0, c1)
  const lenD = Math.hypot(...dD)
  check(lenD > 0.5 && along(dD, right) > 0.98 && sameView(c0, c1), `${tag} W A S D: D = 화면 오른쪽 평행 이동(방위·앙각·거리 그대로)`, JSON.stringify({ moved: +lenD.toFixed(2), along: +along(dD, right).toFixed(3), c0, c1 }))
  check(Math.hypot(...panOf(c1, c1b)) < 1e-3, `${tag} W A S D: 놓으면 선다${reduced ? '(움직임 줄이기: 바로)' : '(0.45초 안)'}`, JSON.stringify({ c1: c1.target, c1b: c1b.target }))
  await holdKeys(page, ['KeyW'], 500)
  await page.waitForTimeout(450)
  const c2 = await cam(page)
  const dW = panOf(c1b, c2)
  check(along(dW, fwd) > 0.98 && sameView(c0, c2), `${tag} W A S D: W = 화면 안쪽(지금 방위 기준)`, JSON.stringify({ along: +along(dW, fwd).toFixed(3), c2 }))
  // 대각선은 온 길(D·W)을 거슬러 S+A로: 경계에 닿지 않는 쪽이다
  await holdKeys(page, ['KeyS', 'KeyA'], 500)
  await page.waitForTimeout(450)
  const c3 = await cam(page)
  const dSA = panOf(c2, c3)
  const lenSA = Math.hypot(...dSA)
  const diag = [-(right[0] + fwd[0]) / Math.SQRT2, -(right[1] + fwd[1]) / Math.SQRT2]
  check(lenSA / lenD < 1.15 && lenSA / lenD > 0.8 && along(dSA, diag) > 0.98, `${tag} W A S D: 대각선(S+A)은 한 방향보다 빠르지 않다`, `D ${lenD.toFixed(2)} · S+A ${lenSA.toFixed(2)} · 방향 ${along(dSA, diag).toFixed(3)}`)
  // A를 오래 눌러 경계에서 멈추는지
  await holdKeys(page, ['KeyA'], 5000)
  await page.waitForTimeout(450)
  const c4 = await cam(page)
  await holdKeys(page, ['KeyA'], 800)
  await page.waitForTimeout(450)
  const c5 = await cam(page)
  check(Math.hypot(...panOf(c4, c5)) < 0.05 && sameView(c0, c5), `${tag} W A S D: 이동 범위 경계에서 멈춘다`, JSON.stringify({ c4: c4.target, c5: c5.target }))
  const st1 = await gameState(page)
  check(
    (await page.getByTestId('pool-remaining').textContent()) === pool0 && same(await labels(), lab0) && same(st0, st1),
    `${tag} W A S D: 말풍선에 포커스가 있어도 배분·화면은 그대로`,
    `${pool0} · ${st1.screen}`,
  )
  const act = await page.evaluate(() => `${document.activeElement?.tagName}.${document.activeElement?.className} j=${document.activeElement?.getAttribute('data-j')}`)
  check(act.endsWith('j=3'), `${tag} W A S D: 말풍선이 화면 밖으로 나가도 포커스는 그 말풍선에 남는다`, act)
}

/**
 * R = 처음 시점, ? = 조작법(설계안 6-22). 말풍선에 포커스가 있어도 R은 배분을 바꾸지 않고, ?로 연 조작법은 Esc로 닫으면
 * 포커스가 그 말풍선으로 돌아온다. [조작법] 단추로도 연다(aria-expanded).
 */
async function viewKeyChecks(page, tag) {
  const c0 = await cam(page)
  const pool0 = await page.getByTestId('pool-remaining').textContent()
  await row(page, 0).focus()
  if (c0) {
    await holdKeys(page, ['KeyD'], 400)
    await page.waitForTimeout(450)
    const moved = await cam(page)
    await page.keyboard.press('KeyR')
    await page.waitForTimeout(800)
    const back = await cam(page)
    const d = Math.hypot(back.target[0] - c0.target[0], back.target[2] - c0.target[2])
    check(Math.hypot(...panOf(c0, moved)) > 0.5 && d < 0.01 && sameView(c0, back), `${tag} R: 처음 시점으로 돌아온다`, JSON.stringify({ c0: c0.target, moved: moved.target, back: back.target }))
  }
  await page.keyboard.press('Shift+Slash')
  await page.waitForSelector('#controls-help')
  const help = await page.locator('#controls-help').innerText()
  const onTitle = await page.evaluate(() => document.activeElement?.closest('#controls-help') !== null && document.activeElement?.tagName === 'H3')
  check(help.includes('W A S D') && help.includes('처음 시점으로') && help.includes('Ctrl Z') && onTitle, `${tag} ?: 조작법이 열리고 제목으로 포커스(지도·진료일·그 밖)`, help.replace(/\n/g, ' | '))
  if (tag.startsWith('1440')) await shot(page, `${tag}-s4-help`)
  await layoutGeometry(page, `${tag} S4 조작법`, check)
  await page.keyboard.press('Escape')
  const after = await page.evaluate(() => ({ open: !!document.getElementById('controls-help'), j: document.activeElement?.getAttribute('data-j') }))
  check(!after.open && after.j === '0', `${tag} ?: Esc로 닫으면 포커스가 연 자리(말풍선)로 돌아온다`, JSON.stringify(after))
  // 글이 「조작법 ↔ 조작법 닫기」로 바뀌는 펼침 단추라 이름 대신 자리로 찾는다
  const hb = page.locator('.help-toggle')
  check((await hb.innerText()).trim() === '조작법' && (await hb.getAttribute('aria-expanded')) === 'false', `${tag} [조작법] 단추(닫힘)`)
  await hb.click()
  check((await hb.getAttribute('aria-expanded')) === 'true' && (await page.locator('#controls-help').count()) === 1, `${tag} [조작법] 단추로도 연다`)
  await page.getByRole('button', { name: '조작법 닫기' }).click()
  check((await page.locator('#controls-help').count()) === 0 && (await page.getByTestId('pool-remaining').textContent()) === pool0, `${tag} R·?: 배분은 그대로`, pool0)
}

/** 시나리오 순서 j의 지소 카드(도크는 서쪽→동쪽이라 화면 순서와 다르다) */
const row = (page, j) => page.locator(`.fac-row[data-j="${j}"]`)

/** 키보드로 지소 행을 골라 배분을 from → to로 바꾼다(빼기 먼저, 풀을 비운 뒤 더하기). */
async function setAlloc(page, from, to) {
  for (const phase of ['-', '+']) {
    for (let j = 0; j < to.length; j++) {
      const d = to[j] - from[j]
      const n = phase === '-' ? Math.max(0, -d) : Math.max(0, d)
      if (n === 0) continue
      await row(page, j).focus()
      for (let k = 0; k < n; k++) await page.keyboard.press(phase)
    }
  }
  await settle(page)
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)

/** 확정 뒤: 감상(HUD 없이 섬을 돈다)을 건너뛰고 세계 위 결과 글을 기다린다 */
async function toSummary(page) {
  const skip = page.locator('.appreciate-skip')
  if (await skip.count()) await skip.click()
  await page.waitForSelector('.world-result')
  await page.waitForTimeout(700) // 카메라가 결과 시점으로 옮겨 가는 600ms(스크린샷·기하 검사는 멈춘 화면에서)
}

async function openDetails(page) {
  await page.getByRole('button', { name: '결과 자세히 · 배분 지형도' }).click()
  await page.waitForSelector('.panel .verdict')
}

async function closeDetails(page) {
  await page.locator('.panel').getByRole('button', { name: '결과 자세히 닫기' }).click()
  await page.waitForSelector('.world-result')
}
const BANNED = ['최적', '최선', '추천', '정답', '가장 좋은 배분', '1등', '점수', '순위', '늘려야', '이동시간']

/** S6 세 개의 공주: 세 결과 · 15일 분해 · 금지어 없음 · hover · 크게 보기(키보드) · 돌아오기 */
async function finaleChecks(page, tag, full, allocs) {
  await page.waitForSelector('#s6-title')
  // 첫 화면 = 세 배분 나란히 보기(2026-11-04 사용자 결정, 설계안 6-28). 겹쳐 보기·미션별 보기는 [지도에서 보기]로 간다
  await page.waitForSelector('.finale-board')
  check((await page.locator('.finale-col').count()) === 3 && (await page.getByRole('tab').count()) === 0, `${tag} S6: 첫 화면은 세 배분 나란히 보기(지도 세 장)`)
  await page.getByRole('button', { name: '지도에서 보기' }).click()
  await page.waitForSelector('.wf-tabs')
  await page.waitForTimeout(600)
  await windowCheck(page, `${tag} S6 세계`)
  // 겹쳐 보기(설계안 6-19)부터: 탭 넷, 갈래 넷의 합 = 161곳 · 전체 주민, 보건지소별 진료일 = 세 배분, 무대 표시 = 갈래, ▲▼ 없음
  const tabs = page.getByRole('tab')
  check((await tabs.count()) === 4 && (await tabs.nth(0).getAttribute('aria-selected')) === 'true' && (await tabs.nth(0).innerText()).includes('겹쳐 보기'), `${tag} S6 세계: 탭 넷(겹쳐 보기 + 미션 셋), 겹쳐 보기부터`)
  const ovN = await page.locator('.wf-ov-cats .wf-ov-n').allInnerTexts()
  const ovTotal = await page.locator('.wf-ov-total').innerText()
  check(ovN.length === 4 && ovN.map((t) => Number(t.replace('곳', ''))).reduce((a, b) => a + b, 0) === 161 && ovTotal.includes('합계 161곳 · 40,204명'), `${tag} S6 겹쳐 보기: 갈래 넷의 합 = 161곳 · 40,204명`, `${ovN.join(' · ')} | ${ovTotal}`)
  const ovAlloc = await page.locator('.wf-ov-alloc tbody tr').evaluateAll((trs) => trs.map((tr) => [...tr.querySelectorAll('td')].map((td) => (td.textContent === '·' ? 0 : Number(td.textContent)))))
  const westEast = [0, 9, 8, 2, 7, 1, 6, 5, 3, 4]
  check(same(ovAlloc, allocs.map((a) => westEast.map((j) => a[j]))), `${tag} S6 겹쳐 보기: 보건지소별 진료일 표 = 세 배분(서→동)`, JSON.stringify(ovAlloc))
  const ovc = await page.evaluate(() => (window.__sclStage?.overlapCheck ? window.__sclStage.overlapCheck() : null))
  if (ovc) check(ovc.mismatch === 0 && ovc.marks === Number(ovN[1].replace('곳', '')) && same(ovc.counts, ovN.map((t) => Number(t.replace('곳', '')))), `${tag} S6 겹쳐 보기: 무대의 세 칸 기호·청록 집 = 판의 갈래`, JSON.stringify(ovc))
  check((await page.locator('.marker .mk-slots').count()) === 0 && !(await page.locator('.wf-base').isVisible()), `${tag} S6 겹쳐 보기: 말풍선은 이름만 · 증감 기준 없음(자리만)`)
  await windowCheck(page, `${tag} S6 겹쳐 보기(가장 낮은 단계)`)
  // 갈래 줄 = 지도 강조(설계안 6-20·6-25): 누르면 그 갈래의 마을 집이 청록으로 서고, 다시 누르면 끈다
  const splitRow = page.locator('.wf-ov-cat').nth(1)
  if (!(await splitRow.isDisabled())) {
    await splitRow.click()
    await page.waitForTimeout(200)
    const on = await page.evaluate(() => (window.__sclStage?.overlapCheck ? window.__sclStage.overlapCheck() : null))
    const pressed = await splitRow.getAttribute('aria-pressed')
    if (on) check(pressed === 'true' && on.focus === 1 && on.focused === on.counts[1] && on.mismatch === 0, `${tag} S6 겹쳐 보기: 「갈림」 줄을 누르면 그 마을들이 지도에서 청록 집(수 일치)`, JSON.stringify(on))
    if (full) await shot(page, `${tag}-s6-overlap-focus`)
    await splitRow.click()
    await page.mouse.move(8, 8)
    await page.waitForTimeout(200)
    const off = await page.evaluate(() => (window.__sclStage?.overlapCheck ? window.__sclStage.overlapCheck() : null))
    if (off) check((await splitRow.getAttribute('aria-pressed')) === 'false' && off.focused === 0, `${tag} S6 겹쳐 보기: 다시 누르면 강조를 끈다`, JSON.stringify(off))
  }
  await page.getByRole('button', { name: '6개 지표 표' }).click()
  check((await page.locator('.wf-kpis tbody:not(.wf-change) tr').count()) === 6, `${tag} S6 겹쳐 보기: [6개 지표 표]를 누르면 6×3 표가 열린다`)
  if (full) await shot(page, `${tag}-s6-overlap`)
  // 같은 세계 위에서 미션을 고른다(설계안 6-17): 6개 지표 한 표 · 고정 문장
  await tabs.nth(1).click()
  await page.waitForTimeout(300)
  check((await tabs.nth(1).getAttribute('aria-selected')) === 'true' && (await page.locator('.wf-base').isVisible()), `${tag} S6 세계: 미션 1 탭 = 미션 하나 보기(증감 기준)`)
  const wf = await page.locator('.wf-table').innerText()
  check((await page.locator('.wf-kpis tbody:not(.wf-change) tr').count()) === 6 && (await page.locator('.wf-kpis td.is-goal').count()) === 3, `${tag} S6 세계: 6개 지표 × 세 배분, 목표 칸 셋`)
  check(wf.includes('실제 10일 + 가정 5일 = 15일 기준') && /진료가 닿지 않는 마을은 \d+ · \d+ · \d+곳이에요/.test(wf), `${tag} S6 세계: 15일 분해 · 고정 문장`)
  const worldText = (await page.locator('.wf-top').innerText()) + wf + (await page.locator('.wf-end').innerText())
  const badW = BANNED.filter((w) => worldText.includes(w))
  check(badW.length === 0, `${tag} S6 세계: 순위·점수·정답·추천 표현 없음`, badW.join(','))
  const m1Marks = await page.locator('.marker').evaluateAll((els) => els.map((e) => [Number(e.getAttribute('data-j')), e.querySelectorAll('.mk-slot.on').length]))
  const m1Days = Object.fromEntries(m1Marks)
  check(allocs[0].every((v, j) => m1Days[j] === Math.floor(v)), `${tag} S6 세계: 말풍선 칸 = 미션 1 확정 배분`, JSON.stringify(m1Marks))
  await tabs.nth(2).click()
  await page.waitForTimeout(300)
  const m2Days = Object.fromEntries(await page.locator('.marker').evaluateAll((els) => els.map((e) => [Number(e.getAttribute('data-j')), e.querySelectorAll('.mk-slot.on').length])))
  check(allocs[1].every((v, j) => m2Days[j] === Math.floor(v)), `${tag} S6 세계: 미션 2 탭 → 말풍선 칸 = 미션 2 배분`)
  if (full) await shot(page, `${tag}-s6-world`)
  await noHorizontalOverflow(page, `${tag} S6 세계`)
  check(await page.getByRole('radio', { name: '10분' }).isDisabled(), `${tag} S6: 기준 스위치 잠김(15분 결과)`)
  await page.getByRole('button', { name: '세 배분 나란히 보기' }).click()
  await page.waitForSelector('.finale-board')
  await page.waitForTimeout(400)
  const board = await page.locator('.finale-board').innerText()
  const panel = await page.locator('.panel').innerText()
  check((await page.locator('.finale-col').count()) === 3 && (await page.locator('.finale-col svg.minimap').count()) === 3, `${tag} S6: 세 배분 · 위에서 본 지도 세 장`)
  const chips = await page.locator('.finale-col .finale-chip').allInnerTexts()
  check(chips.length === 3 && chips.every((c) => /^(달성|미달) · 상위 \d+%$/.test(c)), `${tag} S6: 세 열 모두 플레이한 결과`, chips.join(' | '))
  const strips = await page.locator('.alloc-strip').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')))
  const nums = strips.map((s) => [...s.matchAll(/ (\d)(?:,|$)/g)].map((x) => Number(x[1])))
  // 막대는 서→동(겹쳐 보기 표·말풍선과 같은 순서, 2026-11-04)
  const WE = [0, 9, 8, 2, 7, 1, 6, 5, 3, 4]
  check(same(nums, allocs.map((a) => WE.map((j) => a[j]))), `${tag} S6: 각 열 배분 = 그 미션 확정 배분(서→동)`, JSON.stringify(nums))
  check(board.includes('세 배분 모두 같은 주 15일을 나눴어요') && board.includes('실제 10일 + 가정 5일 = 15일 기준'), `${tag} S6: 같은 15일 · 분해 문장(무대)`)
  check(panel.includes('주 15일 = 실제 10일 + 가정 5일') && panel.includes('지금 실제로 운영하는 주 10일과는 다른 가상 배분'), `${tag} S6: 15일 분해 · 현재 실제와 구분(패널)`)
  check((await page.locator('.panel .badge-REAL_DATA, .panel .badge-DERIVED, .panel .badge-SIMULATION_ASSUMPTION').count()) >= 3, `${tag} S6: 실제 자료·계산값·게임 가정 배지`)
  check(/진료가 닿지 않는 마을은 \d+ · \d+ · \d+곳이에요/.test(panel) && panel.includes('같은 15일이라도 어느 지표를 끝까지 높이느냐에 따라 배분이 달라져요'), `${tag} S6: 데이터 문장 · 마지막 문장`)
  const goals = await page.locator('.finale-col .finale-fact.is-goal dt').allInnerTexts()
  check(goals.length === 3 && goals[0].includes('평균 진료일') && goals[1].includes('가장 불리한 읍·면') && goals[2].includes('주 3일 이상'), `${tag} S6: 열마다 자기 목표만 표시`, goals.join(' | '))
  const bad = BANNED.filter((w) => (board + panel).includes(w))
  check(bad.length === 0, `${tag} S6: 순위·점수·정답·추천 표현 없음`, bad.join(','))
  await noHorizontalOverflow(page, `${tag} S6`)
  if (full) await shot(page, `${tag}-s6-three`)
  await page.locator('.finale-col').nth(0).hover()
  // hover한 열은 테두리로 강조하고, 다른 열은 흐리지 않는다(비교 대상을 가리지 않게, 2026-11-04)
  check((await page.locator('.finale-col.is-hover').count()) === 1 && (await page.locator('.finale-col.is-dim').count()) === 0 && (await page.locator('.finale-table th.is-hover').count()) >= 1, `${tag} S6: hover한 열 강조(다른 열은 흐리지 않음, 표 열도 강조)`)
  if (full) {
    await page.locator('.panel').evaluate((el) => el.scrollTo(0, el.scrollHeight))
    await shot(page, `${tag}-s6-panel-end`)
    await page.locator('.panel').evaluate((el) => el.scrollTo(0, 0))
  }
  // 크게 보기(키보드) → 같은 세계의 그 미션 탭 + 증감 기준
  await page.getByRole('button', { name: '가장 불리한 읍·면을 끌어올려라 배분을 지도에서 크게 보기' }).focus()
  await page.keyboard.press('Enter')
  await page.waitForSelector('.wf-top')
  const top = await page.locator('.wf-top').innerText()
  check(
    (await page.locator('.finale-board').count()) === 0 && top.includes('2 · 가장 불리한 읍·면을 끌어올려라') && (await page.getByRole('tab', { selected: true }).innerText()).includes('가장 불리한') && (await page.locator('.legend').count()) === 1,
    `${tag} S6: 크게 보기 = 세계의 미션 2 탭(범례 · 증감)`,
  )
  await page.getByRole('radio', { name: '미션 1 (15일)' }).click()
  check((await page.getByRole('radio', { name: '미션 1 (15일)' }).getAttribute('aria-checked')) === 'true' && (await page.getByRole('radio', { name: '미션 2 (15일)' }).count()) === 0, `${tag} S6: 증감 기준을 다른 미션으로(자기 자신은 없음)`)
  if (full) await shot(page, `${tag}-s6-focus`)
  await page.getByRole('button', { name: '세 배분 나란히 보기' }).click()
  await page.waitForSelector('.finale-board')
  const focused = await page.evaluate(() => document.activeElement?.id)
  check(focused === 'finale-open-m2', `${tag} S6: 나란히 보기로 돌아오면 그 열로 포커스`, focused)
  await page.keyboard.press('Escape')
  await page.waitForSelector('.wf-top')
  check((await page.locator('.finale-board').count()) === 0, `${tag} S6: Esc로 지도 보기로`)
  await page.getByRole('button', { name: '세 배분 나란히 보기' }).click()
  await page.locator('.finale-col').nth(2).click()
  await page.waitForSelector('.wf-top')
  check((await page.getByRole('tab', { selected: true }).innerText()).includes('두껍게'), `${tag} S6: 열을 누르면 그 미션 탭`)
}

async function panelTop(page) {
  // 플레이 HUD는 스크롤하지 않는다(보고서 종이만 스크롤).
  if ((await page.locator('.panel').count()) === 0) return
  await page.locator('.panel').evaluate((el) => el.scrollTo(0, 0))
}

/** 미션 2·3 한 판: 브리핑 → 목표 바로 아래(미달) → 10·20분 → 목표(달성) → 확정 → 디브리핑 */
async function missionRound(page, tag, full, m) {
  const n = m === 'm2' ? 2 : 3
  const title = m === 'm2' ? '미션 2 · 가장 불리한 읍·면을 끌어올려라' : '미션 3 · 두껍게 닿게'
  await page.waitForSelector('#s3-title')
  const brief = await page.locator('.center-card').innerText()
  check(brief.includes(title), `${tag} S3 M${n}: 제목`, brief.slice(0, 80))
  check(brief.includes('실제 10일 + 가정 5일') && brief.includes('가상 정책실험') && brief.includes('게임 가정') && brief.includes('실제 자료'), `${tag} S3 M${n}: 15일 분해·두 배지·가정 설명`)
  check((await page.locator('.center-card .pool-anim').count()) === 0 && (await page.locator('.center-card .pool-cells i.assumed').count()) === 5, `${tag} S3 M${n}: 풀 연출 없이 실선 10 + 점선 5`)
  check(brief.includes('확정한 배분은 마지막 「세 개의 공주」에서 나란히 다시 봐요'), `${tag} S3 M${n}: 결과 보관 안내`)
  if (full) await shot(page, `${tag}-s3-m${n}-briefing`)
  await page.getByRole('button', { name: '배분 시작' }).click()
  await page.waitForSelector('.mission-card')
  const confirm = page.getByRole('button', { name: '이 배분으로 확정' })
  check(await confirm.isDisabled(), `${tag} S4 M${n}: 빈 풀로 시작, 확정 비활성`)
  check((await page.getByTestId('pool-remaining').textContent()) === '15', `${tag} S4 M${n}: 풀 15일`)

  const below = boundary(`boundary_${m}_below`)
  const at = boundary(`boundary_${m}_at`)
  await setAlloc(page, new Array(10).fill(0), below)
  check((await page.getByTestId('pool-remaining').textContent()) === '0', `${tag} S4 M${n}: 경계 아래 배분 15일`)
  await panelTop(page)
  let mc = await page.locator('.mission-card').innerText()
  check(!mc.includes('목표 달성') && mc.includes('목표까지'), `${tag} S4 M${n}: 목표 바로 아래 → 미달`, mc.replace(/\n/g, ' ').slice(0, 160))
  if (m === 'm2') {
    check(mc.includes('주 0.99일'), `${tag} S4 M2: 반올림하면 1.0이지만 미달 → 두 자리`, mc.replace(/\n/g, ' ').slice(0, 120))
    check(/목표보다 낮은 읍·면 \d+곳/.test(mc) && /읍·면 격차 주 [\d.]+일/.test(mc), `${tag} S4 M2: 최악 지역·격차가 미션 카드 중심`)
    check((await page.locator('.emd-strip-col').count()) === 10, `${tag} S4 M2: 읍·면 10곳 막대`)
    const labels = ((await page.locator('.stage-labels').getAttribute('data-emd-values')) ?? '').split(' | ')
    check(labels.some((t) => /주 [\d.]+일/.test(t)), `${tag} S4 M2: 무대 읍·면 이름 아래에 평균 진료일`, labels.slice(0, 3).join(' | '))
  } else {
    check(mc.includes('주 3일 이상') && mc.includes('주 1~2일') && mc.includes('닿지 않음'), `${tag} S4 M3: 진료 두께 막대`)
    const labels = ((await page.locator('.stage-labels').getAttribute('data-emd-values')) ?? '').split(' | ')
    check(labels.some((t) => /3일 이상 \d+%/.test(t)), `${tag} S4 M3: 무대 읍·면 이름 아래에 두께 비율`, labels.slice(0, 3).join(' | '))
  }
  check(mc.includes(`직전 확정 배분(미션 ${n - 1})과 비교하며 보기`), `${tag} S4 M${n}: 앞 미션과 비교 버튼`)
  // 기준을 20분으로 바꿔도 15분 판정(경계 아래는 20분이면 넘는 배분이다)
  await page.getByRole('radio', { name: '20분' }).click()
  await settle(page)
  mc = await page.locator('.mission-card').innerText()
  check(!mc.includes('목표 달성') && mc.includes('미션 판정은 15분 기준이에요'), `${tag} S4 M${n}: 20분에서도 15분 판정(미달 유지)`)
  await windowCheck(page, `${tag} S4 M${n} 20분`)
  await page.getByRole('radio', { name: '15분' }).click()
  await settle(page)

  await setAlloc(page, below, at)
  check((await page.getByTestId('pool-remaining').textContent()) === '0', `${tag} S4 M${n}: 경계 배분 15일`)
  await panelTop(page)
  mc = await page.locator('.mission-card').innerText()
  check(/목표 달성 · 가능한 배분 중 상위 \d+%/.test(mc), `${tag} S4 M${n}: 목표 충족 → 달성`, mc.replace(/\n/g, ' ').slice(0, 160))
  // 10분으로 바꿔도 달성 유지(경계 배분은 10분이면 못 미친다)
  await page.getByRole('radio', { name: '10분' }).click()
  await settle(page)
  mc = await page.locator('.mission-card').innerText()
  check(mc.includes('목표 달성') && mc.includes('미션 판정은 15분 기준이에요'), `${tag} S4 M${n}: 10분에서도 15분 판정(달성 유지)`)
  await windowCheck(page, `${tag} S4 M${n} 10분`)
  await page.getByRole('radio', { name: '15분' }).click()
  await settle(page)
  // 지소당 5일·총량 15일
  await row(page, at.findIndex((v) => v < 5)).focus()
  await page.keyboard.press('+')
  check((await page.getByTestId('pool-remaining').textContent()) === '0', `${tag} S4 M${n}: 풀 0이면 더 놓을 수 없다(총량 15일)`)
  // 세계 위 6개 지표 표: 미션 지표 행은 굵게 + 왼쪽 크림 선(태그는 [지표 자세히] Sheet의 한 행에만, UI_DESIGN_SYSTEM §9.2)
  const goal = await page.locator('.kpi-list .kpi.is-goal').innerText()
  check((await page.locator('.kpi-list .kpi.is-goal').count()) === 1 && goal.includes(m === 'm2' ? '가장 불리한 읍·면' : '주 3일 이상 닿는 주민'), `${tag} S4 M${n}: 목표 지표 행 표시`)
  // 앞 미션과 비교하며 보기 → 기준선 직전 확정 배분 + 증감
  await page.getByRole('button', { name: `직전 확정 배분(미션 ${n - 1})과 비교하며 보기` }).click()
  check(
    (await page.locator('.kpi-list .delta-legend').innerText()).includes(`미션 ${n - 1} 배분 대비`) && (await page.getByRole('button', { name: '증감 보기 켬' }).count()) === 1,
    `${tag} S4 M${n}: 앞 미션 비교(기준선·증감)`,
  )
  if (full) await shot(page, `${tag}-s4-m${n}-play`)
  await page.getByRole('button', { name: '현재 실제(10일)와 비교로 돌아가기' }).click()
  await noHorizontalOverflow(page, `${tag} S4 M${n}`)
  await confirm.click()
  await toSummary(page)
  const wr = await page.locator('.world-result').innerText()
  check(wr.includes(title) && wr.includes('목표 달성') && /가능한 배분 중 상위 \d+%/.test(wr) && (await page.locator('.wr-row').count()) === 6, `${tag} S5 M${n}: 세계 위 결과 글(판정 · 6개 지표)`)
  if (m === 'm2') check((await page.getByRole('button', { name: '다음 미션' }).count()) === 1, `${tag} S5 M2: [다음 미션]`)
  else check((await page.getByRole('button', { name: '세 개의 공주 보기' }).count()) === 1, `${tag} S5 M3: [세 개의 공주 보기]`)
  await openDetails(page)
  const deb = await page.locator('.panel').innerText()
  check(deb.includes(title) && deb.includes('달성 · 가능한 배분 중 상위'), `${tag} S5 M${n}: 판정`)
  check(deb.includes('5일이 늘어난 효과도 섞여') && deb.includes('실제 10일') && deb.includes('가정 5일'), `${tag} S5 M${n}: 15일 기준 문장·배지`)
  check(deb.includes(`미션 ${n - 1} 배분과 비교 · 둘 다 15일`) && /나아진 마을은 \d+곳, 불리해진 마을은 \d+곳/.test(deb), `${tag} S5 M${n}: 앞 미션과 15일 대 15일 비교`)
  check(deb.includes('다른 미션 결과 (15일)'), `${tag} S5 M${n}: 배분 지형도에 다른 미션 ●`)
  if (m === 'm2') check(deb.includes('참고 배분 · 두꺼운 서비스형') && deb.includes('민간 의원, 다른 시군의 시설은 모델에 없어요'), `${tag} S5 M2: 다른 목표(M3 참고)·한계 5번`)
  else check(!deb.includes('다른 목표였다면') && deb.includes('진료일은 게임용 단위예요'), `${tag} S5 M3: 다른 목표 없음·한계 3번`)
  check(await page.getByRole('radio', { name: '10분' }).isDisabled(), `${tag} S5 M${n}: 결과 화면에서 기준 스위치 잠김`)
  await page.getByRole('button', { name: `지도에서 미션 ${n - 1} 배분과 비교` }).click()
  check((await page.getByRole('button', { name: '지도 비교 끄기' }).count()) === 1 && (await page.getByRole('button', { name: '참고 배분 보기' }).count()) === (m === 'm2' ? 1 : 0), `${tag} S5 M${n}: 지도 비교 켬(참고 탑은 꺼짐)`)
  if (full) {
    await shot(page, `${tag}-s5-m${n}-debrief`)
    await page.locator('.compare-block').scrollIntoViewIfNeeded()
    await shot(page, `${tag}-s5-m${n}-compare`)
  }
  await noHorizontalOverflow(page, `${tag} S5 M${n}`)
  await closeDetails(page)
  return at
}

async function noHorizontalOverflow(page, label) {
  const o = await page.evaluate(() => {
    const out = []
    const vw = window.innerWidth
    for (const el of document.querySelectorAll(
      '.panel *, .hud-left *, .corner-tools *, .hand *, .finish *, .corner-bl > *, .details *, .world-result *, .wf-top *, .wf-table *, .wf-end *, .toasts *',
    )) {
      const r = el.getBoundingClientRect()
      if (r.width > 0 && (r.right > vw + 1 || r.left < -1)) out.push(`${el.className || el.tagName} ${Math.round(r.left)}..${Math.round(r.right)}`)
    }
    const panel = document.querySelector('.panel')
    const pscroll = panel ? panel.scrollWidth - panel.clientWidth : 0
    return { out: out.slice(0, 5), pscroll }
  })
  check(o.out.length === 0 && o.pscroll <= 1, `${label}: 가로 넘침 없음`, JSON.stringify(o))
  await layoutGeometry(page, label, check, { overview: true })
}

async function run(width, height, full, reducedMotion = 'no-preference') {
  const browser = await chromium.launch({ channel: CHANNEL, headless: true, args: ['--use-angle=d3d11', '--enable-webgl'] })
  meta.browser ??= browser.version()
  const page = await browser.newPage({ viewport: { width, height }, reducedMotion })
  current = page
  const errors = []
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  page.on('pageerror', (e) => errors.push(String(e)))
  const tag = `${width}x${height}`
  await page.goto(BASE)
  await page.waitForSelector('.center-card h1', { timeout: 30000 })
  await page.waitForTimeout(1500)
  check(await page.locator('canvas').count() === 1, `${tag} S0: WebGL 무대 canvas`)
  check((await page.locator('.center-card').innerText()).includes('정책을 추천하지 않아요'), `${tag} S0: 한계 한 줄`)
  const snd = page.locator('.sound-toggle')
  check((await snd.count()) === 1 && (await snd.getAttribute('aria-pressed')) !== null, `${tag} S0: 소리 켬/끔 버튼(aria-pressed)`, await snd.getAttribute('aria-label'))
  // 자동재생 규칙: 첫 사용자 입력 전에는 오디오 문맥을 만들지 않는다(개발 서버의 검사용 창으로 본다)
  const snd00 = await page.evaluate(() => (window.__sclSound ? window.__sclSound.debug() : null))
  if (snd00) check(snd00.state === 'none' && snd00.played === 0, `${tag} S0: 첫 입력 전에는 오디오를 열지 않는다`, JSON.stringify(snd00))
  await shot(page, `${tag}-s0-start`)

  await page.getByRole('button', { name: '시작', exact: true }).click()
  for (let k = 0; k < 3; k++) {
    await page.waitForSelector('.corner-card')
    if (full) await shot(page, `${tag}-s1-intro-${k + 1}`)
    const text = await page.locator('.corner-card').innerText()
    if (k === 0) check(text.includes('40,204명') && text.includes('2026-08-31'), `${tag} S1-1: 인구·기준일(manifest)`, text)
    if (k === 0) await windowCheck(page, `${tag} S1-1`, true)
    if (k === 1) check(text.includes('2026-04-13') && text.includes('4곳'), `${tag} S1-2: 일정 기준일`, text)
    await page.locator('.corner-card').getByRole('button', { name: '다음' }).click()
  }

  // S2 튜토리얼
  await page.waitForSelector('.marker.is-live')
  check((await page.locator('.corner-card').innerText()).includes('불 꺼진 마을'), `${tag} S2-1: 범례 코치(집·창의 불)`)
  await settle(page)
  await windowCheck(page, `${tag} S2-1 현재 실제 15분`)
  await page.locator('.corner-card').getByRole('button', { name: '다음' }).click()
  const nextBtn = page.locator('.corner-card').getByRole('button', { name: '다음' })
  check(await nextBtn.isDisabled(), `${tag} S2-2: 기준을 바꾸기 전 [다음] 비활성`)
  const kpi15 = await kpiText(page)
  await page.getByRole('radio', { name: '10분' }).click()
  await settle(page)
  const kpi10 = await kpiText(page)
  check(kpi10 !== kpi15, `${tag} S2-2: 10분으로 바꾸자 지표 변화`)
  await windowCheck(page, `${tag} S2-2 현재 실제 10분`)
  const tried = await page.locator('.corner-card').innerText()
  check(/명에서 .*명으로 바뀌었어요/.test(tried), `${tag} S2-2: 실제 계산 문장`, tried)
  if (full) await shot(page, `${tag}-s2-threshold-10`)
  check(await nextBtn.isDisabled(), `${tag} S2-2: 15분으로 돌려놓기 전 [다음] 비활성`)
  await page.getByRole('radio', { name: '15분' }).click()
  await settle(page)
  check(!(await nextBtn.isDisabled()), `${tag} S2-2: 15분 복귀 후 [다음] 활성`)
  await nextBtn.click()
  // 3단계: 의당 − 후 신풍 +
  await page.getByRole('button', { name: '의당 진료일 하루 빼기' }).click()
  await page.getByRole('button', { name: '신풍 진료일 하루 더하기' }).click()
  const res = await page.locator('.corner-card').innerText()
  check(/신풍에 하루를 놓/.test(res) && /의당 쪽 마을 \d+곳/.test(res), `${tag} S2-3: 결과 문장(실제 계산)`, res)
  if (full) await shot(page, `${tag}-s2-moved`)
  await page.getByRole('button', { name: '미션 시작' }).click()

  // S3 브리핑
  await page.waitForSelector('#s3-title')
  const brief = await page.locator('.center-card').innerText()
  check(brief.includes('실제 10일 + 가정 5일') && brief.includes('가상 정책실험') && brief.includes('뜻은 아니에요'), `${tag} S3: 15일 분해·가정 설명`)
  check(brief.includes('게임 가정') && brief.includes('실제 자료'), `${tag} S3: 두 배지`)
  await shot(page, `${tag}-s3-briefing`)
  await page.getByRole('button', { name: '배분 시작' }).click()

  // S4 플레이: 키보드만으로 배분
  await page.waitForSelector('.mission-card')
  await page.waitForTimeout(250)
  check((await page.locator('.toast').count()) === 0, `${tag} S4: 튜토리얼의 기준 변경 소식이 미션으로 넘어오지 않는다`, await page.locator('.toasts').innerText().catch(() => ''))
  const confirm = page.getByRole('button', { name: '이 배분으로 확정' })
  check(await confirm.isDisabled(), `${tag} S4: 풀이 남으면 확정 비활성`)
  const order = await page.locator('.fac-row').evaluateAll((els) => els.map((e) => Number(e.getAttribute('data-j'))))
  check(same(order, [0, 9, 8, 2, 7, 1, 6, 5, 3, 4]), `${tag} S4: 말풍선 Tab 순서는 서쪽→동쪽(유구 … 반포)`, JSON.stringify(order))
  if (width >= 1280) check(await page.locator('.corner-bl .data-chip').isVisible(), `${tag} S4: 기준일 칩이 늘 보인다(왼쪽 아래)`)
  check((await page.locator('.hand').innerText()).includes('실제 10') && (await page.locator('.hand').innerText()).includes('가정 5'), `${tag} S4: 손 = 남은 15일(실제 10 · 가정 5 배지)`)
  // 놓기 전 미리보기(가리키기): 숫자 하나와 한 줄. 놓은 뒤 떠오르는 결과 숫자와 같아야 한다.
  await page.locator('.marker[data-j="3"] .mk-bubble').hover()
  await page.waitForSelector('.marker[data-j="3"] .mk-preview')
  const pv = await page.locator('.marker[data-j="3"] .mk-preview').innerText()
  const pvBig = await page.locator('.marker[data-j="3"] .mk-preview .pv-main b').innerText()
  check(/^\+[\d,]+명$/.test(pvBig) && pv.includes('계룡에 1일 놓으면') && /새로 닿는 마을 \d+곳/.test(pv) && pv.includes('계룡 주 0일 → 1일'), `${tag} S4: 놓기 전 미리보기(계룡 +1, 점선 판)`, pv.replace(/\n/g, ' '))
  check((await page.locator('.marker[data-j="3"].is-preview').count()) === 1, `${tag} S4: 미리보는 말풍선은 판이 뒤집힌다(선택 상태)`)
  await page.locator('.marker[data-j="3"] .mk-bubble').click()
  await settle(page)
  const pop = await page.locator('.marker[data-j="3"] .marker-pop').innerText()
  check(pop.split('\n')[0] === pvBig && pop.includes('계룡 +1일'), `${tag} S4: 미리보기 숫자 = 놓은 뒤 결과`, `${pvBig} / ${pop.replace(/\n/g, ' ')}`)
  // 되돌리기: 가리키면 거꾸로 미리보기(−), 누르면 같은 순서를 거꾸로
  await page.getByRole('button', { name: '되돌리기' }).hover()
  await page.waitForSelector('.marker[data-j="3"] .mk-preview')
  const upv = await page.locator('.marker[data-j="3"] .mk-preview').innerText()
  const upvBig = await page.locator('.marker[data-j="3"] .mk-preview .pv-main b').innerText()
  check(/^−[\d,]+명$/.test(upvBig) && /닿지 않게 되는 마을 \d+곳/.test(upv) && upv.includes('Ctrl Z'), `${tag} S4: 되돌리기 미리보기(−)`, upv.replace(/\n/g, ' '))
  await page.getByRole('button', { name: '되돌리기' }).click()
  await settle(page)
  check(
    (await page.getByTestId('pool-remaining').textContent()) === '15' && (await row(page, 3).innerText()).includes('미운영') && (await page.getByRole('button', { name: '되돌리기' }).isDisabled()),
    `${tag} S4: 되돌리기 — 15일로 돌아오고 되돌릴 것이 없어진다`,
  )
  await page.mouse.move(8, height / 2)
  if (full) await mouseChecks(page, tag)
  await keyChecks(page, tag, reducedMotion === 'reduce')
  // 위에서 보기: 같은 원근 세계(말풍선이 그대로 선다). 위에서 → 비스듬히로 돌아오면 전체 시점으로 다시 맞춘다(위의 끌기도 되돌린다)
  await page.getByRole('button', { name: '위에서 보기' }).click()
  await page.waitForTimeout(900)
  const vis = await page.locator('.marker').evaluateAll((els) => els.filter((e) => e.closest('.anchor')?.style.visibility !== 'hidden').length)
  // 아이콘 단추 이름은 상태와 상관없이 「위에서 보기」, 켬은 aria-pressed(RELEASE_READINESS 8절, 설계안 6-22). 툴팁만 「비스듬히 보기」
  const topBtn = page.getByRole('button', { name: '위에서 보기', exact: true })
  check((await topBtn.getAttribute('aria-pressed')) === 'true' && vis === 10, `${tag} S4: 위에서 보기(말풍선 10개가 그대로)`, String(vis))
  check((await topBtn.locator('.rb-tip').innerText()).startsWith('비스듬히 보기') && (await page.getByRole('button', { name: '비스듬히 보기' }).count()) === 0, `${tag} S4: 위에서 보기 단추 — 이름은 그대로, 툴팁만 「비스듬히 보기」`)
  if (full) await shot(page, `${tag}-s4-top`)
  await layoutGeometry(page, `${tag} S4 위에서 보기`, check, { overview: true })
  await topBtn.click()
  await page.waitForTimeout(700)
  await viewKeyChecks(page, tag)
  const kBefore = await kpiText(page)
  await row(page, 0).focus()
  await page.keyboard.press('+')
  const kImmediate = await kpiText(page)
  const ember = await page.locator('.ember').count()
  // 라이브 문장은 useEffect로 다음 프레임에 들어온다: 빛(약 1초)이 끝나기 한참 전(0.3초 안)이면 "즉시"다.
  await page.waitForFunction(() => /^유구 /.test(document.querySelector('[role=status]')?.textContent ?? ''), null, { timeout: 300 }).catch(() => {})
  const live = await page.locator('[role=status]').innerText()
  check(/유구 주 1일\. 평균 진료일 주 [\d.]+일\. 닿지 않는 주민 [\d,]+명\./.test(live), `${tag} S4: 라이브 문장은 조작 즉시(정확한 값)`, live)
  await settle(page)
  const kAfter = await kpiText(page)
  check(kBefore !== kAfter, `${tag} S4: 키보드 + 한 번에 KPI 갱신(빛이 다 닿은 뒤 최종값)`)
  if (reducedMotion === 'reduce') check(ember === 0, `${tag} S4: 움직임 줄이기 — 불씨 없이 바로`)
  else {
    check(kImmediate === kBefore, `${tag} S4: 숫자보다 땅이 먼저 — 조작 직후 지표는 아직 이전 값`)
    check(ember > 0, `${tag} S4: 풀에서 지소로 불씨가 난다`, String(ember))
  }
  // 소리: 첫 입력(시작 누름)에서 오디오가 열리고, 조작마다 소리를 예약한다(개발 서버의 검사용 창으로 센다). 끄기 상태면 0.
  const snd0 = await page.evaluate(() => (window.__sclSound ? window.__sclSound.debug() : null))
  if (snd0) check(snd0.state === 'running' && snd0.played > 0, `${tag} S4: 소리 — 오디오가 열리고 조작마다 소리를 예약`, JSON.stringify(snd0))
  // 소리의 세기와 되풀이(설계안 6-16 소리): 실제 엔진을 같은 그래프로 오프라인 렌더링해 잰다(개발 서버에서만)
  if (snd0 && full) {
    const lv = await page.evaluate(async () => {
      const s = window.__sclSound
      const peakOf = (b) => {
        let p = 0
        let bad = 0
        for (let c = 0; c < b.numberOfChannels; c++) {
          const d = b.getChannelData(c)
          for (let i = 0; i < d.length; i++) {
            const v = Math.abs(d[i])
            if (!Number.isFinite(v)) bad++
            else if (v > p) p = v
          }
        }
        return { db: Math.round(20 * Math.log10(p + 1e-12) * 10) / 10, bad }
      }
      const energyAfter = (b, t) => {
        const d = b.getChannelData(0)
        let e = 0
        for (let i = Math.floor(t * b.sampleRate); i < d.length; i++) e += d[i] * d[i]
        return e
      }
      const op = [
        { name: 'ember', at: 0, dur: 380 },
        { name: 'chamber', at: 380, step: 2 },
        { name: 'spread', at: 380, dur: 570 },
        ...[480, 620, 760, 900].map((at, q) => ({ name: 'arrive', at, step: 2 + q })),
      ]
      const one = peakOf(await s.render([{ at: 0, cues: op, group: 'light' }], 3.2))
      const burst = peakOf(await s.render(Array.from({ length: 6 }, (_, k) => ({ at: k * 150, cues: op, group: 'light' })), 4.2))
      const goal = peakOf(await s.render([{ at: 0, cues: [{ name: 'goal' }] }], 3.2))
      const late = [{ name: 'arrive', at: 900, step: 3 }]
      const kept = energyAfter(await s.render([{ at: 0, cues: late, group: 'light' }], 2.6), 0.85)
      const cut = energyAfter(await s.render([{ at: 0, cues: late, group: 'light' }, { at: 100, cues: [], group: 'light' }], 2.6), 0.85)
      return { one, burst, goal, kept, cut }
    })
    check(lv.one.bad === 0 && lv.burst.bad === 0 && lv.one.db < -14 && lv.goal.db < -14, `${tag} 소리: 한 조작·목표 달성의 최고 레벨 −14 dBFS 아래(낮은 음량, 깨짐 없음)`, JSON.stringify({ one: lv.one, goal: lv.goal }))
    check(lv.burst.db <= lv.one.db + 3, `${tag} 소리: 0.15초 간격으로 여섯 번 눌러도 한 번보다 3 dB 넘게 커지지 않는다(습관화·거두기)`, JSON.stringify({ one: lv.one.db, burst: lv.burst.db }))
    check(lv.kept > 0 && lv.cut < lv.kept * 1e-4, `${tag} 소리: 새 조작이 앞 조작의 아직 울리지 않은 마을 음을 거둔다`, JSON.stringify({ kept: lv.kept, cut: lv.cut }))
  }
  const toast = await page.locator('.marker[data-j="0"] .marker-pop').allInnerTexts()
  check(toast.some((t) => /유구 \+1일 · /.test(t)), `${tag} S4: 빛이 다 닿으면 말풍선 위로 결과 숫자`, toast.join(' | '))
  for (let n = 0; n < 7; n++) await page.keyboard.press('ArrowRight')
  await settle(page)
  check((await row(page, 0).innerText()).includes('주 5일'), `${tag} S4: 지소당 최대 5일`)
  await page.keyboard.press('+')
  check((await page.locator('.marker[data-j="0"].is-denied').count()) === 1 && (await page.locator('.marker[data-j="0"] .mk-slot.on').count()) === 5, `${tag} S4: 5일에서 더 누르면 막힘(말풍선이 고개를 젓는다)`)
  // 계룡 5, 우성 5 → 총 15
  for (const idx of [3, 7]) {
    await row(page, idx).focus()
    for (let n = 0; n < 5; n++) await page.keyboard.press('+')
  }
  await settle(page)
  const left = await page.getByTestId('pool-remaining').textContent()
  check(left === '0', `${tag} S4: 총량 15일 모두 배분`, left)
  await row(page, 1).focus()
  await page.keyboard.press('+')
  check((await row(page, 1).innerText()).includes('미운영'), `${tag} S4: 풀 0이면 더 놓을 수 없다`)
  check(!(await confirm.isDisabled()), `${tag} S4: 풀 0에서 확정 활성`)
  const mc = await page.locator('.mission-card').innerText()
  check(/목표 달성 · 가능한 배분 중 상위 \d+%/.test(mc), `${tag} S4: 목표 달성 표시`, mc)
  // 증감 보기
  await page.getByRole('button', { name: '증감 보기 끔' }).click()
  const deltaText = await page.locator('.kpi-grid').innerText()
  check(deltaText.includes('좋아짐') || deltaText.includes('나빠짐'), `${tag} S4: 증감이 글자로도 읽힌다(색만 아님)`)
  await page.getByRole('radio', { name: '20분' }).click()
  check((await page.locator('.mission-card').innerText()).includes('미션 판정은 15분 기준이에요'), `${tag} S4: 기준 변경 시 판정 칩`)
  await page.getByRole('radio', { name: '15분' }).click()
  await settle(page)
  // 기준을 바꾸면 빛이 다 닿을 때 가운데 위에 소식 한 줄이 뜬다. 바로 아래 기하 검사가 그 소식과 말풍선·HUD 겹침을 잰다
  check((await page.locator('.toasts .toast').count()) > 0, `${tag} S4: 기준을 바꾸면 소식 한 줄이 뜬다(겹침 검사 대상)`)
  await noHorizontalOverflow(page, `${tag} S4`)
  // 읍·면 목록(지표 자세히) → 행 클릭 → 지역 카드
  await page.locator('.hud-links').getByRole('button', { name: '지표 자세히', exact: true }).click()
  await page.locator('.emd-row').first().click()
  await page.waitForSelector('.region-card')
  check((await page.locator('.region-card').innerText()).includes('65세 이상'), `${tag} S4: 지역 카드`)
  await page.waitForTimeout(700) // 카메라가 읍·면으로 다가가는 600ms
  await layoutGeometry(page, `${tag} S4 지표 자세히·지역 카드`, check)
  await shot(page, `${tag}-s4-play`)
  // HUD 판 뒤에 흐려 둔 말풍선도 키보드로 닿고, 포커스가 오면 다시 보인다(UI_DESIGN_SYSTEM §8.2)
  const hid = page.locator('.anchor.is-occluded:not([style*="hidden"]) .marker')
  if (await hid.count()) {
    const hj = await hid.first().getAttribute('data-j')
    // 키보드로 닿는 경우: 포커스를 옮긴 뒤 키 입력(Shift)이 있어야 키보드 포커스다(마우스로 눌러 생긴 포커스는 HUD 위에 남기지 않는다, 설계안 6-22)
    await row(page, Number(hj)).focus()
    await page.keyboard.press('Shift')
    await page.waitForTimeout(150)
    const back = await row(page, Number(hj)).evaluate((e) => e === document.activeElement && !e.closest('.anchor').classList.contains('is-occluded'))
    check(back, `${tag} S4: HUD 뒤에 흐려 둔 말풍선(j=${hj})에 포커스하면 다시 보인다`)
  } else pass(`${tag} S4: 가까이 보기에서 HUD 뒤에 흐려 둔 말풍선 없음(포커스 검사 생략)`)
  await page.locator('.region-card').getByRole('button', { name: '닫기', exact: true }).click()
  // 지역 카드를 닫으면 포커스가 문서 처음이 아니라 그 카드를 연 읍·면 목록의 줄로(RELEASE_READINESS 8절)
  const backTo = await page.evaluate(() => document.activeElement?.getAttribute('data-return-focus') ?? document.activeElement?.tagName)
  check(/^region-\d+$/.test(backTo ?? ''), `${tag} S4: 지역 카드를 닫으면 포커스가 읍·면 목록의 그 줄로`, String(backTo))
  await page.locator('.hud-links').getByRole('button', { name: '지표 자세히 닫기' }).click()

  await settle(page)
  await windowCheck(page, `${tag} S4 확정 직전`)
  await confirm.click()
  if (reducedMotion === 'reduce') check((await page.locator('.world-result').count()) === 1, `${tag} S5: 움직임 줄이기 — 감상 없이 바로 결과 글`)
  else {
    await page.waitForSelector('.appreciate-skip')
    check((await page.locator('.world-result').count()) === 0 && (await page.locator('.hud-left').count()) === 0, `${tag} S5: 확정하면 HUD 없이 섬을 잠시 본다(감상)`)
    if (full) await shot(page, `${tag}-s5-appreciate`)
    // 감상 시간(카메라가 스스로 돈다)에는 W A S D를 받지 않고, 감상도 건너뛰지 않는다
    await page.waitForTimeout(700) // 결산으로 들어오며 전체 시점으로 옮기는 0.6초가 끝난 뒤(자동 회전은 초점을 옮기지 않는다)
    const ca = await cam(page)
    if (ca) {
      await holdKeys(page, ['KeyW'], 300)
      const cb = await cam(page)
      check(Math.hypot(...panOf(ca, cb)) < 1e-3 && (await page.locator('.appreciate-skip').count()) === 1, `${tag} S5: 감상 중 W는 지도를 옮기지 않고 감상을 끝내지 않는다`, JSON.stringify({ ca: ca.target, cb: cb.target }))
    }
  }
  await toSummary(page)
  const wr = await page.locator('.world-result').innerText()
  // 판정 줄 = 「목표 달성/미달」, 순위는 미션 지표 줄 끝(2026-11-04)
  check((await page.locator('.wr-verdict').innerText()) === '목표 달성' && /가능한 배분 중 상위 \d+%/.test(await page.locator('.wr-goal').innerText()) && (await page.locator('.wr-row').count()) === 6 && wr.includes('5일이 늘어난 효과도 섞여'), `${tag} S5 세계: 판정 · 6개 지표 · 15일 기준 문장`, wr.slice(0, 120))
  // 읽는 순서(설계안 6-20): 판정 → 미션 지표 한 줄(내 값 · 목표) → 얻은 것·잃은 것 → 6개 지표
  const readOrder = await page.evaluate(() => ['.wr-verdict', '.wr-goal', '.wr-change', '.wr-table'].map((q) => document.querySelector(q)?.getBoundingClientRect().top ?? -1))
  const goalLine = await page.locator('.wr-goal').innerText()
  check(readOrder.every((y, k) => y >= 0 && (k === 0 || y > readOrder[k - 1])) && /· 목표 /.test(goalLine), `${tag} S5 세계: 판정 → 미션 지표(내 값 · 목표) → 얻은 것·잃은 것 → 6개 지표`, `${JSON.stringify(readOrder)} | ${goalLine}`)
  // 결산 두 칸(PR #13): 닿지 않게 된 마을이 있으면 잃은 쪽에 그 수, 지도 표지 줄에 빨간 표지, 세계 속 표지 1~3개. 없으면 셋 다 없다
  const worseSide = await page.locator('.wr-side.is-worse').innerText()
  const mapKey = (await page.locator('.wr-mapkey').count()) ? await page.locator('.wr-mapkey').innerText() : ''
  const pins = await page.locator('.vpin').count()
  const lostN = Number((worseSide.match(/닿지 않게 됨 (\d+)곳/) ?? [0, 0])[1])
  check(lostN > 0 ? mapKey.includes('빨간 표지') && pins >= 1 && pins <= 3 : pins === 0 && !mapKey.includes('빨간 표지'), `${tag} S5 세계: 잃은 마을은 세계 속 표지(많아야 셋)`, `${worseSide.replace(/\n/g, ' ')} | ${mapKey} · 표지 ${pins}`)
  await shot(page, `${tag}-s5-world`)
  await windowCheck(page, `${tag} S5 세계`)
  await layoutGeometry(page, `${tag} S5 세계`, check, { overview: true })
  await openDetails(page)
  const deb = await page.locator('.panel').innerText()
  check(deb.includes('5일이 늘어난 효과도 섞여'), `${tag} S5: 15일 기준·5일 효과 혼합 문장`)
  check(deb.includes('잃은 것') && deb.includes('얻은 것'), `${tag} S5: 얻은 것/잃은 것`)
  check(deb.includes('현재 실제 (10일)') && deb.includes('내 배분 (15일)'), `${tag} S5: 표 열 이름`)
  check(deb.includes('우열 없는 배분'), `${tag} S5: 배분 지형도`)
  check(deb.includes('참고 배분 · 보장형'), `${tag} S5: 다른 목표였다면`)
  check(deb.includes('실제 개인의 이동시간'), `${tag} S5: 한계 문장(2번)`)
  await shot(page, `${tag}-s5-debrief`)
  await page.locator('.panel').evaluate((el) => el.scrollTo(0, el.scrollHeight / 2))
  await shot(page, `${tag}-s5-debrief-2`)
  await noHorizontalOverflow(page, `${tag} S5`)

  await page.getByRole('button', { name: '자료와 한계' }).first().click()
  await page.waitForSelector('#s8-title')
  const s8 = await page.locator('.data-sheet').innerText()
  check(s8.includes('2026-08-31') && s8.includes('2026-04-13') && s8.includes('2026-09-10'), `${tag} S8: 세 기준일(manifest)`)
  check((s8.match(/\n/g) ?? []).length > 20 && s8.includes('미션의 진료일 15일 중 5일은'), `${tag} S8: 한계 9문장`)
  if (full) await shot(page, `${tag}-s8-data`)
  await layoutGeometry(page, `${tag} S8`, check)
  const cs = await cam(page)
  if (cs) {
    await holdKeys(page, ['KeyD'], 300)
    await page.waitForTimeout(200)
    const ct = await cam(page)
    check(Math.hypot(...panOf(cs, ct)) < 1e-3 && (await page.locator('#s8-title').count()) === 1, `${tag} S8: 대화상자가 열려 있으면 W A S D로 지도가 움직이지 않는다`)
  }
  await page.keyboard.press('Escape')
  check((await page.locator('#s8-title').count()) === 0 && (await page.locator('.verdict').count()) === 1, `${tag} S8: 닫아도 상태 유지`)

  // 미션 2 → (다시 배분) → 미션 3 → S6
  const m1Alloc = (await gameState(page)).results.m1.alloc
  await closeDetails(page)
  const backS5 = await page.evaluate(() => document.activeElement?.getAttribute('data-return-focus') ?? document.activeElement?.tagName)
  check(backS5 === 'details', `${tag} S5: 결과 자세히를 닫으면 포커스가 [결과 자세히] 단추로`, String(backS5))
  await page.getByRole('button', { name: '다음 미션' }).click()
  const m2At = await missionRound(page, tag, full, 'm2')
  await page.getByRole('button', { name: '배분 수정하기' }).click()
  await page.waitForSelector('.mission-card')
  const from = m2At.findIndex((v) => v >= 1)
  const to = m2At.findIndex((v, j) => v < 5 && j !== from)
  const m2b = m2At.map((v, j) => (j === from ? v - 1 : j === to ? v + 1 : v))
  await setAlloc(page, m2At, m2b)
  await page.getByRole('button', { name: '이 배분으로 확정' }).click()
  await toSummary(page)
  let st = await gameState(page)
  check(
    same(st.results.m1.alloc, m1Alloc) && st.results.m1.attempt === 1 && st.results.m2.attempt === 2 && same(st.results.m2.alloc, m2b) && !st.results.m3,
    `${tag} 다시 배분: 미션 2 결과만 갱신(미션 1 그대로)`,
    JSON.stringify(st.results),
  )
  await page.getByRole('button', { name: '다음 미션' }).click()
  const m3At = await missionRound(page, tag, full, 'm3')
  await page.getByRole('button', { name: '세 개의 공주 보기' }).click()
  await finaleChecks(page, tag, full, [m1Alloc, m2b, m3At])
  st = await gameState(page)
  check(st.screen === 'finale' && same(st.results.m1.alloc, m1Alloc) && same(st.results.m2.alloc, m2b) && same(st.results.m3.alloc, m3At), `${tag} S6 뒤에도 세 결과 보존`)

  // 성능: 조작 한 번 재계산 시간
  const ms = await page.evaluate(async () => {
    const t0 = performance.now()
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
    return performance.now() - t0
  })
  pass(`${tag} 프레임 2개 왕복`, `${ms.toFixed(1)}ms (headless 참고값)`)
  // 무대 성능 창(개발 서버에서만 있다): 한 장면을 그리고 GPU가 끝날 때까지의 시간
  const bench = await page.evaluate(() => {
    const st = window.__sclStage
    if (!st) return null
    const info = st.info()
    return { gpuFrameMs: +st.bench(30).toFixed(2), calls: info.calls, triangles: info.triangles }
  })
  if (bench) check(bench.gpuFrameMs < 16, `${tag} 무대 한 장면 GPU 시간 < 16ms(이 PC)`, JSON.stringify(bench))
  check(errors.length === 0, `${tag} 콘솔 오류 없음`, errors.slice(0, 5).join(' | '))
  await browser.close()
}

async function extras() {
  const browser = await chromium.launch({ channel: CHANNEL, headless: true })
  // <768: 플레이 대신 안내 한 화면(설계안 5-10, 6-32 — 지금 실제 지도 · 할 일 · 주소 보내기)
  const m = await browser.newPage({ viewport: { width: 390, height: 844 } })
  current = m
  await m.goto(BASE)
  await m.waitForSelector('.mobile')
  await m.waitForSelector('.mobile .minimap')
  const mt = await m.locator('.mobile').innerText()
  check(mt.includes('태블릿 가로 화면에서 할 수 있어요') && (await m.locator('canvas').count()) === 0, '390x844 모바일 안내 화면(3D 없음)')
  check(mt.includes('마을 62곳, 주민 15,217명'), '390x844 모바일: 지금 실제 10일 사실 줄(데이터 r3 확정 수치)', mt.slice(0, 200))
  check((await m.locator('.mobile .minimap-worst').count()) === 0 && !mt.includes('참고 배분'), '390x844 모바일: 가장 불리 점선·참고 배분 없음')
  check(await m.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), '390x844 모바일: 가로 넘침 없음')
  await shot(m, '390x844-mobile-guide')
  await layoutGeometry(m, '390x844 모바일 안내', check)
  await m.getByRole('button', { name: '자료와 한계' }).click()
  // 첫 방문(빈 캐시)에서는 시트가 클릭 다음 프레임보다 늦게 열릴 수 있다(2026-10-13 정식 사이트 1회차). 열릴 때까지 기다린 뒤 같은 기준으로 센다
  await m.waitForSelector('#s8-title', { timeout: 5000 }).catch(() => {})
  check((await m.locator('#s8-title').count()) === 1, '390x844 모바일에서도 자료와 한계')
  await shot(m, '390x844-mobile')
  await layoutGeometry(m, '390x844 자료와 한계', check)
  // 가로로 돌린 휴대폰(폭은 768 이상, 높이 500 미만): 게임 대신 같은 휴대폰 안내(설계안 6-32)
  const mlCtx = await browser.newContext({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true })
  const ml = await mlCtx.newPage()
  current = ml
  await ml.goto(BASE)
  await ml.waitForSelector('.mobile .minimap')
  check((await ml.locator('canvas').count()) === 0, '844x390 가로 휴대폰: 휴대폰 안내(3D 없음)')
  check(await ml.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), '844x390 가로 휴대폰: 가로 넘침 없음')
  await shot(ml, '844x390-mobile-landscape')
  await layoutGeometry(ml, '844x390 휴대폰 안내', check)
  await mlCtx.close()
  // 데스크톱(마우스)에서 같은 낮은 창: 게임을 그대로 둔다(확대한 데스크톱 창의 판이 지워지지 않게)
  const dl = await browser.newPage({ viewport: { width: 844, height: 390 } })
  current = dl
  await dl.goto(BASE)
  await dl.waitForSelector('canvas', { timeout: 15000 }).catch(() => {})
  check((await dl.locator('.mobile').count()) === 0 && (await dl.locator('canvas').count()) === 1, '844x390 마우스 기기: 휴대폰 안내로 바꾸지 않는다')
  await dl.close()
  // 세로로 세운 태블릿(820×1180): 게임은 뒤에서 그대로, 가로로 돌려 달라는 안내를 닫을 수 있다
  const tp = await browser.newPage({ viewport: { width: 820, height: 1180 } })
  current = tp
  await tp.goto(BASE)
  await tp.waitForSelector('.rotate-notice')
  check((await tp.locator('canvas').count()) === 1, '820x1180 세로 태블릿: 게임은 뒤에서 그대로')
  check(await tp.locator('.rotate-notice button').evaluate((b) => b === document.activeElement), '820x1180 세로 태블릿: 안내 단추에 포커스')
  await shot(tp, '820x1180-rotate')
  await tp.keyboard.press('Escape')
  await tp.waitForSelector('.rotate-notice', { state: 'detached', timeout: 3000 }).catch(() => {})
  check((await tp.locator('.rotate-notice').count()) === 0, '820x1180 세로 태블릿: Esc로 안내 닫기')
  await tp.setViewportSize({ width: 1180, height: 820 })
  await tp.waitForTimeout(300)
  check((await tp.locator('.rotate-notice').count()) === 0 && (await tp.locator('canvas').count()) === 1, '1180x820 가로로 돌리면 안내 없이 게임')
  await tp.close()
  // 소리 끄기는 이 브라우저에 남는다(자동재생 전에는 소리가 나지 않고, 끈 선택은 새로고침 뒤에도 그대로).
  const sp = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  current = sp
  await sp.goto(BASE)
  await sp.waitForSelector('.center-card h1')
  const t1 = sp.locator('.sound-toggle')
  const before = await t1.getAttribute('aria-pressed')
  await t1.click()
  const after = await t1.getAttribute('aria-pressed')
  await sp.reload()
  await sp.waitForSelector('.center-card h1')
  const persisted = await sp.locator('.sound-toggle').getAttribute('aria-pressed')
  check(before === 'true' && after === 'false' && persisted === 'false', '1280x800 소리 끄기: 버튼으로 끄고 새로고침 뒤에도 꺼져 있다', `${before}→${after}→${persisted}`)
  const mutedDbg = await sp.evaluate(() => (window.__sclSound ? window.__sclSound.debug() : null))
  if (mutedDbg) {
    await sp.getByRole('button', { name: '시작', exact: true }).click()
    await sp.waitForSelector('.corner-card')
    const d = await sp.evaluate(() => window.__sclSound.debug())
    check(d.muted === true && d.played === 0, '1280x800 소리 끄기: 꺼 둔 채로 시작하면 아무 소리도 예약하지 않는다', JSON.stringify(d))
    await sp.goto(BASE)
    await sp.waitForSelector('.center-card h1')
  }
  await sp.locator('.sound-toggle').click()
  // 90초 무입력 → 처음으로는 전시 모드(?kiosk=1)에서만(2026-11-14 사용자 결정). 가짜 시계로 앞당긴다.
  const withKiosk = (v) => {
    const u = new URL(BASE)
    if (v === null) u.searchParams.delete('kiosk')
    else u.searchParams.set('kiosk', v)
    return u.toString()
  }
  const k = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  current = k
  await k.clock.install()
  await k.goto(withKiosk('1'))
  await k.waitForSelector('.center-card h1')
  await k.getByRole('button', { name: '시작', exact: true }).click()
  await k.waitForSelector('.corner-card')
  await k.clock.fastForward(60_000)
  check((await k.locator('.corner-card').count()) === 1, '1280x800 60초 무입력: 아직 그 화면')
  await k.clock.fastForward(31_000)
  await k.waitForSelector('#s0-title', { timeout: 5000 }).catch(() => {})
  check((await k.locator('#s0-title').count()) === 1, '1280x800 90초 무입력: 시작 화면으로 복귀')
  await k.close()
  // 일반 접속(주소에 kiosk 없음)과 ?kiosk=0: 활동지를 쓰거나 결과를 읽는 동안 오래 두어도 진행이 그대로다.
  for (const [label, v] of [['주소 그대로', null], ['?kiosk=0', '0']]) {
    const g = await browser.newPage({ viewport: { width: 1280, height: 800 } })
    current = g
    await g.clock.install()
    await g.goto(withKiosk(v))
    await g.waitForSelector('.center-card h1')
    await g.getByRole('button', { name: '시작', exact: true }).click()
    await g.waitForSelector('.corner-card')
    await g.clock.fastForward(91_000)
    check((await g.locator('.corner-card').count()) === 1 && (await g.locator('#s0-title').count()) === 0, `1280x800 ${label} 91초 무입력: 그 화면 그대로`)
    await g.clock.fastForward(30 * 60_000)
    check((await g.locator('.corner-card').count()) === 1 && (await g.locator('#s0-title').count()) === 0, `1280x800 ${label} 30분 무입력: 그 화면 그대로`)
    // 「세 개의 공주」(활동지를 적는 화면)에서도 그대로
    await g.locator('.corner-card').getByRole('button', { name: '건너뛰기' }).click()
    await g.locator('.corner-card').getByRole('button', { name: '건너뛰기' }).click()
    for (let n = 0; n < 3; n++) {
      await g.waitForSelector('#s3-title')
      await g.locator('.center-card').getByRole('button', { name: '건너뛰기' }).click()
    }
    await g.waitForSelector('#s6-title')
    await g.clock.fastForward(30 * 60_000)
    check((await g.locator('#s6-title').count()) === 1 && (await g.locator('#s0-title').count()) === 0, `1280x800 ${label} 세 개의 공주에서 30분 무입력: 그 화면 그대로`)
    await g.close()
  }
  // 전시에서 미션을 모두 건너뛰어도 S6은 세 결과(참고 배분)로 채워진다(설계안 3-1, 7-5).
  const sk = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  current = sk
  const skErrors = []
  sk.on('pageerror', (e) => skErrors.push(String(e)))
  await sk.goto(BASE)
  await sk.waitForSelector('.center-card h1')
  await sk.getByRole('button', { name: '시작', exact: true }).click()
  await sk.locator('.corner-card').getByRole('button', { name: '건너뛰기' }).click()
  await sk.locator('.corner-card').getByRole('button', { name: '건너뛰기' }).click()
  for (const n of [1, 2, 3]) {
    await sk.waitForSelector('#s3-title')
    check((await sk.locator('#s3-title').innerText()).startsWith(`미션 ${n}`), `1280x800 건너뛰기: 미션 ${n} 브리핑`)
    await sk.locator('.center-card').getByRole('button', { name: '건너뛰기' }).click()
  }
  await sk.waitForSelector('#s6-title')
  await sk.waitForSelector('.finale-board')
  const chips = await sk.locator('.finale-col .finale-chip').allInnerTexts()
  check(chips.length === 3 && chips.every((c) => c === '참고 배분'), '1280x800 건너뛰기: S6 세 열 모두 참고 배분 칩', chips.join(' | '))
  check((await sk.locator('.panel').innerText()).includes('건너뛴 미션 자리에는 그 미션 지표만 놓고 볼 때 가장 높은 배분 하나'), '1280x800 건너뛰기: 참고 배분 안내')
  check(same((await gameState(sk)).results, {}), '1280x800 건너뛰기: 보관된 미션 결과 없음')
  // 결과 이미지(한국어): S6 나란히 보기의 단추 → 미리보기(2400 px 폭 PNG) → Esc로 닫으면 연 단추로
  const shareKo = sk.getByRole('button', { name: '결과 이미지로 저장' })
  await shareKo.click()
  await sk.waitForSelector('.share-preview img')
  await sk.waitForSelector('.share-preview:not(.is-busy) img')
  const skw = await sk.locator('.share-preview img').evaluate((img) => [img.naturalWidth, img.naturalHeight])
  check(skw[0] === 2400 && skw[1] > 1300, '1280x800 결과 이미지: 미리보기 PNG(2400 px 폭)', skw.join('×'))
  check((await sk.locator('.share-sheet').innerText()).includes('어디로도 보내지 않아요'), '1280x800 결과 이미지: 이름은 이미지에만 들어간다는 안내')
  await shot(sk, '1280x800-share')
  await sk.keyboard.press('Escape')
  check((await sk.locator('.share-page').count()) === 0 && (await shareKo.evaluate((b) => b === document.activeElement)), '1280x800 결과 이미지: Esc로 닫고 연 단추로 포커스')
  check(skErrors.length === 0, '1280x800 건너뛰기: 페이지 오류 없음', skErrors.join(' | '))
  await browser.close()
}

// --- 언어(한국어 · English · Tiếng Việt)와 결과 이미지 ---------------------------------------------------
// 영어·베트남어로 한 판: 시작 화면의 언어 단추로 바꾸고 → 소개 → 튜토리얼(기준 바꾸기·하루 옮기기) → 미션 1(키보드로 목표 경계 배분)
// → 결산(세계 위 결과 글·결과 자세히) → 미션 2·3 건너뛰기 → S6 나란히 보기 → 결과 이미지(미리보기·PNG 내려받기·Esc) → 지도에서 보기
// → 자료와 한계 → 처음으로. 화면마다: 한글이 남지 않았는지(언어 단추와 출처 원문 이름 빼고), 판 밖으로 넘친 글·잘린 글, DOM 기하.
// 표기: 영어 40,204 people · 베트남어 40.204 người(소수점 쉼표). 고른 언어는 새로고침 뒤에도 남고, 한국어로 돌아올 수 있다.

const LANG = {
  en: {
    name: 'English', title: 'Days Within Reach', start: 'Start', next: 'Next', startMission: 'Start mission', begin: 'Start placing days',
    confirm: 'Confirm this allocation', skipMission: 'Skip this mission', nextMission: 'Next mission',
    details: 'Result details · allocation landscape', detailsClose: 'Close result details', island: 'View on the map',
    share: 'Save results as an image', data: 'Data & limits', home: 'Back to start', pop: '40,204 people',
    remove: 'Remove a clinic day from Uidang', add: 'Add a clinic day to Sinpung', min10: '10 min', min15: '15 min',
    verdict: /Goal (met|not met)/, file: /^days-within-reach_results_\d{4}-\d{2}-\d{2}_Group_4\.png$/, group: 'Group 4',
    mean: /\d\.\d days\/wk/, limit: 'It does not mean 5 days should actually be added',
  },
  vi: {
    name: 'Tiếng Việt', title: 'Ngày khám trong tầm với', start: 'Bắt đầu', next: 'Tiếp', startMission: 'Bắt đầu nhiệm vụ', begin: 'Bắt đầu chia',
    confirm: 'Chốt phân bổ này', skipMission: 'Bỏ qua nhiệm vụ này', nextMission: 'Nhiệm vụ tiếp theo',
    details: 'Chi tiết kết quả · biểu đồ các phân bổ', detailsClose: 'Đóng chi tiết kết quả', island: 'Xem trên bản đồ',
    share: 'Lưu kết quả thành ảnh', data: 'Dữ liệu và giới hạn', home: 'Về màn hình đầu', pop: '40.204 người',
    remove: 'Bớt một ngày khám ở Uidang', add: 'Thêm một ngày khám cho Sinpung', min10: '10 phút', min15: '15 phút',
    verdict: /(Đạt|Chưa đạt) mục tiêu/, file: /^ngay-kham-trong-tam-voi_ket-qua_\d{4}-\d{2}-\d{2}_Nhóm_4\.png$/, group: 'Nhóm 4',
    mean: /\d,\d ngày\/tuần/, limit: 'không có nghĩa là thực tế phải tăng thêm 5 ngày',
  },
}

/** 화면에 남은 한글(글자·aria-label·title·placeholder·alt·새긴 지명). 언어 단추의 「한국어」는 뺀다. dataPage = 출처 원문 이름(「…」·괄호 안)은 허용 */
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
    for (const el of document.querySelectorAll('[aria-label],[title],[placeholder],[alt],[data-emd-values]')) {
      if (skip(el)) continue
      for (const a of ['aria-label', 'title', 'placeholder', 'alt', 'data-emd-values']) {
        const v = el.getAttribute(a)
        if (v && H.test(strip(v))) out.push(`@${a} ${v.slice(0, 50)}`)
      }
    }
    return out
  }, dataPage)
  check(left.length === 0, `${label}: 한글이 남지 않음`, left.slice(0, 4).join(' | '))
}

/** 판 안의 글이 판 밖으로 나가거나(가로) 말줄임·숨김으로 잘리지 않는지 */
async function fitsCheck(page, label) {
  const bad = await page.evaluate(() => {
    const out = []
    const roots = document.querySelectorAll(
      '.finale-board, .finale-col, .panel, .share-sheet, .center-card, .corner-card, .hud-panel, .hud-left, .kpi-list, .world-result, .wf-top, .wf-table, .wf-end, .data-sheet, .hand, .corner-tools, .corner-bl, .finish, .start-corner, .key-panel, .mk-preview, .toasts, .mobile',
    )
    const vis = (el) => {
      const r = el.getBoundingClientRect()
      if (r.width < 2 || r.height < 2) return null
      const cs = getComputedStyle(el)
      if (cs.visibility === 'hidden' || el.closest('.sr-only')) return null
      // 닫힌 <details>의 내용은 그려지지 않는다(요약 줄만 보인다)
      const d = el.closest('details:not([open])')
      if (d && !el.closest('summary') && el !== d) return null
      return r
    }
    const nameOf = (el) => (typeof el.className === 'string' ? el.className : (el.className?.baseVal ?? '')).split(' ')[0] || el.tagName
    for (const root of roots) {
      const R = vis(root)
      if (!R) continue
      for (const el of root.querySelectorAll('*')) {
        // SVG 안쪽 도형(잘라 내는 바탕 그림·clipPath)은 그 SVG 상자만 본다
        if (el.closest('svg') && el.tagName.toLowerCase() !== 'svg') continue
        // 왼쪽 아래 단추에서 위로 펼치는 판(읽는 법·조작법)은 그 판 자체를 따로 잰다(.key-panel)
        if (root.classList.contains('corner-bl') && el.closest('.key-panel, .reading-key ul')) continue
        const r = vis(el)
        if (!r) continue
        const name = `${nameOf(root)} > ${nameOf(el)}`
        if (r.right > R.right + 1.5 || r.left < R.left - 1.5) out.push(`넘침 ${name} ${Math.round(r.left)}..${Math.round(r.right)} / ${Math.round(R.left)}..${Math.round(R.right)}`)
        const cs = getComputedStyle(el)
        if ((cs.textOverflow === 'ellipsis' || cs.overflowX === 'hidden' || cs.overflowX === 'clip') && el.scrollWidth > el.clientWidth + 1 && el.textContent.trim())
          out.push(`잘림 ${name} "${el.textContent.trim().slice(0, 30)}"`)
      }
    }
    // 글끼리 겹침: 판 안의 글 줄(텍스트 노드의 실제 줄 상자)이 서로 겹치지 않는다
    const sticky = (el, root) => {
      for (let e = el; e && e !== root; e = e.parentElement) if (['sticky', 'fixed'].includes(getComputedStyle(e).position)) return true
      return false
    }
    const boxes = []
    const seen = new Set()
    const modal = document.querySelector('.share-page, .data-page')
    for (const root of roots) {
      const RV = vis(root)
      if (!RV) continue
      const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
      while (w.nextNode()) {
        const n = w.currentNode
        if (!n.textContent.trim() || !n.parentElement || !vis(n.parentElement) || seen.has(n)) continue
        // 대화상자(결과 이미지·자료와 한계)가 열려 있으면 그 뒤(어두운 막 아래)의 글은 세지 않는다
        if (modal && !modal.contains(n)) continue
        seen.add(n)
        const range = document.createRange()
        range.selectNodeContents(n)
        // 판의 보이는 창 밖(스크롤로 가려진 곳)과 스크롤 위에 떠 있는 머리(sticky)는 겹침으로 세지 않는다
        if (sticky(n.parentElement, root)) continue
        for (const r of range.getClientRects())
          if (r.width > 1 && r.height > 1 && r.bottom > RV.top + 1 && r.top < RV.bottom - 1) boxes.push({ r, t: n.textContent.trim().slice(0, 24), el: n.parentElement, root })
      }
    }
    // 판 안에서도, 서로 다른 판 사이에서도(손 ↔ 왼쪽 아래 자료 줄 같은)
    for (let a = 0; a < boxes.length; a++)
      for (let b = a + 1; b < boxes.length; b++) {
        const A = boxes[a].r
        const B = boxes[b].r
        const ox = Math.min(A.right, B.right) - Math.max(A.left, B.left)
        const oy = Math.min(A.bottom, B.bottom) - Math.max(A.top, B.top)
        const cover = (x) => !!x.el.closest('.key-panel, .reading-key ul')
        if (cover(boxes[a]) !== cover(boxes[b])) continue
        if (ox > 2 && oy > 4 && boxes[a].el !== boxes[b].el) out.push(`겹침 ${nameOf(boxes[a].root)}·${nameOf(boxes[b].root)} "${boxes[a].t}" ↔ "${boxes[b].t}"`)
      }
    return [...new Set(out)]
  })
  check(bad.length === 0, `${label}: 판 밖으로 넘치거나 잘리거나 서로 겹친 글 없음`, bad.slice(0, 4).join(' | '))
}

async function langScreen(page, label, opts = {}) {
  await noHangul(page, label, opts.dataPage)
  await fitsCheck(page, label)
  if (opts.geometry !== false) await layoutGeometry(page, label, check, { overview: !!opts.overview })
}

/**
 * 판 도중 언어 바꾸기(설계안 6-30): 그 자리의 언어 고르기로 다른 언어로 갔다가 돌아와도 화면·배분·결과·되돌리기가 그대로인지.
 * where = 고르기가 있는 곳(오른쪽 위 도구 또는 S6 나란히 보기 머리), ready = 다시 그린 뒤 나타나야 할 요소
 */
async function midSwitch(page, tag, lang, where, ready, what) {
  const state = () => page.evaluate(() => document.querySelector('[data-testid="game-state"]')?.textContent ?? '')
  const before = await state()
  const undoBefore = await page.locator('.round-btn[aria-keyshortcuts]').count() > 0 ? await page.locator('.round-btn[aria-keyshortcuts]').getAttribute('aria-disabled') : 'none'
  const sel = page.locator(`${where} .lang-select select`)
  check((await sel.count()) === 1, `${tag} ${what}: 언어 고르기가 있음`)
  await sel.selectOption('ko')
  await page.waitForFunction(() => document.documentElement.lang === 'ko', null, { timeout: 15000 })
  await page.waitForSelector(ready)
  await page.waitForTimeout(600)
  const ko = await state()
  const focused = await page.evaluate((w) => document.activeElement === document.querySelector(`${w} .lang-select select`), where)
  check(ko === before, `${tag} ${what}: 한국어로 바꿔도 화면·배분·결과 그대로`, ko === before ? '' : `${before.slice(0, 120)} → ${ko.slice(0, 120)}`)
  check(focused, `${tag} ${what}: 다시 그린 뒤 포커스는 언어 고르기에`)
  check((await page.locator('canvas').count()) === 1, `${tag} ${what}: 무대 하나(다시 그림)`)
  await page.locator(`${where} .lang-select select`).selectOption(lang)
  await page.waitForFunction((l) => document.documentElement.lang === l, lang, { timeout: 15000 })
  await page.waitForSelector(ready)
  await page.waitForTimeout(600)
  const back = await state()
  check(back === before, `${tag} ${what}: 돌아와도 그대로`)
  if (undoBefore !== 'none') {
    const undoAfter = await page.locator('.round-btn[aria-keyshortcuts]').getAttribute('aria-disabled')
    check(undoAfter === undoBefore, `${tag} ${what}: 되돌리기 기록 유지`, `${undoBefore} → ${undoAfter}`)
  }
}

async function langRun(lang, width, height, full) {
  const L = LANG[lang]
  const browser = await chromium.launch({ channel: CHANNEL, headless: true, args: ['--use-angle=d3d11', '--enable-webgl'] })
  const ctx = await browser.newContext({ viewport: { width, height }, acceptDownloads: true })
  const page = await ctx.newPage()
  current = page
  const errors = []
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  page.on('pageerror', (e) => errors.push(String(e)))
  const tag = `${width}x${height} ${lang}`
  const pre = `${width}x${height}-${lang}`
  await page.goto(BASE)
  await page.waitForSelector('.center-card h1')
  check((await page.locator('#s0-title').innerText()) === '닿는 날' && (await page.evaluate(() => document.documentElement.lang)) === 'ko', `${tag} 언어: 처음은 한국어`)
  // 시작 화면 오른쪽 위 언어 단추(그 언어 이름으로 적힌 단추)
  await page.getByRole('radio', { name: L.name }).click()
  await page.waitForFunction((t) => document.querySelector('#s0-title')?.textContent === t, L.title, { timeout: 15000 })
  await page.waitForTimeout(1200)
  const docLang = await page.evaluate(() => [document.documentElement.lang, document.title])
  check(docLang[0] === lang && docLang[1].startsWith(L.title), `${tag} 언어: 문서 언어·탭 제목`, docLang.join(' | '))
  check(
    (await page.getByRole('radio', { name: L.name }).getAttribute('aria-checked')) === 'true' &&
      (await page.evaluate(() => document.activeElement?.getAttribute('data-lang'))) === lang,
    `${tag} 언어: 고른 단추가 눌린 상태, 포커스는 언어 단추에`,
  )
  check((await page.locator('canvas').count()) === 1, `${tag} S0: 무대 다시 그림(canvas 하나)`)
  await shot(page, `${pre}-s0-start`)
  await langScreen(page, `${tag} S0`, { overview: true })
  // 시작 화면 글(제목·질문·단계)은 판(data-occlude)이 아니라서 따로 본다: 말풍선을 덮지 않는다
  const heroHit = await page.evaluate(() => {
    const out = []
    const texts = [...document.querySelectorAll('.center-card.hero h1, .center-card.hero p, .center-card.hero li, .center-card.hero .actions, .start-corner, .start-legend li')]
    for (const t of texts) {
      // 문단의 빈 오른쪽이 아니라 실제로 글자가 있는 줄 상자
      const range = document.createRange()
      range.selectNodeContents(t)
      for (const a of range.getClientRects()) {
        if (a.width < 1) continue
        for (const m of document.querySelectorAll('.stage-anchors .anchor:not([style*="hidden"]) .mk-head')) {
          const b = m.getBoundingClientRect()
          if (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) out.push(`${t.tagName}「${t.textContent.slice(0, 16)}」 ↔ ${m.textContent.slice(0, 10)}`)
        }
      }
    }
    return [...new Set(out)]
  })
  check(heroHit.length === 0, `${tag} S0: 제목·안내 글이 말풍선을 덮지 않음`, heroHit.slice(0, 3).join(' | '))
  // 고른 언어는 이 브라우저에 남는다
  await page.reload()
  await page.waitForSelector('.center-card h1')
  check((await page.locator('#s0-title').innerText()) === L.title, `${tag} 언어: 새로고침 뒤에도 그 언어`)

  await page.getByRole('button', { name: L.start, exact: true }).click()
  for (let k = 0; k < 3; k++) {
    await page.waitForSelector('.corner-card')
    const text = await page.locator('.corner-card').innerText()
    if (k === 0) check(text.includes(L.pop) && text.includes('2026-08-31'), `${tag} S1-1: 인구 표기(그 언어의 숫자 구분)·기준일`, text.replace(/\n/g, ' ').slice(0, 140))
    await shot(page, `${pre}-s1-intro-${k + 1}`)
    await langScreen(page, `${tag} S1-${k + 1}`)
    await page.locator('.corner-card').getByRole('button', { name: L.next, exact: true }).click()
  }
  // 튜토리얼
  await page.waitForSelector('.marker.is-live')
  await settle(page)
  await langScreen(page, `${tag} S2-1`)
  await page.locator('.corner-card').getByRole('button', { name: L.next, exact: true }).click()
  await page.getByRole('radio', { name: L.min10 }).click()
  await settle(page)
  // 소식이 들어오는 움직임(약 0.26초)이 끝난 자리에서 잰다(한국어 판의 창 검사와 같은 0.45초)
  await page.waitForTimeout(450)
  if (full) await shot(page, `${pre}-s2-threshold-10`)
  await langScreen(page, `${tag} S2-2 10분`)
  await page.getByRole('radio', { name: L.min15 }).click()
  await settle(page)
  await page.locator('.corner-card').getByRole('button', { name: L.next, exact: true }).click()
  await page.getByRole('button', { name: L.remove }).click()
  await page.getByRole('button', { name: L.add }).click()
  await settle(page)
  if (full) await shot(page, `${pre}-s2-moved`)
  await langScreen(page, `${tag} S2-3`)
  await page.getByRole('button', { name: L.startMission }).click()
  // 미션 1
  await page.waitForSelector('#s3-title')
  if (full) await shot(page, `${pre}-s3-briefing`)
  await langScreen(page, `${tag} S3`, { geometry: false })
  await page.getByRole('button', { name: L.begin }).click()
  await page.waitForSelector('.mission-card')
  await page.waitForTimeout(250)
  await setAlloc(page, new Array(10).fill(0), boundary('boundary_m1_at'))
  if (full) await midSwitch(page, tag, lang, '.corner-tools', '.mission-card', 'S4 판 도중 언어 바꾸기')
  await page.mouse.move(8, height / 2)
  await panelTop(page)
  await shot(page, `${pre}-s4-play`)
  await langScreen(page, `${tag} S4`, { overview: true })
  // 미리보기 판(말풍선을 가리키면)
  await page.locator('.marker[data-j="3"] .mk-bubble').hover()
  await page.waitForSelector('.marker[data-j="3"] .mk-preview')
  if (full) await shot(page, `${pre}-s4-preview`)
  await fitsCheck(page, `${tag} S4 미리보기`)
  await page.mouse.move(8, height / 2)
  // 조작법 판(?)
  await page.keyboard.press('Shift+Slash')
  await page.waitForTimeout(300)
  if (full) await shot(page, `${pre}-s4-help`)
  await langScreen(page, `${tag} S4 조작법`, { geometry: false })
  await page.keyboard.press('Shift+Slash')
  await page.getByRole('button', { name: L.confirm }).click()
  await toSummary(page)
  const wr = await page.locator('.world-result').innerText()
  check(L.verdict.test(wr) && L.mean.test(wr), `${tag} S5: 판정·미션 지표(그 언어의 단위)`, wr.replace(/\n/g, ' ').slice(0, 140))
  await shot(page, `${pre}-s5-world`)
  await langScreen(page, `${tag} S5`)
  await page.getByRole('button', { name: L.details }).click()
  await page.waitForSelector('.panel .verdict')
  if (full) await shot(page, `${pre}-s5-debrief`)
  await langScreen(page, `${tag} S5 자세히`, { geometry: false })
  await page.locator('.panel').evaluate((el) => el.scrollTo(0, el.scrollHeight))
  if (full) await shot(page, `${pre}-s5-debrief-end`)
  await page.locator('.panel').getByRole('button', { name: L.detailsClose }).click()
  await page.waitForSelector('.world-result')
  await page.getByRole('button', { name: L.nextMission }).click()
  for (let n = 2; n <= 3; n++) {
    await page.waitForSelector('#s3-title')
    await page.locator('.center-card').getByRole('button', { name: L.skipMission }).click()
  }
  // S6 나란히 보기
  await page.waitForSelector('.finale-board')
  await page.waitForTimeout(900)
  check((await page.locator('.finale-col').count()) === 3, `${tag} S6: 세 배분 나란히`)
  if (full) await midSwitch(page, tag, lang, '.sheet-head', '.finale-board', 'S6 나란히 보기에서 언어 바꾸기')
  await shot(page, `${pre}-s6-three`)
  await langScreen(page, `${tag} S6 나란히`, { geometry: false })
  await page.locator('.panel').evaluate((el) => el.scrollTo(0, el.scrollHeight))
  if (full) await shot(page, `${pre}-s6-panel-end`)
  // 결과 이미지
  const shareBtn = page.getByRole('button', { name: L.share })
  await shareBtn.click()
  await page.waitForSelector('.share-preview img')
  await page.locator('.share-name input').fill(L.group)
  await page.waitForSelector('.share-preview:not(.is-busy) img')
  await page.waitForTimeout(500)
  const iw = await page.locator('.share-preview img').evaluate((img) => [img.naturalWidth, img.naturalHeight])
  check(iw[0] === 2400 && iw[1] > 1300 && iw[1] < 1700, `${tag} 결과 이미지: 2400 px 폭 PNG 미리보기`, iw.join('×'))
  await shot(page, `${pre}-share`)
  await langScreen(page, `${tag} 결과 이미지 대화상자`, { geometry: false })
  const [dl] = await Promise.all([page.waitForEvent('download'), page.locator('.share-actions .btn-primary').click()])
  const fname = dl.suggestedFilename()
  const fpath = new URL(`${pre}-result.png`, OUT).pathname.replace(/^\/([A-Za-z]:)/, '$1')
  await dl.saveAs(decodeURIComponent(fpath))
  const head = readFileSync(decodeURIComponent(fpath)).subarray(0, 8).toString('hex')
  check(L.file.test(fname) && head === '89504e470d0a1a0a', `${tag} 결과 이미지: PNG 내려받기(파일 이름에 날짜·모둠)`, fname)
  const said = await page.waitForFunction(() => (document.querySelector('.share-status')?.textContent ?? '').trim().length > 0, null, { timeout: 2000 }).then(() => true, () => false)
  check(said, `${tag} 결과 이미지: 저장 안내 한 줄(라이브 영역)`)
  await page.keyboard.press('Escape')
  check((await page.locator('.share-page').count()) === 0 && (await page.locator('.finale-board').count()) === 1, `${tag} 결과 이미지: Esc는 대화상자만 닫는다(나란히 보기 그대로)`)
  check(await shareBtn.evaluate((b) => b === document.activeElement), `${tag} 결과 이미지: 닫으면 연 단추로 포커스`)
  // 지도에서 보기(겹쳐 보기 → 미션 1)
  await page.getByRole('button', { name: L.island }).click()
  await page.waitForSelector('.wf-tabs')
  await page.waitForTimeout(700)
  await shot(page, `${pre}-s6-world`)
  await langScreen(page, `${tag} S6 겹쳐 보기`, { overview: true })
  await page.getByRole('tab').nth(1).click()
  await page.waitForTimeout(700)
  if (full) await shot(page, `${pre}-s6-focus`)
  await langScreen(page, `${tag} S6 미션 1`)
  // 자료와 한계
  await page.getByRole('button', { name: L.data }).first().click()
  await page.waitForSelector('#s8-title')
  const s8 = await page.locator('.data-sheet').innerText()
  check(s8.includes(L.limit) && s8.includes('2026-04-13') && s8.includes('행정안전부'), `${tag} S8: 한계 9번·기준일·출처 원문 이름`)
  if (full) await shot(page, `${pre}-s8-data`)
  await langScreen(page, `${tag} S8`, { dataPage: true })
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: L.home }).last().click()
  await page.waitForSelector('#s0-title')
  check((await page.locator('#s0-title').innerText()) === L.title, `${tag} 처음으로: 같은 언어`)
  check(await page.locator('#s0-title').evaluate((h) => h === document.activeElement), `${tag} 처음으로: 포커스는 제목(언어 단추가 아니다)`)
  await page.getByRole('radio', { name: '한국어' }).click()
  await page.waitForFunction(() => document.querySelector('#s0-title')?.textContent === '닿는 날', null, { timeout: 15000 })
  check((await page.evaluate(() => document.documentElement.lang)) === 'ko', `${tag} 언어: 한국어로 돌아오기`)
  check(errors.length === 0, `${tag} 콘솔·페이지 오류 없음`, errors.slice(0, 3).join(' | '))
  await browser.close()
}

/** 모바일 안내(390)도 언어를 고를 수 있고, 자료와 한계도 그 언어 */
async function langMobile() {
  const browser = await chromium.launch({ channel: CHANNEL, headless: true })
  const m = await browser.newPage({ viewport: { width: 390, height: 844 } })
  current = m
  await m.goto(BASE)
  await m.waitForSelector('.mobile')
  await m.getByRole('radio', { name: '한국어' }).focus()
  await m.keyboard.press('ArrowRight')
  await m.keyboard.press('ArrowRight')
  await m.waitForFunction(() => document.documentElement.lang === 'vi')
  check((await m.evaluate(() => document.activeElement?.getAttribute('data-lang'))) === 'vi', '390x844 vi: 방향키로 고른 뒤에도 포커스가 언어 단추에')
  check((await m.locator('.mobile').innerText()).includes('máy tính'), '390x844 vi: 모바일 안내가 베트남어')
  await shot(m, '390x844-vi-mobile')
  await noHangul(m, '390x844 vi 모바일 안내')
  await fitsCheck(m, '390x844 vi 모바일 안내')
  await m.getByRole('button', { name: 'Dữ liệu và giới hạn' }).click()
  await m.waitForSelector('#s8-title', { timeout: 5000 })
  await shot(m, '390x844-vi-data')
  await noHangul(m, '390x844 vi 자료와 한계', true)
  await layoutGeometry(m, '390x844 vi 자료와 한계', check)
  await browser.close()
}

/** 한 묶음이 예외로 멈춰도 그때까지의 결과와 멈춘 화면(fail-<묶음>.png)을 남기고 다음 묶음으로 간다. 종료 코드는 1 */
async function stage(name, fn) {
  if (ONLY && !ONLY.some((o) => name.startsWith(o))) return
  try {
    await fn()
  } catch (e) {
    fail(`${name}: 실행 중단`, String(e?.message ?? e).split('\n')[0])
    await current?.screenshot({ path: new URL(`fail-${name}.png`, OUT).pathname.replace(/^\/([A-Za-z]:)/, '$1') }).catch(() => {})
    await current?.context().browser()?.close().catch(() => {})
  }
}

await stage('1440x900', () => run(1440, 900, true))
await stage('1024x768', () => run(1024, 768, false))
await stage('1280x800-reduce', () => run(1280, 800, false, 'reduce'))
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
