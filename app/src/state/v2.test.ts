/**
 * v2 「다섯 번의 저녁」 핵심 엔진·상태·공유 코드·관찰 노트·0.3% 타협 검증.
 * 실제 공주시 데이터(scenario.json · landscape.json)로 검증한다.
 */

import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

import { lightCues } from '../audio/cues'
import type { Landscape, Scenario } from '../data/types'
import { canTransfer, remaining, total, transfer } from '../engine/allocation'
import { unreachableVillages } from '../engine/compare'
import { checkCompromise15 } from '../engine/compromise'
import { buildModel, computeKpis, nearestFacility } from '../engine/kpi'
import { planMove } from '../stage/lightPlan'
import { act3Ready, campaignReducer, initialCampaignState, showingReferenceAlloc } from './campaign'
import { DISCOVERY_IDS, type DiscoveryId, evaluateDiscoveries } from './discoveries'
import { makeEvaluate } from './results'
import { decodeShareCode, encodeShareCode, shareLinkFor } from './shareCode'

const dataDir = resolve(__dirname, '../../public/data')
const scenario = JSON.parse(readFileSync(resolve(dataDir, 'scenario.json'), 'utf-8')) as Scenario
const landscape = JSON.parse(readFileSync(resolve(dataDir, 'landscape.json'), 'utf-8')) as Landscape
const model = buildModel(scenario)
const evaluate = makeEvaluate(model, landscape)
const J = Object.fromEntries(scenario.facilities.map((f, j) => [f.id, j]))

describe('v2 allocation transfer & move light plan', () => {
  it('transfers 1 day atomically without changing total and respects [0, 5] bounds', () => {
    const cur = scenario.current_allocation
    expect(canTransfer(cur, J.uidang, J.banpo)).toBe(true)
    expect(canTransfer(cur, J.banpo, J.uidang)).toBe(false)
    expect(canTransfer(cur, J.uidang, J.uidang)).toBe(false)
    const moved = transfer(cur, J.uidang, J.banpo)
    expect(moved[J.uidang]).toBe(4)
    expect(moved[J.banpo]).toBe(1)
    expect(total(moved)).toBeCloseTo(total(cur), 6)
  })

  it('plans simultaneous retract + spread light and sound cues for a clinic-to-clinic move', () => {
    const cur = scenario.current_allocation
    const moved = transfer(cur, J.uidang, J.banpo)
    const before = computeKpis(model, cur, 15).villageDays
    const after = computeKpis(model, moved, 15).villageDays
    const plan = planMove(model, 7, J.uidang, J.banpo, 15, before, after, false)
    expect(plan.kind).toBe('move')
    expect(plan.fromJ).toBe(J.uidang)
    expect(plan.j).toBe(J.banpo)
    expect(plan.frontRetract).toBeDefined()
    expect(plan.arrivals.some((a) => a.gain)).toBe(true)
    expect(plan.arrivals.some((a) => !a.gain)).toBe(true)
    const cues = lightCues(plan, { level: 0, clinicPan: 0.3, fromPan: 0, villagePan: () => 0 })
    expect(cues.some((c) => c.name === 'retract')).toBe(true)
    expect(cues.some((c) => c.name === 'chamber')).toBe(true)
    expect(cues.some((c) => c.name === 'arrive')).toBe(true)
  })
})

describe('v2 village route inspector & 0.3% compromise', () => {
  it('all 8 unreachable villages at T=15 have nearest clinic <= 19.0 min (route geometry present)', () => {
    const blind = unreachableVillages(model, 15)
    expect(blind).toHaveLength(8)
    for (const i of blind) {
      const near = nearestFacility(model, i)
      expect(near.tenths).toBeGreaterThan(150)
      expect(near.tenths).toBeLessThanOrEqual(190)
    }
  })

  it('verifies a known 0.32% compromise allocation passes all three 15-day goals simultaneously', () => {
    const compromise = [1, 2, 0, 2, 2, 0, 3, 3, 0, 2]
    expect(total(compromise)).toBe(15)
    const check = checkCompromise15(computeKpis(model, compromise, 15), landscape)
    expect(check.meanOk).toBe(true)
    expect(check.worstOk).toBe(true)
    expect(check.cov3Ok).toBe(true)
    expect(check.allOk).toBe(true)

    const equal10 = [1, 1, 1, 1, 1, 1, 1, 1, 1, 1]
    expect(checkCompromise15(computeKpis(model, equal10, 15), landscape).allOk).toBe(false)
  })
})

