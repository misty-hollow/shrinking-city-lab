/**
 * 5막 「공주 실험실」(LabHud).
 *
 * - 총 진료일 10~20일 스텝퍼(실제 10일 + 가정 N일 분해 표시)
 * - 기준 시간 10·15·20분 전환
 * - 계산 예측(숫자 미리보기) 토글(사용자 결정 #1)
 * - 참고 배분 유령 탑 비교
 * - 슬롯 A/B/C 저장·불러오기
 * - 서버 없는 공유 코드(GJ15-...) 생성·복사 및 친구 코드 붙여넣기 1:1 겹쳐 비교
 */

import { useState } from 'react'

import { copy } from '../content/copy'
import type { Scenario } from '../data/types'
import { overBudget } from '../engine/allocation'
import { allocShort, people, weekDays } from '../engine/format'
import { type Kpis, type Model, type Threshold, computeKpis } from '../engine/kpi'
import type { CampaignState, CompareCodeState, LabGhost, SlotKey } from '../state/campaign'
import { MAX_LAB_BUDGET, MIN_LAB_BUDGET, decodeShareCode, encodeShareCode, shareLinkFor } from '../state/shareCode'
import { Badge } from '../ui/common'

interface Props {
  state: CampaignState
  scenario: Scenario
  model: Model
  liveK: Kpis
  onBudget(b: number): void
  onThreshold(t: Threshold): void
  onToggleNumeric(): void
  onGhost(g: LabGhost): void
  onSaveSlot(slot: SlotKey): void
  onLoadSlot(slot: SlotKey): void
  onCompareCode(c: CompareCodeState | null): void
}

