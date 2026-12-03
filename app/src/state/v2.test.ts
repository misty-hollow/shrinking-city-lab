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
import { campaignReducer, initialCampaignState } from './campaign'
import { DISCOVERY_IDS, type DiscoveryId, evaluateDiscoveries } from './discoveries'
import { makeEvaluate } from './results'
import { decodeShareCode, encodeShareCode } from './shareCode'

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