describe('v2 share code encoder & decoder', () => {
  it('encodes and decodes compact 10-digit integer codes, custom T, URLs, and half-day real 10d', () => {
    const x = [1, 2, 0, 2, 2, 0, 3, 3, 0, 2]
    const code15 = encodeShareCode(15, 15, x)
    expect(code15).toBe('GJ15-1202203302')
    expect(decodeShareCode(code15)).toMatchObject({ budget: 15, T: 15, alloc: x, canonical: code15 })

    const code10 = encodeShareCode(15, 10, x)
    expect(code10).toBe('GJ15T10-1202203302')
    expect(decodeShareCode(`https://example.com/?code=${code10}`)).toMatchObject({ budget: 15, T: 10, alloc: x })

    const realCode = encodeShareCode(10, 15, scenario.current_allocation)
    expect(decodeShareCode(realCode)?.alloc).toEqual(scenario.current_allocation)

    // Rejects invalid budget, invalid threshold, or over-budget sum
    expect(decodeShareCode('GJ25-1202203302')).toBeNull()
    expect(decodeShareCode('GJ15T12-1202203302')).toBeNull()
    expect(decodeShareCode('GJ10-5555555555')).toBeNull()
    expect(decodeShareCode('invalid')).toBeNull()
  })
})

describe('v2 Field Notes (7 real-data discoveries)', () => {
  it('unlocks all 7 real-data discoveries under exact verified conditions', () => {
    const unlocked = new Set<DiscoveryId>()
    const run = (
      alloc: readonly number[],
      budget: number,
      T: 10 | 15 | 20,
      extra?: { village?: number | null; emd?: number | null; tried?: (10 | 15 | 20)[] },
    ) => {
      const found = evaluateDiscoveries(
        {
          scenario,
          model,
          landscape,
          alloc,
          budget,
          T,
          k: computeKpis(model, alloc, T),
          inspectedVillage: extra?.village ?? null,
          inspectedEmd: extra?.emd ?? null,
          triedThresholds: new Set(extra?.tried ?? [15]),
        },
        unlocked,
      )
      for (const id of found) unlocked.add(id)
    }

    // 1) equal 10d -> banpo_island, eight_blindspots, equal_paradox
    run([1, 1, 1, 1, 1, 1, 1, 1, 1, 1], 10, 15)
    expect(unlocked.has('banpo_island')).toBe(true)
    expect(unlocked.has('eight_blindspots')).toBe(true)
    expect(unlocked.has('equal_paradox')).toBe(true)

    // 2) compromise 15d -> neighbor_spillover (sagok=0, uidang=0) & compromise_03
    run([1, 2, 0, 2, 2, 0, 3, 3, 0, 2], 15, 15)
    expect(unlocked.has('neighbor_spillover')).toBe(true)
    expect(unlocked.has('compromise_03')).toBe(true)

    // 3) threshold_cliff
    run([1, 2, 0, 2, 2, 0, 3, 3, 0, 2], 15, 20, { tried: [10, 15, 20] })
    expect(unlocked.has('threshold_cliff')).toBe(true)

    // 4) twenty_day_limit
    run([3, 2, 1, 3, 3, 1, 3, 3, 0, 1], 20, 15)
    expect(unlocked.has('twenty_day_limit')).toBe(true)

    expect(unlocked.size).toBe(DISCOVERY_IDS.length)
  })
})