export function LabHud(p: Props) {
  const { state, model, liveK } = p
  const [inputCode, setInputCode] = useState(state.compareCode?.code ?? '')
  const [codeError, setCodeError] = useState(false)
  const [copiedKey, setCopiedKey] = useState<'code' | 'link' | null>(null)
  /** 클립보드를 쓸 수 없을 때(권한·http 등) 직접 복사할 글 */
  const [copyFailText, setCopyFailText] = useState<string | null>(null)

  // 총량보다 많이 놓인 배분은 코드로 만들 수 없다(decode가 거부) — 총량을 맞출 때까지 복사를 막는다
  const overDays = overBudget(state.alloc, state.budget)
  const isOver = overDays > 0
  const myCode = isOver ? '' : encodeShareCode(state.budget, state.T, state.alloc)

  const doCopy = async (text: string, key: 'code' | 'link') => {
    try {
      await navigator.clipboard.writeText(text)
      setCopyFailText(null)
      setCopiedKey(key)
      window.setTimeout(() => setCopiedKey(null), 1800)
    } catch {
      // 클립보드 권한이 없으면 아무 일도 없는 것처럼 보이지 않게, 직접 고를 수 있는 글로 보여 준다
      setCopiedKey(null)
      setCopyFailText(text)
    }
  }

  const applyCode = () => {
    const dec = decodeShareCode(inputCode)
    if (!dec) {
      setCodeError(true)
      return
    }
    setCodeError(false)
    p.onCompareCode({ code: dec.canonical, budget: dec.budget, T: dec.T, alloc: dec.alloc })
  }

  // 1:1 비교: 같은 기준 시간(state.T)에서 마을별 실제 진료일 차이를 그대로 센다(0.5일 차이도 포함)
  const compareK = state.compareCode ? computeKpis(model, state.compareCode.alloc, state.T) : null
  let higher = 0
  let lower = 0
  if (compareK) {
    for (let i = 0; i < model.nV; i++) {
      const a = liveK.villageDays[i]
      const b = compareK.villageDays[i]
      if (a - b > 1e-6) higher++
      else if (b - a > 1e-6) lower++
    }
  }
  const compareSame = compareK ? model.nV - higher - lower : 0

  return (
    <aside className="v2-hud-card v2-lab-card" data-occlude>
      <div className="v2-hud-top">
        <span className="v2-eyebrow" data-screen-heading tabIndex={-1}>
          {copy.v2.act5.eyebrow}
        </span>
        {state.budget === 10 ? (
          <Badge cls="REAL_DATA">{copy.v2.act5.budgetNote(10)}</Badge>
        ) : (
          <Badge cls="SIMULATION_ASSUMPTION">{copy.v2.act5.budgetNote(state.budget)}</Badge>
        )}
      </div>

      {/* 총 진료일 10~20일 스텝퍼 & 기준 시간 */}
      <div className="v2-lab-row">
        <div className="v2-lab-block">
          <span className="small">{copy.v2.act5.budgetLabel}</span>
          <div className="v2-stepper">
            <button
              type="button"
              className="btn btn-small"
              disabled={state.budget <= MIN_LAB_BUDGET}
              onClick={() => p.onBudget(state.budget - 1)}
              aria-label={copy.v2.act5.budgetDec}
            >
              −
            </button>
            <strong className="num">{copy.v2.act5.budgetUnit(state.budget)}</strong>
            <button
              type="button"
              className="btn btn-small"
              disabled={state.budget >= MAX_LAB_BUDGET}
              onClick={() => p.onBudget(state.budget + 1)}
              aria-label={copy.v2.act5.budgetInc}
            >
              +
            </button>
          </div>
        </div>

        <div className="v2-lab-block">
          <span className="small">{copy.threshold.label}</span>
          <div className="v2-pill-row">
            {([10, 15, 20] as const).map((t) => (
              <button
                key={t}
                type="button"
                className={`toggle btn-small${state.T === t ? ' is-on' : ''}`}
                aria-pressed={state.T === t}
                onClick={() => p.onThreshold(t)}
              >
                {copy.threshold.option(t)}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 핵심 실시간 수치 3개 */}
      <div className="v2-lab-kpis num">
        <div>
          <span className="small">{copy.kpi.meanDays}</span>
          <strong>{weekDays(liveK.meanDays)}</strong>
        </div>
        <div>
          <span className="small">{copy.kpi.worst}</span>
          <strong>
            {p.scenario.emds[liveK.worstEmd].name} {weekDays(liveK.worstEmdDays)}
          </strong>
        </div>
        <div>
          <span className="small">{copy.kpi.cov3}</span>
          <strong>{people(liveK.cov3Pop)}</strong>
        </div>
      </div>

      {/* 계산 예측(숫자 미리보기) + 참고 배분 유령 탑 */}
      <div className="v2-lab-toggles">
        <label className="v2-check-toggle">
          <input type="checkbox" checked={state.numericPreview} onChange={p.onToggleNumeric} />
          <span>
            <strong>{copy.v2.act5.numericPreview}</strong>
            <small>{copy.v2.act5.numericPreviewHint}</small>
          </span>
        </label>

        <div className="v2-lab-block">
          <span className="small">{copy.v2.act5.ghostLabel}</span>
          <select
            className="select v2-lab-select"
            value={state.labGhost}
            onChange={(e) => p.onGhost(e.target.value as LabGhost)}
            aria-label={copy.v2.act5.ghostLabel}
          >
            <option value="none">{copy.v2.act5.ghostNone}</option>
            <option value="current">{copy.v2.act5.ghostCurrent}</option>
            <option value="m1">{copy.v2.act5.ghostM1}</option>
            <option value="m2">{copy.v2.act5.ghostM2}</option>
            <option value="m3">{copy.v2.act5.ghostM3}</option>
          </select>
        </div>
      </div>

      {/* 슬롯 A/B/C */}
      <div className="v2-lab-slots">
        <span className="small">{copy.v2.act5.slotsTitle}</span>
        <div className="v2-slot-grid">
          {(['A', 'B', 'C'] as const).map((k) => {
            const slot = state.labSlots[k]
            return (
              <div key={k} className="v2-slot-cell">
                <button type="button" className="btn btn-small" onClick={() => p.onSaveSlot(k)}>
                  {copy.v2.act5.slotSave(k)}
                </button>
                <button type="button" className="btn btn-small" disabled={!slot} onClick={() => p.onLoadSlot(k)}>
                  {slot ? copy.v2.act5.slotLoadWith(k, slot.budget) : copy.v2.act5.slotEmpty}
                </button>
              </div>
            )
          })}
        </div>
      </div>

      {/* 공유 코드 1:1 겹쳐 비교 */}
      <div className="v2-lab-share">
        <span className="small">{copy.v2.act5.shareTitle}</span>
        <p className="small v2-share-help">{copy.v2.act5.shareHelp}</p>

        <div className={`v2-code-box${isOver ? ' is-disabled' : ''}`}>
          <code className="mono">{isOver ? '—' : myCode}</code>
          <button type="button" className="btn btn-small" disabled={isOver} onClick={() => void doCopy(myCode, 'code')}>
            {copiedKey === 'code' ? copy.v2.act5.copied : copy.v2.act5.copyCode}
          </button>
          <button type="button" className="btn btn-small" disabled={isOver} onClick={() => void doCopy(shareLinkFor(myCode), 'link')}>
            {copiedKey === 'link' ? copy.v2.act5.copied : copy.v2.act5.copyLink}
          </button>
        </div>
        {isOver && <p className="small v2-code-err">{copy.v2.act5.overNote(allocShort(overDays))}</p>}
        {copyFailText && !isOver && (
          <p className="small v2-code-err" role="status">
            {copy.v2.act5.copyFailed} <code className="mono v2-copy-fallback">{copyFailText}</code>
          </p>
        )}

        <div className="v2-compare-input">
          <input
            type="text"
            className="v2-text-input mono"
            value={inputCode}
            placeholder={copy.v2.act5.comparePlaceholder}
            aria-label={copy.v2.act5.shareTitle}
            onChange={(e) => {
              setInputCode(e.target.value)
              setCodeError(false)
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') applyCode()
            }}
          />
          <button type="button" className="btn btn-small" onClick={applyCode}>
            {copy.v2.act5.compareApply}
          </button>
          {state.compareCode && (
            <button
              type="button"
              className="btn btn-small"
              onClick={() => {
                setInputCode('')
                p.onCompareCode(null)
              }}
            >
              {copy.v2.act5.compareClear}
            </button>
          )}
        </div>
        {codeError && <p className="small v2-code-err">{copy.v2.act5.compareInvalid}</p>}
        {state.compareCode && compareK && (
          <>
            <p className="v2-compare-summary num">{copy.v2.act5.compareSummary(state.compareCode.code, higher, lower, compareSame)}</p>
            <p className="small">{copy.v2.act5.compareBasis(state.T)}</p>
          </>
        )}
      </div>
    </aside>
  )
}
