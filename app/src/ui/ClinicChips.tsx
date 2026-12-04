/**
 * v2 지소 칩(설계안 v2.0 §3): 확대된 3D 진료등 탑 위에 얇게 떠 있는 이름 + 5점 칩.
 *
 * - 기본 상태에서는 3D 등불 탑과 섬 풍경이 주인공이라 칩을 작고 차분하게 둔다(미운영 지소는 한 단계 더 흐리게).
 * - 조작 세 가지가 서로 부딪히지 않고 자연스럽게 공존한다:
 *   1) 끌기(드래그): 운영 중인 지소 칩을 눌러 6px 이상 끌면 불씨를 바로 들어 다른 지소에 놓거나(1일 이동) 트레이에 덜어낸다.
 *   2) 누르기(클릭·탭): 손에 남은 불씨가 있으면 바로 +1일(태블릿·데스크톱 빠른 배치), 남은 불씨가 없거나 선택된 지소는
 *      칩 바로 위에 안정적인 [−] / [+] 조절 바가 열려 겹침·클릭 통과 없이 세밀히 조정한다.
 *   3) 오른쪽 클릭: 언제든 바로 −1일. 키보드(Tab, + −, ← →, ↑ ↓)도 그대로 지원한다.
 * - 미리보기 원칙(사용자 결정 #1): 기본 캠페인에서는 3D 지도 위 공간 단서(길의 빛 + 마을 윤곽)만 보여 주고,
 *   숫자 미리보기 카드는 실험실/보조 모드에서 `showNumericPreview`가 켜졌을 때만 뜬다.
 */

import type React from 'react'
import { useRef } from 'react'

import { copy } from '../content/copy'
import type { Scenario } from '../data/types'
import { allocDays } from '../engine/format'
import type { Pop } from './Markers'
import type { PreviewInfo } from './preview'

export interface ClinicChipsProps {
  scenario: Scenario
  order: number[]
  alloc: readonly number[]
  ghost?: readonly number[] | null
  interactive: boolean
  remaining: number
  selectedFacility: number | null
  dragOrigin: number | null
  dragTarget: number | null
  allowed(j: number): { inc: boolean; dec: boolean }
  /** 숫자 미리보기 카드(showNumericPreview가 켜졌을 때만 렌더) */
  preview: PreviewInfo | null
  showNumericPreview: boolean
  landing: { j: number; key: number } | null
  denied: { j: number; key: number } | null
  pops: Pop[]
  coach?: number | null
  coachTarget?: number | null
  nameOnly?: boolean
  onHover(j: number | null, dir?: 1 | -1): void
  onSelect(j: number | null): void
  onInc(j: number): void
  onDec(j: number): void
  onDenied(j: number, dir: 1 | -1): void
  onStartDragFromClinic(j: number, clientX: number, clientY: number, pointerId: number, pointerType: string): void
}

const DRAG_THRESHOLD_PX = 7