describe('v2 5-act carry-over campaign flow', () => {
  it('carries allocations smoothly across prologue -> act1 -> act2 (m1->m2->m3) -> act3 -> act4 -> act5', () => {
    let s = initialCampaignState(scenario.current_allocation)
    expect(s.screen).toBe('title')
    expect(s.numericPreview).toBe(false)

    // Prologue: drag uidang -> banpo
    s = campaignReducer(s, { type: 'START_PROLOGUE', current: scenario.current_allocation })
    s = campaignReducer(s, { type: 'MOVE', fromJ: J.uidang, toJ: J.banpo, prologueUidang: J.uidang, prologueBanpo: J.banpo })
    expect(s.prologueDone).toBe(true)
    expect(s.alloc[J.banpo]).toBe(1)
    expect(s.alloc[J.uidang]).toBe(4)

    // Act 1 keeps prologue allocation (10d)
    s = campaignReducer(s, { type: 'ENTER_ACT1', keepCurrent: true, current: scenario.current_allocation })
    expect(s.screen).toBe('act1')
    expect(s.budget).toBe(10)
    expect(s.alloc[J.banpo]).toBe(1)
    s = campaignReducer(s, { type: 'CONFIRM_ACT1' })
    expect(s.debrief?.kind).toBe('act1')
    expect(s.act1Alloc).toEqual(s.alloc)

    // Act 2-1 carries Act 1 10d and adds 5 assumed days to hand!
    s = campaignReducer(s, { type: 'ENTER_ACT2', mission: 'm1' })
    expect(s.screen).toBe('act2')
    expect(s.budget).toBe(15)
    expect(remaining(s.alloc, s.budget)).toBe(5)

    // Place all 5 assumed days and confirm 2-1
    for (let k = 0; k < 5; k++) s = campaignReducer(s, { type: 'INC', j: J.useong })
    expect(remaining(s.alloc, 15)).toBe(0)
    s = campaignReducer(s, { type: 'CONFIRM_ACT2', evaluate })
    expect(s.results.m1?.source).toBe('played')

    // Act 2-2 carries 2-1's full 15d allocation directly (no reset to 0!)
    const m1Alloc = [...s.alloc]
    s = campaignReducer(s, { type: 'ENTER_ACT2', mission: 'm2' })
    expect(s.act2Mission).toBe('m2')
    expect(s.alloc).toEqual(m1Alloc)
    expect(remaining(s.alloc, 15)).toBe(0)

    // Undo works on move
    s = campaignReducer(s, { type: 'MOVE', fromJ: J.useong, toJ: J.gyeryong })
    expect(s.alloc[J.gyeryong]).toBe(1)
    s = campaignReducer(s, { type: 'UNDO' })
    expect(s.alloc).toEqual(m1Alloc)

    // Act 3 threshold dial tracks visited thresholds
    s = campaignReducer(s, { type: 'ENTER_ACT3', current: scenario.current_allocation, referenceM2: landscape.missions.m2.reference.x })
    s = campaignReducer(s, { type: 'SET_THRESHOLD', T: 10 })
    s = campaignReducer(s, { type: 'SET_THRESHOLD', T: 20 })
    expect(s.triedThresholds).toEqual(expect.arrayContaining([10, 15, 20]))

    // Act 4 & Act 5 Lab slots + budget stepper
    s = campaignReducer(s, { type: 'ENTER_ACT4', tab: 'compromise' })
    expect(s.act4Tab).toBe('compromise')
    s = campaignReducer(s, { type: 'ENTER_ACT5', initialBudget: 18, initialT: 15 })
    expect(s.budget).toBe(18)
    s = campaignReducer(s, { type: 'SAVE_SLOT', slot: 'A' })
    expect(s.labSlots.A?.budget).toBe(18)
  })
})

