/**
 * v2 하단 불씨 트레이(EmberTray).
 *
 * - 실제 10일(꽉 찬 따뜻한 나무 불씨)과 가정 +5일(점선 테두리 불씨)을 눈으로 즉시 구분한다.
 * - 맨 위 불씨를 눌러 바로 지소로 끌어 놓을 수 있다(터치·마우스 공통 Pointer Events).
 * - 지소에서 불씨를 들어 올려 트레이 위로 가져오면 "여기에 놓아 덜어내기" 드롭존으로 전환된다.
 * - 되돌리기, 선택적 [모두 비우기] / [실제 10일로], 그리고 화면당 하나의 주 버튼(확정/다음)을 한 줄에 깔끔히 담는다.
 */

import type React from 'react'

import { copy } from '../content/copy'
import { allocShort } from '../engine/format'
import { Badge } from './common'

export interface EmberTrayProps {
  left: number
  budget: number
  /** 실제 10일 + 가정 N일 분해 표기를 보여 줄지(budget > 10 또는 2막) */
  showSplit: boolean
  /** 드래그가 지소에서 시작되어 현재 트레이 위로 올라왔는가 */
  draggingFromClinic: boolean
  dropZoneActive: boolean
  trayRef: React.RefObject<HTMLElement>
  canUndo: boolean
  onUndo(): void
  /** 선택적 비우기/되돌리기 버튼 */
  onClearAll?: () => void
  onRestoreReal?: () => void
  /** 주 버튼(확정 또는 다음 장) */
  primaryLabel?: string
  primaryDisabled?: boolean
  primaryHint?: string
  onPrimary?: () => void
  onStartDragFromTray(assumed: boolean, clientX: number, clientY: number, pointerId: number): void
}

const REAL_BASE = 10

export function EmberTray(p: EmberTrayProps) {
  const used = Math.max(0, Math.round((p.budget - p.left) * 10) / 10)
  const realLeft = p.showSplit ? Math.max(0, Math.min(p.left, REAL_BASE - Math.min(REAL_BASE, used))) : p.left
  const assumedLeft = p.showSplit ? Math.max(0, Math.round((p.left - realLeft) * 10) / 10) : 0
  const maxVisible = Math.min(8, Math.ceil(p.left))
  const tokens = Array.from({ length: maxVisible }, (_, idx) => {
    const tokenIndex = used + idx
    return {
      key: idx,
      assumed: p.showSplit && tokenIndex >= REAL_BASE,
    }
  })

  return (
    <section
      ref={p.trayRef}
      className={`ember-tray${p.left <= 0 ? ' is-empty' : ''}${p.draggingFromClinic ? ' is-drop-ready' : ''}${p.dropZoneActive ? ' is-drop-hot' : ''}`}
      aria-label={copy.v2.tray.remaining(allocShort(p.left), p.budget)}
      data-occlude
    >
      {p.draggingFromClinic ? (
        <div className="tray-drop-banner">
          <span>{copy.v2.tray.dropToRemove}</span>
        </div>
      ) : (
        <div className="tray-embers">
          <div
            className={`tray-tokens${p.left >= 1 ? ' is-draggable' : ''}`}
            onPointerDown={(e) => {
              if (p.left < 1 || e.button !== 0) return
              e.preventDefault()
              e.stopPropagation()
              const nextAssumed = p.showSplit && used >= REAL_BASE
              p.onStartDragFromTray(nextAssumed, e.clientX, e.clientY, e.pointerId)
            }}
          >
            {tokens.length === 0 ? (
              <span className="tray-well" aria-hidden="true" />
            ) : (
              tokens.map((t) => (
                <span key={t.key} className={`tray-peg${t.assumed ? ' is-assumed' : ''}`} aria-hidden="true" />
              ))
            )}
            {p.left > maxVisible && <span className="tray-more num">+{Math.ceil(p.left) - maxVisible}</span>}
          </div>

          <div className="tray-meta">
            <div className="tray-headline">
              <strong className="num">{copy.v2.tray.remaining(allocShort(p.left), p.budget)}</strong>
              {p.showSplit && (
                <span className="tray-badges">
                  <Badge cls="REAL_DATA">{copy.v2.tray.realLeft(Math.round(realLeft * 10) / 10)}</Badge>
                  <Badge cls="SIMULATION_ASSUMPTION">{copy.v2.tray.assumedLeft(Math.round(assumedLeft * 10) / 10)}</Badge>
                </span>
              )}
            </div>
            <span className="tray-hint">{p.primaryHint ?? (p.left > 0 ? copy.v2.tray.dragHint : copy.v2.tray.emptyHint)}</span>
          </div>
        </div>
      )}

      <div className="tray-actions">
        <button type="button" className="btn" disabled={!p.canUndo} onClick={p.onUndo} title={copy.world.undoHint}>
          {copy.world.undo}
        </button>
        {p.onClearAll && (
          <button type="button" className="btn" onClick={p.onClearAll}>
            {copy.v2.act2.clearAll}
          </button>
        )}
        {p.onRestoreReal && (
          <button type="button" className="btn" onClick={p.onRestoreReal}>
            {copy.v2.act2.restoreReal}
          </button>
        )}
        {p.primaryLabel && p.onPrimary && (
          <button type="button" className="btn btn-primary" disabled={p.primaryDisabled} onClick={p.onPrimary}>
            {p.primaryLabel}
          </button>
        )}
      </div>
    </section>
  )
}