export function ClinicChips(p: ClinicChipsProps) {
  const emdName = new Map(p.scenario.emds.map((e) => [e.id, e.name]))
  /** 마지막으로 칩을 누른 포인터 종류: 터치·펜을 길게 누를 때 생기는 contextmenu를 −1로 읽지 않게 한다 */
  const lastPointerTypeRef = useRef<string>('mouse')
  const pressRef = useRef<{ j: number; x: number; y: number; id: number; type: string; dragged: boolean } | null>(null)

  const onKey = (j: number) => (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (!p.interactive) return
    // 칩 안의 조절 바 단추([−]/[+])에서 올라온 키는 그 단추가 처리한다(여기서 가로채면 [−]의 Enter가 +1이 된다)
    if (e.target !== e.currentTarget) return
    const ok = p.allowed(j)
    if (e.key === '+' || e.key === '=' || e.key === 'ArrowRight' || e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      if (ok.inc) p.onInc(j)
      else p.onDenied(j, 1)
    } else if (e.key === '-' || e.key === '_' || e.key === 'ArrowLeft' || e.key === 'Backspace' || e.key === 'Delete') {
      e.preventDefault()
      if (ok.dec) p.onDec(j)
      else p.onDenied(j, -1)
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Home' || e.key === 'End') {
      e.preventDefault()
      const at = p.order.indexOf(j)
      const step = e.key === 'ArrowDown' || e.key === 'Home' ? 1 : -1
      const from = e.key === 'Home' ? 0 : e.key === 'End' ? p.order.length - 1 : at + step
      for (let k = from; k >= 0 && k < p.order.length && p.order[k] !== j; k += step) {
        const el = document.querySelector<HTMLElement>(`.chip-wrap[data-j="${p.order[k]}"]`)
        el?.focus()
        if (el && document.activeElement === el) break
      }
    }
  }

  return (
    <div className="markers v2-chips" role={p.interactive ? 'group' : undefined} aria-label={p.interactive ? copy.world.markersLabel : undefined}>
      {p.order.map((j) => {
        const f = p.scenario.facilities[j]
        const days = p.alloc[j]
        const ok = p.allowed(j)
        const isSelected = p.selectedFacility === j
        const isDragOrigin = p.dragOrigin === j
        const isDragTarget = p.dragTarget === j
        const pv = p.preview && p.preview.j === j ? p.preview : null
        const filled = Math.ceil(days - 1e-9)
        const targetDot = (isDragTarget && ok.inc) || (pv && pv.dir > 0 && !pv.blocked) ? filled : -1
        const removeDot = isDragOrigin || (pv && pv.dir < 0 && !pv.blocked) ? filled - 1 : -1
        const pops = p.pops.filter((x) => x.j === j)
        const cls = [
          'chip-wrap',
          'marker',
          'fac-row',
          days <= 0 ? 'is-closed' : 'is-open',
          p.interactive ? 'is-live' : '',
          isSelected ? 'is-selected' : '',
          isDragOrigin ? 'is-drag-origin' : '',
          isDragTarget ? 'is-drag-target' : '',
          p.coach === j ? 'is-coached' : '',
          p.coachTarget === j ? 'is-coach-target' : '',
          p.landing?.j === j ? 'is-landing' : '',
          p.denied?.j === j ? 'is-denied' : '',
        ]
          .filter(Boolean)
          .join(' ')
        const value = days <= 0 ? copy.facility.closed : allocDays(days)
        return (
          <div key={f.id} className="anchor" data-anchor={`j:${j}`}>
            <div
              className={cls}
              data-j={j}
              data-facility={f.short}
              tabIndex={p.interactive ? 0 : -1}
              role={p.interactive ? 'group' : undefined}
              aria-label={p.interactive ? `${copy.world.markerAria(f.name, emdName.get(f.emd) ?? '', value)} ${copy.facility.keysHint}` : undefined}
              aria-hidden={p.interactive ? undefined : true}
              onKeyDown={onKey(j)}
              onFocus={(e) => {
                if (e.target === e.currentTarget && p.interactive) p.onHover(j, p.remaining >= 1 ? 1 : -1)
              }}
              onBlur={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node | null)) p.onHover(null)
              }}
              onPointerLeave={(e) => {
                // 가리키기 미리보기는 마우스만: 터치 탭 뒤에 미리보기가 남아 붙지 않게 한다
                if (e.pointerType === 'mouse' && p.interactive && p.dragOrigin === null) p.onHover(null)
              }}
              onPointerDownCapture={(e) => {
                // 안쪽 단추가 전파를 막아도 포인터 종류는 기록한다
                lastPointerTypeRef.current = e.pointerType
              }}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => e.stopPropagation()}
              onContextMenu={(e) => {
                if (!p.interactive) return
                e.preventDefault()
                e.stopPropagation()
                // 오른쪽 클릭 = −1은 마우스만. 터치·펜 길게 누르기(끌려고 잠깐 쥔 경우 포함)는 아무것도 바꾸지 않는다
                const native = e.nativeEvent as MouseEvent & { pointerType?: string }
                const kind = native.pointerType || lastPointerTypeRef.current
                if (kind === 'touch' || kind === 'pen') return
                if (ok.dec) p.onDec(j)
                else p.onDenied(j, -1)
              }}
            >
              {p.interactive && isSelected && !p.nameOnly && (
                <div
                  className="chip-bar"
                  role="toolbar"
                  aria-label={f.name}
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    className="chip-step"
                    aria-label={copy.facility.dec(f.short)}
                    disabled={!ok.dec}
                    onPointerEnter={(e) => {
                      if (e.pointerType === 'mouse') p.onHover(j, -1)
                    }}
                    onPointerDown={(e) => {
                      // 터치: 누른 방향(−)의 숫자 예측을 보여 준다(숫자 예측을 켠 경우)
                      if (e.pointerType !== 'mouse') p.onHover(j, -1)
                    }}
                    onClick={(e) => {
                      e.stopPropagation()
                      if (ok.dec) p.onDec(j)
                      else p.onDenied(j, -1)
                    }}
                  >
                    −
                  </button>
                  <span className="chip-step-val num">{allocDays(days)}</span>
                  <button
                    type="button"
                    className="chip-step"
                    aria-label={copy.facility.inc(f.short)}
                    disabled={!ok.inc}
                    onPointerEnter={(e) => {
                      if (e.pointerType === 'mouse') p.onHover(j, 1)
                    }}
                    onPointerDown={(e) => {
                      if (e.pointerType !== 'mouse') p.onHover(j, 1)
                    }}
                    onClick={(e) => {
                      e.stopPropagation()
                      if (ok.inc) p.onInc(j)
                      else p.onDenied(j, 1)
                    }}
                  >
                    +
                  </button>
                </div>
              )}

              <div className="chip-head">
                <button
                  type="button"
                  className="chip-btn"
                  tabIndex={-1}
                  aria-label={ok.inc ? copy.facility.inc(f.short) : f.name}
                  disabled={!p.interactive}
                  onPointerEnter={(e) => {
                    if (e.pointerType === 'mouse' && p.interactive && p.dragOrigin === null) p.onHover(j, p.remaining >= 1 ? 1 : -1)
                  }}
                  onPointerDown={(e) => {
                    if (!p.interactive || e.button !== 0) return
                    e.stopPropagation()
                    // 빠르게 끌어도 이 포인터의 움직임·놓기를 칩이 놓치지 않게 붙잡는다(두 번째 손가락은 따로 논다)
                    if (pressRef.current && pressRef.current.id !== e.pointerId) return
                    try {
                      e.currentTarget.setPointerCapture?.(e.pointerId)
                    } catch {
                      /* 이미 끝난 포인터면 무시 */
                    }
                    pressRef.current = { j, x: e.clientX, y: e.clientY, id: e.pointerId, type: e.pointerType, dragged: false }
                  }}
                  onPointerMove={(e) => {
                    const pr = pressRef.current
                    if (!pr || pr.j !== j || pr.dragged || pr.id !== e.pointerId) return
                    if (Math.hypot(e.clientX - pr.x, e.clientY - pr.y) >= DRAG_THRESHOLD_PX) {
                      pr.dragged = true
                      if (ok.dec) p.onStartDragFromClinic(j, e.clientX, e.clientY, pr.id, pr.type)
                    }
                  }}
                  onPointerUp={(e) => {
                    const pr = pressRef.current
                    if (pr && pr.id !== e.pointerId) return
                    pressRef.current = null
                    if (!pr || pr.j !== j || pr.dragged || !p.interactive || e.button !== 0) return
                    e.stopPropagation()
                    if (p.remaining >= 1 && ok.inc) {
                      p.onInc(j)
                      p.onSelect(j)
                    } else if (p.remaining >= 1 && !ok.inc) {
                      p.onSelect(j)
                      p.onDenied(j, 1)
                    } else {
                      p.onSelect(isSelected ? null : j)
                    }
                  }}
                  onPointerCancel={(e) => {
                    if (pressRef.current?.id === e.pointerId) pressRef.current = null
                  }}
                >
                  <span className="chip-name">{f.short}</span>
                  {!p.nameOnly && (
                    <span className="chip-dots" aria-hidden="true">
                      {[0, 1, 2, 3, 4].map((k) => {
                        const fk = days - k
                        const g = p.ghost ? p.ghost[j] - k : -1
                        const c = [
                          'chip-dot',
                          fk >= 1 ? 'on' : fk >= 0.5 ? 'half' : '',
                          k === targetDot ? 'target' : '',
                          k === removeDot ? 'remove' : '',
                          g >= 1 ? 'ghost' : g >= 0.5 ? 'ghost-half' : '',
                        ]
                          .filter(Boolean)
                          .join(' ')
                        return <i key={k} className={c} data-k={k} />
                      })}
                    </span>
                  )}
                </button>
              </div>

              <span className="sr-only fac-value">{value}</span>
              <i className="chip-stem" aria-hidden="true" />

              {p.showNumericPreview && pv && p.dragOrigin === null && (
                <div className={`mk-preview tone-${pv.tone}${pv.blocked ? ' is-blocked' : ''}`} aria-hidden="true" ref={keepOnScreen}>
                  {pv.blocked ? (
                    <span className="mk-preview-line">{pv.blocked}</span>
                  ) : (
                    <>
                      <span className="pv-head">
                        <span>{pv.dir > 0 ? copy.world.preview.headInc(f.short) : copy.world.preview.headDec(f.short)}</span>
                      </span>
                      <span className="pv-main">
                        <b className="num">{pv.big}</b>
                        <span className="mk-preview-line">{pv.line}</span>
                      </span>
                      <span className="pv-rows num">
                        {pv.detail.split(' · ').map((d) => (
                          <span key={d}>{d}</span>
                        ))}
                      </span>
                    </>
                  )}
                </div>
              )}

              {pops.map((x) => (
                <div key={x.id} className={`marker-pop tone-${x.tone}`} aria-hidden="true">
                  <b className="num">{x.big}</b>
                  <span>{x.small}</span>
                </div>
              ))}
            </div>
          </div>
        )
      })}
    </div>
  )
}

function keepOnScreen(el: HTMLDivElement | null): void {
  if (!el || el.dataset.flip !== undefined || typeof window === 'undefined') return
  if (el.getBoundingClientRect().right > window.innerWidth - 16) el.dataset.flip = ''
}