describe('v2 phase-1 stabilization regressions', () => {
  const cur = scenario.current_allocation
  const k15 = (x: readonly number[]) => computeKpis(model, x, 15)
  const compOk = (x: readonly number[]) => checkCompromise15(k15(x), landscape).allOk

  it('never carries a 20-day lab allocation into Act 2 and refuses to confirm an over-budget allocation', () => {
    let s = initialCampaignState(cur)
    s = campaignReducer(s, { type: 'ENTER_ACT5', initialAlloc: [2, 2, 2, 2, 2, 2, 2, 2, 2, 2], initialBudget: 20, initialT: 15 })
    expect(total(s.alloc)).toBe(20)
    s = campaignReducer(s, { type: 'ENTER_ACT2', mission: 'm2', current: cur })
    expect(s.screen).toBe('act2')
    expect(total(s.alloc)).toBeLessThanOrEqual(15)
    expect(s.alloc.every((v) => Number.isInteger(v))).toBe(true)

    // 어떤 경로로든 15일을 넘은 배분은 확정하지 않는다(remaining < 0)
    const over = { ...s, alloc: [3, 3, 3, 3, 3, 1, 0, 0, 0, 0] }
    expect(remaining(over.alloc, 15)).toBeLessThan(0)
    expect(campaignReducer(over, { type: 'CONFIRM_ACT2', evaluate })).toBe(over)
    const over1 = { ...over, screen: 'act1' as const, budget: 10 }
    expect(campaignReducer(over1, { type: 'CONFIRM_ACT1' })).toBe(over1)
  })

  it('enters Act 3 without Act 2 records on the real 10-day allocation with budget 10', () => {
    let s = initialCampaignState(cur)
    s = campaignReducer(s, { type: 'ENTER_ACT3', current: cur, referenceM2: landscape.missions.m2.reference.x })
    expect(s.act3Source).toBe('current')
    expect(s.budget).toBe(10)
    expect(s.alloc).toEqual([...cur])
  })

  it('turns the bi-weekly 2.5/1.5 days into whole 2/2 days on entering Act 1 (also after the prologue move)', () => {
    let s = initialCampaignState(cur)
    s = campaignReducer(s, { type: 'ENTER_ACT1', current: cur })
    expect(s.alloc[J.sinpung]).toBe(2)
    expect(s.alloc[J.tancheon]).toBe(2)
    expect(total(s.alloc)).toBe(10)
    expect(s.alloc.every((v) => Number.isInteger(v))).toBe(true)

    s = initialCampaignState(cur)
    s = campaignReducer(s, { type: 'START_PROLOGUE', current: cur, fresh: true })
    s = campaignReducer(s, { type: 'MOVE', fromJ: J.uidang, toJ: J.banpo, prologueUidang: J.uidang, prologueBanpo: J.banpo })
    s = campaignReducer(s, { type: 'ENTER_ACT1', keepCurrent: true, current: cur })
    expect(s.alloc[J.banpo]).toBe(1)
    expect(s.alloc[J.uidang]).toBe(4)
    expect(s.alloc[J.sinpung]).toBe(2)
    expect(s.alloc[J.tancheon]).toBe(2)
    expect(total(s.alloc)).toBe(10)

    // 1막의 [실제 10일로]도 하루 단위로, 실험실은 실제 일정 그대로
    s = campaignReducer(s, { type: 'RESTORE_REAL', current: cur })
    expect(s.alloc[J.sinpung]).toBe(2)
    expect(s.alloc[J.tancheon]).toBe(2)
    const lab = campaignReducer({ ...s, screen: 'act5' }, { type: 'RESTORE_REAL', current: cur })
    expect(lab.alloc).toEqual([...cur])
  })

  it('records the 0.3% compromise only for an exact 15-day whole-day allocation that passes all three goals', () => {
    const good = [1, 2, 0, 2, 2, 0, 3, 3, 0, 2]
    expect(compOk(good)).toBe(true)
    let s = campaignReducer(initialCampaignState(cur), { type: 'ENTER_ACT4', tab: 'compromise' })

    const fourteen = [1, 2, 0, 2, 2, 0, 3, 2, 0, 2]
    expect(total(fourteen)).toBe(14)
    const s14 = { ...s, alloc: fourteen }
    expect(campaignReducer(s14, { type: 'SAVE_COMPROMISE', check: () => true }).compromiseAlloc).toBeNull()

    const half = [1, 2, 0.5, 2, 2, 0, 3, 2.5, 0, 2]
    expect(total(half)).toBe(15)
    const sHalf = { ...s, alloc: half }
    expect(campaignReducer(sHalf, { type: 'SAVE_COMPROMISE', check: () => true }).compromiseAlloc).toBeNull()

    s = { ...s, alloc: good }
    s = campaignReducer(s, { type: 'SAVE_COMPROMISE', check: compOk })
    expect(s.compromiseAlloc).toEqual(good)
  })

  it('does not open field notes for scenes the player did not make', () => {
    const run = (alloc: readonly number[], budget: number, T: 10 | 15 | 20, tried: (10 | 15 | 20)[] = [15]) =>
      evaluateDiscoveries(
        {
          scenario,
          model,
          landscape,
          alloc,
          budget,
          T,
          k: computeKpis(model, alloc, T),
          inspectedVillage: null,
          inspectedEmd: null,
          triedThresholds: new Set(tried),
        },
        new Set(),
      )
    // 실제 10일 배분 그대로(타이틀 → 첫 저녁)에서는 경계를 넘는 불빛이 저절로 열리지 않는다
    expect(run(cur, 10, 15)).not.toContain('neighbor_spillover')
    // 하루 단위로 맞춘 1막 시작 배분도 마찬가지
    const act1Start = campaignReducer(initialCampaignState(cur), { type: 'ENTER_ACT1', current: cur }).alloc
    expect(run(act1Start, 10, 15)).not.toContain('neighbor_spillover')
    // 빈 지도(0일)로 세 기준을 눌러도 10분의 절벽은 열리지 않는다
    expect(run(new Array(10).fill(0), 15, 20, [10, 15, 20])).not.toContain('threshold_cliff')
    // 20분 화면의 20일 배분은 20일의 어둠을 열지 않는다(15분 바닥 도달이 조건)
    const twenty = [3, 2, 1, 3, 3, 1, 3, 3, 0, 1]
    expect(run(twenty, 20, 20)).not.toContain('twenty_day_limit')
    expect(run(twenty, 20, 15)).toContain('twenty_day_limit')
    // 10분 화면·0.5일 배분은 0.3%의 타협을 열지 않는다
    const good = [1, 2, 0, 2, 2, 0, 3, 3, 0, 2]
    expect(run(good, 15, 10)).not.toContain('compromise_03')
    expect(run([1, 2, 0.5, 2, 2, 0, 3, 2.5, 0, 2], 15, 15)).not.toContain('compromise_03')
  })

  it('rejects broken share codes (bad percent-encoding, empty comma tokens)', () => {
    expect(decodeShareCode('?code=%ZZ')).toBeNull()
    expect(decodeShareCode('http://[bad?code=%ZZ')).toBeNull()
    expect(decodeShareCode('GJ10-1,,,,,,,,,')).toBeNull()
    expect(decodeShareCode('GJ10-0,1,1.5,0,0,5,0,0,0,2.5')?.alloc).toEqual([0, 1, 1.5, 0, 0, 5, 0, 0, 0, 2.5])
  })

  it('restores alloc, budget and T together when undoing a lab slot load', () => {
    let s = campaignReducer(initialCampaignState(cur), {
      type: 'ENTER_ACT5',
      initialAlloc: [2, 2, 2, 2, 2, 2, 2, 2, 2, 2],
      initialBudget: 20,
      initialT: 20,
    })
    s = campaignReducer(s, { type: 'SAVE_SLOT', slot: 'A' })
    s = campaignReducer(s, { type: 'SET_BUDGET', budget: 12 })
    s = campaignReducer(s, { type: 'SET_THRESHOLD', T: 10 })
    s = campaignReducer(s, { type: 'CLEAR_ALL' })
    const before = { alloc: [...s.alloc], budget: s.budget, T: s.T }
    expect(before).toEqual({ alloc: new Array(10).fill(0), budget: 12, T: 10 })
    s = campaignReducer(s, { type: 'LOAD_SLOT', slot: 'A' })
    expect([s.budget, s.T, total(s.alloc)]).toEqual([20, 20, 20])
    s = campaignReducer(s, { type: 'UNDO' })
    expect({ alloc: s.alloc, budget: s.budget, T: s.T }).toEqual(before)
  })

  it('re-checks the prologue step on undo and starts a clean new run from the title', () => {
    let s = campaignReducer(initialCampaignState(cur), { type: 'START_PROLOGUE', current: cur, fresh: true })
    s = campaignReducer(s, { type: 'MOVE', fromJ: J.uidang, toJ: J.banpo, prologueUidang: J.uidang, prologueBanpo: J.banpo })
    expect(s.prologueDone).toBe(true)
    s = campaignReducer(s, { type: 'UNDO', prologueUidang: J.uidang, prologueBanpo: J.banpo })
    expect(s.prologueDone).toBe(false)

    const played = {
      ...s,
      act1Alloc: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
      compromiseAlloc: [1, 2, 0, 2, 2, 0, 3, 3, 0, 2],
      triedThresholds: [15, 10] as (10 | 15 | 20)[],
      results: { m1: evaluate('m1', landscape.missions.m1.reference.x, 'played', 1) },
      attempts: { m1: 1, m2: 0, m3: 0 },
    }
    const again = campaignReducer(played, { type: 'START_PROLOGUE', current: cur })
    expect(again.results.m1).toBeDefined()
    const fresh = campaignReducer(played, { type: 'START_PROLOGUE', current: cur, fresh: true })
    expect(fresh.results).toEqual({})
    expect(fresh.act1Alloc).toBeNull()
    expect(fresh.compromiseAlloc).toBeNull()
    expect(fresh.triedThresholds).toEqual([15])
    expect(fresh.attempts).toEqual({ m1: 0, m2: 0, m3: 0 })
  })
})

