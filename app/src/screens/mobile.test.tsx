/**
 * 휴대폰 안내와 계산 설명 다듬기(설계안 6-32). 실제 생성 데이터로 그린다.
 * 확인: 휴대폰 안내의 숫자가 계산 엔진 값과 같다, 참고 배분·미션 목표치는 보이지 않는다,
 * 지역 카드의 이웃 읍·면 안내는 자기 지소가 0일이고 평균이 0보다 클 때만, 고령·높이 문장이 자료와 맞는다.
 */

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'

import { copy, LIMITS_KO } from '../content/copy'
import type { AppData, Geometry, Landscape, Manifest, Scenario } from '../data/types'
import { people } from '../engine/format'
import { buildModel, computeKpis } from '../engine/kpi'
import { VERTICAL_EXAGGERATION } from '../stage/terrain'
import { RegionCard } from '../ui/PlayPanel'
import { MobileNotice, RotateNotice } from './Mobile'

const dataDir = resolve(__dirname, '../../public/data')
const read = <T,>(name: string): T => JSON.parse(readFileSync(resolve(dataDir, name), 'utf-8')) as T
const scenario = read<Scenario>('scenario.json')
const geometry = read<Geometry>('geometry.json')
const landscape = read<Landscape>('landscape.json')
const manifest = read<Manifest>('manifest.json')
const data: AppData = { scenario, geometry, landscape, manifest, terrain: new ArrayBuffer(0) }
const model = buildModel(scenario)
const now15 = computeKpis(model, scenario.current_allocation, 15)

afterEach(cleanup)

describe('휴대폰 안내(설계안 6-32)', () => {
  it('shows today’s real allocation with engine numbers, and no reference allocations or targets', () => {
    render(<MobileNotice lang="ko" onLang={() => {}} onData={() => {}} data={data} />)
    const zero = [...now15.villageDays].filter((d) => d < 1).length
    // 데이터 판본 r3의 확정 수치(지금 실제 10일, 15분): 62곳 · 15,217명
    expect(zero).toBe(62)
    expect(now15.zeroPop).toBe(15217)
    expect(document.body.textContent).toContain(copy.mobile.fact(zero, people(now15.zeroPop)))
    // 의료서비스 전체가 아니라 보건지소 의과 진료일이라는 것을 문장 안에서 밝힌다(2026-11-30 사용자 요청)
    expect(copy.mobile.fact(zero, '')).toContain('보건지소 의과 진료일')
    expect(copy.mobile.mapLabel(zero, '')).toContain('보건지소 의과 진료일')
    expect(screen.getByRole('img', { name: copy.mobile.mapLabel(zero, people(now15.zeroPop)) })).toBeTruthy()
    // 미션 비교 화면이 아니므로 가장 불리한 읍·면 점선은 없다
    expect(document.querySelectorAll('.minimap-worst')).toHaveLength(0)
    // 플레이할 곳 안내, 할 일 세 줄, 자료와 한계
    expect(document.body.textContent).toContain(copy.mobile.body)
    for (const s of copy.start.steps) expect(document.body.textContent).toContain(s)
    expect(screen.getByRole('button', { name: copy.dataAndLimits })).toBeTruthy()
    // 참고 배분(확정 뒤에만, 10-1)과 미션 목표치는 보이지 않는다
    const text = document.body.textContent ?? ''
    expect(text).not.toContain(people(landscape.missions.m3.target))
    expect(text).not.toContain('목표치')
    expect(text).not.toContain('참고 배분')
    // 3D 무대는 없다
    expect(document.querySelectorAll('canvas')).toHaveLength(0)
  })

  it('still offers language and data screens while the data is loading', () => {
    render(<MobileNotice lang="ko" onLang={() => {}} onData={() => {}} data={null} />)
    expect(document.querySelector('.minimap')).toBeNull()
    expect(screen.getByRole('button', { name: copy.dataAndLimits })).toBeTruthy()
    expect(screen.getByRole('radio', { name: '한국어' })).toBeTruthy()
  })

  it('rotate notice closes with its button and Escape', () => {
    let closed = 0
    const { unmount } = render(<RotateNotice onDismiss={() => closed++} />)
    expect(screen.getByRole('dialog', { name: copy.rotate.title })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: copy.rotate.dismiss }))
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(closed).toBe(2)
    unmount()
  })
})

describe('지역 카드: 이웃 읍·면 지소 안내(설계안 6-32)', () => {
  it('appears only when the district’s own clinic is closed and the average is above 0', () => {
    let shown = 0
    for (let m = 0; m < scenario.emds.length; m++) {
      const fj = scenario.facilities.findIndex((f) => f.emd === scenario.emds[m].id)
      const { unmount } = render(
        <RegionCard m={m} k={now15} t={15} scenario={scenario} model={model} alloc={scenario.current_allocation} populationDate="2026-08-31" onClose={() => {}} />,
      )
      const want = scenario.current_allocation[fj] <= 0 && now15.emdDays[m] > 0
      expect(document.querySelector('.region-neighbor') !== null).toBe(want)
      if (want) {
        expect(document.body.textContent).toContain(copy.region.neighbor(15))
        shown++
      }
      unmount()
    }
    // 지금 실제 배분에서는 자기 지소가 닫힌 읍·면 가운데 이웃 지소가 닿는 곳이 있다
    expect(shown).toBeGreaterThan(0)
  })
})

describe('계산 설명과 한계 문장이 자료와 맞는다(설계안 6-32)', () => {
  it('does not call village-level 65+ counts estimates (MOIS legal-dong data has them)', () => {
    const line = LIMITS_KO[5]
    expect(line).not.toContain('추정')
    expect(line).toContain('읍·면')
    // 원본 법정동 자료에 실제로 연령 칸이 있다
    const mois = readFileSync(resolve(__dirname, '../../../pipeline/sources/mois/mois_stdg_age_population_20260831.csv'))
    expect(mois.length).toBeGreaterThan(0)
  })

  it('states weekday-free summation, neighbors and the 5-day cap, matching the data rules', () => {
    expect(scenario.rules.resident_cap_days).toBe(5)
    const method = copy.dataPage.method.join(' ')
    expect(method).toContain('요일을 나누지 않고')
    expect(method).toContain('이웃 읍·면')
    expect(method).toContain(`주 ${scenario.rules.resident_cap_days}일까지만`)
    expect(copy.kpi.explain.meanDays(15)).toContain('요일 구분 없이')
  })

  it('names the terrain height exaggeration used by the stage', () => {
    expect(copy.dataPage.display.some((s) => s.includes(`${VERTICAL_EXAGGERATION}배`))).toBe(true)
  })
})