describe('v2 field notes ignore layouts the player only looked at', () => {
  it('does not open layout-based notes for an un-played reference layout (Act 3 reference tab)', () => {
    const ref = landscape.missions.m1.reference.x
    const found = evaluateDiscoveries(
      {
        scenario,
        model,
        landscape,
        alloc: ref,
        budget: 15,
        T: 15,
        k: computeKpis(model, ref, 15),
        inspectedVillage: null,
        inspectedEmd: null,
        triedThresholds: new Set([15]),
        playerMade: false,
      },
      new Set(),
    )
    expect(found).not.toContain('neighbor_spillover')
    expect(found).not.toContain('compromise_03')
    expect(found).not.toContain('banpo_island')
  })
})

describe('v2 review fixes (2026-12-04): reference layouts and the Act 3 gate', () => {
  const cur = scenario.current_allocation
  const refM2 = landscape.missions.m2.reference.x

  it('marks the Act 4 compromise start as a reference layout when nothing was confirmed, until the player changes it', () => {
    let s = initialCampaignState(cur)
    s = campaignReducer(s, { type: 'ENTER_ACT4' })
    s = campaignReducer(s, { type: 'SET_ACT4_TAB', tab: 'compromise', fallbackAlloc: refM2 })
    expect(s.alloc).toEqual(refM2)
    expect(showingReferenceAlloc(s)).toBe(true)
    // 한 칸이라도 옮기면 플레이어 배분, 되돌리면 다시 참고 배분 그대로
    const from = s.alloc.findIndex((v) => v > 0)
    const to = s.alloc.findIndex((v, j) => j !== from && v < 5)
    s = campaignReducer(s, { type: 'MOVE', fromJ: from, toJ: to })
    expect(showingReferenceAlloc(s)).toBe(false)
    s = campaignReducer(s, { type: 'UNDO' })
    expect(showingReferenceAlloc(s)).toBe(true)
  })

  it('treats a confirmed 2-2 layout as player-made in the compromise tab', () => {
    let s = initialCampaignState(cur)
    s = campaignReducer(s, { type: 'ENTER_ACT2', mission: 'm2', carryFrom: refM2 })
    s = campaignReducer(s, { type: 'CONFIRM_ACT2', evaluate })
    s = campaignReducer(s, { type: 'ENTER_ACT4' })
    s = campaignReducer(s, { type: 'SET_ACT4_TAB', tab: 'compromise', fallbackAlloc: refM2 })
    expect(s.alloc).toEqual(refM2)
    expect(showingReferenceAlloc(s)).toBe(false)
  })

  it('keeps the reference mark when the lab opens on a reference layout, and drops it for a played one', () => {
    let s = initialCampaignState(cur)
    s = campaignReducer(s, { type: 'ENTER_ACT5', initialAlloc: refM2, initialBudget: 15, initialT: 15, fromReference: true })
    expect(showingReferenceAlloc(s)).toBe(true)
    s = campaignReducer(s, { type: 'SET_BUDGET', budget: 16 })
    expect(showingReferenceAlloc(s)).toBe(true)
    s = campaignReducer(s, { type: 'INC', j: 0 })
    expect(showingReferenceAlloc(s)).toBe(false)
    s = campaignReducer(s, { type: 'ENTER_ACT5', initialAlloc: refM2, initialBudget: 15, initialT: 15, fromReference: false })
    expect(showingReferenceAlloc(s)).toBe(false)
    s = campaignReducer(s, { type: 'LOAD_COMPROMISE_BASE', alloc: refM2, fromReference: true })
    expect(showingReferenceAlloc(s)).toBe(true)
  })

  it('opens Act 4 from Act 3 only after both 10 and 20 minutes were tried in this Act 3 visit', () => {
    let s = initialCampaignState(cur)
    // 실험실에서 10·20분을 먼저 눌러 봐도 3막 조건은 새로 센다
    s = campaignReducer(s, { type: 'ENTER_ACT5' })
    s = campaignReducer(s, { type: 'SET_THRESHOLD', T: 10 })
    s = campaignReducer(s, { type: 'SET_THRESHOLD', T: 20 })
    s = campaignReducer(s, { type: 'ENTER_ACT3', current: cur, referenceM2: refM2 })
    expect(act3Ready(s)).toBe(false)
    s = campaignReducer(s, { type: 'SET_THRESHOLD', T: 10 })
    expect(act3Ready(s)).toBe(false)
    s = campaignReducer(s, { type: 'SET_THRESHOLD', T: 20 })
    expect(act3Ready(s)).toBe(true)
    // 관찰 노트용 전체 기록은 그대로 쌓인다
    expect(s.triedThresholds).toEqual(expect.arrayContaining([10, 15, 20]))
  })

  it('marks an un-confirmed Act 3 branch as a reference layout that stays marked on a top-bar jump to the lab', () => {
    let s = initialCampaignState(cur)
    s = campaignReducer(s, { type: 'ENTER_ACT3', current: cur, referenceM2: refM2 })
    s = campaignReducer(s, {
      type: 'SET_ACT3_SOURCE',
      source: 'm1',
      current: cur,
      references: { m1: landscape.missions.m1.reference.x, m2: refM2, m3: landscape.missions.m3.reference.x },
    })
    expect(showingReferenceAlloc(s)).toBe(true)
    s = campaignReducer(s, { type: 'ENTER_ACT5' })
    expect(s.alloc).toEqual(landscape.missions.m1.reference.x)
    expect(showingReferenceAlloc(s)).toBe(true)
  })
})

describe('v2 review fixes (2026-12-04): low-severity items', () => {
  const cur = scenario.current_allocation

  it('builds share links with only the code (and the screen language), never the kiosk flag', () => {
    expect(shareLinkFor('GJ15-1202203302', 'https://geoleobom.kr/play/?kiosk=1&lang=vi&code=OLD#x')).toBe(
      'https://geoleobom.kr/play/?lang=vi&code=GJ15-1202203302',
    )
    expect(shareLinkFor('GJ10-1111111111', 'http://localhost:5199/?kiosk=1')).toBe('http://localhost:5199/?code=GJ10-1111111111')
  })

  it('counts a time threshold for the 10-minute cliff note only while some clinic has a day', () => {
    let s = initialCampaignState(cur)
    s = campaignReducer(s, { type: 'ENTER_ACT5', initialAlloc: cur, initialBudget: 15, initialT: 15 })
    s = campaignReducer(s, { type: 'CLEAR_ALL' })
    s = campaignReducer(s, { type: 'SET_THRESHOLD', T: 10 })
    s = campaignReducer(s, { type: 'SET_THRESHOLD', T: 20 })
    s = campaignReducer(s, { type: 'SET_THRESHOLD', T: 15 })
    s = campaignReducer(s, { type: 'INC', j: J.banpo })
    expect(s.triedThresholds).not.toContain(10)
    expect(s.triedThresholds).not.toContain(20)
    // 하루라도 놓인 지도에서 바꾼 기준은 센다(지도에 하루를 놓는 순간의 기준도 센다)
    s = campaignReducer(s, { type: 'SET_THRESHOLD', T: 10 })
    expect(s.triedThresholds).toContain(10)
    s = campaignReducer(s, { type: 'CLEAR_ALL' })
    s = campaignReducer(s, { type: 'SET_THRESHOLD', T: 20 })
    expect(s.triedThresholds).not.toContain(20)
    s = campaignReducer(s, { type: 'INC', j: J.banpo })
    expect(s.triedThresholds).toContain(20)
  })

  it('keeps the prologue move when Act 1 is entered with keepCurrent (top bar from the prologue)', () => {
    let s = initialCampaignState(cur)
    s = campaignReducer(s, { type: 'START_PROLOGUE', current: cur, fresh: true })
    s = campaignReducer(s, { type: 'MOVE', fromJ: J.uidang, toJ: J.banpo, prologueUidang: J.uidang, prologueBanpo: J.banpo })
    s = campaignReducer(s, { type: 'ENTER_ACT1', keepCurrent: true, current: cur })
    expect(s.alloc[J.banpo]).toBe(1)
    expect(s.alloc[J.uidang]).toBe(4)
  })
})
