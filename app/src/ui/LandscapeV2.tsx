/**
 * v2 배분 지형도(LandscapeV2).
 *
 * v1 대비 개선:
 * - 빈 왼쪽 여백(x=0..1.2)을 제거하고 실제 데이터 범위에 자동 맞춤 확대(zoom-fit)하여 831,204개 분포가 시원하게 펼쳐진다.
 * - 세 축 조합을 자유롭게 전환할 수 있다:
 *   1) 평균 진료일 ↔ 가장 불리한 읍·면 (전체 831,204개 밀도 구름 + 경계 배분)
 *   2) 평균 진료일 ↔ 주 3일 이상 주민
 *   3) 가장 불리한 읍·면 ↔ 주 3일 이상 주민
 * - 전문 용어 대신 쉬운 평어 범례로 설명한다.
 */

import type React from 'react'
import { useRef, useState } from 'react'

import { copy } from '../content/copy'
import type { LandscapeCombo, Scenario } from '../data/types'
import { days1, int, people, weekDays } from '../engine/format'
import { onTabListKeyDown } from './common'

export type AxisMode = 'meanWorst' | 'meanCov3' | 'worstCov3'

export interface LandscapePoint {
  id: string
  label: string
  mean: number
  worst: number
  cov3: number
  kind: 'current' | 'm1' | 'm2' | 'm3' | 'compromise'
}

const RAMP = ['#2A3140', '#3C475B', '#54647E', '#7588A6']
const GROUND = '#181B22'

interface Props {
  combo: LandscapeCombo
  scenario: Scenario
  points: readonly LandscapePoint[]
}

export function LandscapeV2({ combo, scenario, points }: Props) {
  const [axis, setAxis] = useState<AxisMode>('meanWorst')
  const [tip, setTip] = useState<string | null>(null)
  // 마우스는 가리키면 바로, 터치·펜은 눌러서 보고 같은 점을 다시 눌러 닫는다(태블릿에는 가리키기가 없다)
  const lastPointer = useRef<string>('mouse')
  const tipHandlers = (text: string) => ({
    onPointerDown: (e: React.PointerEvent) => {
      lastPointer.current = e.pointerType
    },
    onPointerEnter: (e: React.PointerEvent) => {
      if (e.pointerType === 'mouse') setTip(text)
    },
    onPointerLeave: (e: React.PointerEvent) => {
      if (e.pointerType === 'mouse') setTip(null)
    },
    onClick: () => {
      if (lastPointer.current === 'mouse') setTip(text)
      else setTip((cur) => (cur === text ? null : text))
    },
  })

  const W = 540
  const H = 330
  const m = { l: 58, r: 22, t: 20, b: 44 }

  const getX = (p: { mean: number; worst: number; cov3: number }) => (axis === 'worstCov3' ? p.worst : p.mean)
  const getY = (p: { mean: number; worst: number; cov3: number }) => (axis === 'meanWorst' ? p.worst : p.cov3)

  const frontPts = combo.front.map((f) => ({ mean: f.mean_days, worst: f.worst_emd_days, cov3: f.cov3_pop, raw: f }))
  const step = combo.density.step
  const cells = combo.density.cells

  const allX: number[] = [...points.map(getX), ...frontPts.map(getX)]
  const allY: number[] = [...points.map(getY), ...frontPts.map(getY)]
  if (axis === 'meanWorst') {
    for (const c of cells) {
      allX.push(c[0] * step, (c[0] + 1) * step)
      allY.push(c[1] * step, (c[1] + 1) * step)
    }
  }

  const rawMinX = Math.min(...allX)
  const rawMaxX = Math.max(...allX)
  const rawMinY = Math.min(...allY)
  const rawMaxY = Math.max(...allY)

  const padX = Math.max(0.12, (rawMaxX - rawMinX) * 0.08)
  const padY = axis === 'meanWorst' ? Math.max(0.12, (rawMaxY - rawMinY) * 0.09) : Math.max(1200, (rawMaxY - rawMinY) * 0.1)

  const xMin = Math.max(0, rawMinX - padX)
  const xMax = rawMaxX + padX
  const yMin = Math.max(0, rawMinY - padY)
  const yMax = rawMaxY + padY

  const sx = (v: number) => m.l + ((v - xMin) / Math.max(1e-6, xMax - xMin)) * (W - m.l - m.r)
  const sy = (v: number) => H - m.b - ((v - yMin) / Math.max(1e-6, yMax - yMin)) * (H - m.t - m.b)

  const logs = cells.map((c) => Math.log10(Math.max(1, c[2])))
  const lmax = Math.max(1, ...logs)
  const bin = (l: number) => Math.min(3, Math.floor((l / lmax) * 4))

  const makeTicks = (lo: number, hi: number, count: number, isPop: boolean) => {
    const span = hi - lo
    const rawStep = span / count
    const stepVal = isPop
      ? Math.max(2000, Math.round(rawStep / 2000) * 2000)
      : rawStep > 0.7
        ? 0.5
        : rawStep > 0.35
          ? 0.4
          : 0.2
    const first = Math.ceil(lo / stepVal) * stepVal
    const ticks: number[] = []
    for (let v = first; v <= hi + 1e-6; v += stepVal) ticks.push(Math.round(v * 100) / 100)
    return ticks
  }

  const xTicks = makeTicks(xMin, xMax, 5, false)
  const yTicks = makeTicks(yMin, yMax, 5, axis !== 'meanWorst')

  const xAxisTitle = axis === 'worstCov3' ? copy.debrief.landscapeY : copy.debrief.landscapeX
  const yAxisTitle = axis === 'meanWorst' ? copy.debrief.landscapeY : copy.kpi.cov3

  const colorOf = (k: LandscapePoint['kind']) =>
    k === 'compromise' ? '#7FE6D7' : k === 'current' ? '#B9B5AD' : k === 'm1' ? '#FFD772' : k === 'm2' ? '#7FA8FF' : '#F2A365'

  // 점 이름표 자리: 두 결과가 거의 같은 자리에 찍히면(예: 미션 1과 미션 3이 둘 다 평균 2.8·최하위 0) 이름표가 겹친다.
  // 먼저 모든 점을 장애물로 두고, 점마다 위 → 아래 → 오른쪽 → 왼쪽 → 한 줄 더 위·아래 순으로 판 안에서 겹치지 않는 첫 자리를 고른다.
  const labelSpots = (() => {
    const estW = (t: string) => [...t].reduce((a, ch) => a + (/[ᄀ-ᇿ㄰-㆏가-힣]/.test(ch) ? 11.2 : 6.6), 0)
    type Box = { x0: number; x1: number; y0: number; y1: number }
    const hit = (a: Box, b: Box) => a.x0 < b.x1 + 2 && b.x0 < a.x1 + 2 && a.y0 < b.y1 + 1 && b.y0 < a.y1 + 1
    const placed: Box[] = points.map((pt) => {
      const x = sx(getX(pt))
      const y = sy(getY(pt))
      return { x0: x - 7, x1: x + 7, y0: y - 7, y1: y + 7 }
    })
    const cands: { dx: number; dy: number; anchor: 'middle' | 'start' | 'end' }[] = [
      { dx: 0, dy: -11, anchor: 'middle' },
      { dx: 0, dy: 21, anchor: 'middle' },
      { dx: 11, dy: 4, anchor: 'start' },
      { dx: -11, dy: 4, anchor: 'end' },
      { dx: 0, dy: -25, anchor: 'middle' },
      { dx: 0, dy: 35, anchor: 'middle' },
      { dx: 11, dy: -10, anchor: 'start' },
      { dx: -11, dy: -10, anchor: 'end' },
    ]
    return points.map((pt, own) => {
      const cx = sx(getX(pt))
      const cy = sy(getY(pt))
      const w = estW(pt.label)
      const boxOf = (c: (typeof cands)[number]): Box => {
        const x = cx + c.dx
        const x0 = c.anchor === 'middle' ? x - w / 2 : c.anchor === 'start' ? x : x - w
        return { x0, x1: x0 + w, y0: cy + c.dy - 10, y1: cy + c.dy + 3 }
      }
      const inside = (b: Box) => b.x0 >= 2 && b.x1 <= W - 2 && b.y0 >= 2 && b.y1 <= H - m.b + 12
      const others = (b: Box) => placed.some((q, i) => i !== own && hit(b, q))
      const pick = cands.find((c) => inside(boxOf(c)) && !others(boxOf(c))) ?? cands.find((c) => inside(boxOf(c))) ?? cands[0]
      placed.push(boxOf(pick))
      return { x: cx + pick.dx, y: cy + pick.dy, anchor: pick.anchor }
    })
  })()

  const tipOf = (label: string, p: { mean: number; worst: number; cov3: number }) =>
    `${label} · ${copy.kpi.meanDays} ${weekDays(p.mean)} · ${copy.kpi.worst} ${weekDays(p.worst)} · ${copy.kpi.cov3} ${people(p.cov3)}`

  return (
    <div className="landscape-v2">
      <div className="lv2-axes" role="tablist" aria-label={copy.debrief.landscape} onKeyDown={onTabListKeyDown}>
        {(['meanWorst', 'meanCov3', 'worstCov3'] as const).map((mode) => (
          <button
            key={mode}
            type="button"
            role="tab"
            aria-selected={axis === mode}
            tabIndex={axis === mode ? 0 : -1}
            className={`toggle btn-small${axis === mode ? ' is-on' : ''}`}
            onClick={() => setAxis(mode)}
          >
            {copy.v2.act4.landscapeAxes[mode]}
          </button>
        ))}
      </div>

      <svg className="lv2-svg" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${copy.debrief.landscape}. ${copy.debrief.landscapeSentence}`}>
        {xTicks.map((t) => (
          <g key={`x${t}`}>
            <line x1={sx(t)} x2={sx(t)} y1={m.t} y2={H - m.b} stroke="#2B303C" strokeWidth="1" />
            <text x={sx(t)} y={H - m.b + 16} fontSize="10.5" textAnchor="middle" fill="#98A0B2">
              {days1(t)}
            </text>
          </g>
        ))}
        {yTicks.map((t) => (
          <g key={`y${t}`}>
            <line x1={m.l} x2={W - m.r} y1={sy(t)} y2={sy(t)} stroke="#2B303C" strokeWidth="1" />
            <text x={m.l - 8} y={sy(t) + 3.5} fontSize="10.5" textAnchor="end" fill="#98A0B2">
              {axis === 'meanWorst' ? days1(t) : int(t)}
            </text>
          </g>
        ))}

        <line x1={m.l} x2={W - m.r} y1={H - m.b} y2={H - m.b} stroke="#50586A" />
        <line x1={m.l} x2={m.l} y1={m.t} y2={H - m.b} stroke="#50586A" />

        {axis === 'meanWorst' &&
          cells.map((c, k) => (
            <rect
              key={k}
              x={sx(c[0] * step) + 0.5}
              y={sy((c[1] + 1) * step) + 0.5}
              width={Math.max(1.5, sx((c[0] + 1) * step) - sx(c[0] * step) - 1)}
              height={Math.max(1.5, sy(c[1] * step) - sy((c[1] + 1) * step) - 1)}
              fill={RAMP[bin(logs[k])]}
              rx="1"
            />
          ))}

        {frontPts.map((f, k) => (
          <g key={`f${k}`} {...tipHandlers(tipOf(copy.debrief.legendFront, f))}>
            <circle cx={sx(getX(f))} cy={sy(getY(f))} r="11" fill="transparent" />
            <circle cx={sx(getX(f))} cy={sy(getY(f))} r="5" fill={GROUND} stroke="#EEE7DA" strokeWidth="1.8" />
          </g>
        ))}

        {points.map((pt, idx) => {
          const cx = sx(getX(pt))
          const cy = sy(getY(pt))
          const col = colorOf(pt.kind)
          const spot = labelSpots[idx]
          return (
            <g key={pt.id} {...tipHandlers(tipOf(pt.label, pt))}>
              <circle cx={cx} cy={cy} r="14" fill="transparent" />
              {pt.kind === 'current' ? (
                <path d={`M ${cx} ${cy - 7} l 7 7 l -7 7 l -7 -7 Z`} fill={GROUND} stroke={col} strokeWidth="2.2" />
              ) : pt.kind === 'compromise' ? (
                <polygon
                  points={`${cx},${cy - 8} ${cx + 8},${cy} ${cx},${cy + 8} ${cx - 8},${cy}`}
                  fill={col}
                  stroke={GROUND}
                  strokeWidth="1.8"
                />
              ) : (
                <circle cx={cx} cy={cy} r="6.5" fill={col} stroke={GROUND} strokeWidth="2" />
              )}
              <text
                x={spot.x}
                y={spot.y}
                fontSize="11"
                fontWeight="700"
                fill={col}
                textAnchor={spot.anchor}
                stroke={GROUND}
                strokeWidth="3.5"
                paintOrder="stroke"
              >
                {pt.label}
              </text>
            </g>
          )
        })}

        <text x={(m.l + W - m.r) / 2} y={H - 8} fontSize="11.5" textAnchor="middle" fill="#B9B5AD">
          {xAxisTitle}
        </text>
        <text
          x={14}
          y={(m.t + H - m.b) / 2}
          fontSize="11.5"
          textAnchor="middle"
          fill="#B9B5AD"
          transform={`rotate(-90 14 ${(m.t + H - m.b) / 2})`}
        >
          {yAxisTitle}
        </text>
      </svg>

      <div className="chart-tip num" aria-live="polite">
        {tip ?? copy.v2.act4.landscapeFrontPlain}
      </div>

      <div className="lv2-legend">
        {points.map((pt) => (
          <span key={pt.id} className="lv2-leg-item">
            <i style={{ background: colorOf(pt.kind) }} />
            {pt.label}
          </span>
        ))}
        <span className="lv2-leg-item">
          <i className="is-ring" />
          {copy.debrief.legendFront} {copy.debrief.frontCount(combo.front.length)}
        </span>
        {axis === 'meanWorst' && (
          <span className="lv2-leg-item">
            <span className="lv2-ramp" aria-hidden="true">
              {RAMP.map((c) => (
                <b key={c} style={{ background: c }} />
              ))}
            </span>
            {copy.debrief.legendDensity(int(combo.n_alloc))}
          </span>
        )}
      </div>

      <details className="lv2-table-details">
        <summary>{copy.debrief.tableView}</summary>
        <table className="v2-mini-table">
          <thead>
            <tr>
              <th>{copy.debrief.tableAlloc}</th>
              <th>{copy.kpi.meanDays}</th>
              <th>{copy.kpi.worst}</th>
              <th>{copy.kpi.cov3}</th>
            </tr>
          </thead>
          <tbody>
            {points.map((pt) => (
              <tr key={pt.id}>
                <td>{pt.label}</td>
                <td className="num">{days1(pt.mean)}</td>
                <td className="num">{days1(pt.worst)}</td>
                <td className="num">{people(pt.cov3)}</td>
              </tr>
            ))}
            {combo.front.map((f, idx) => (
              <tr key={`fr${idx}`}>
                <td>
                  {copy.debrief.legendFront} {idx + 1}
                  <div className="small">
                    {f.x
                      .map((v, j) => (v > 0 ? `${scenario.facilities[j].short} ${v}` : null))
                      .filter(Boolean)
                      .join(' · ')}
                  </div>
                </td>
                <td className="num">{days1(f.mean_days)}</td>
                <td className="num">{days1(f.worst_emd_days)}</td>
                <td className="num">{people(f.cov3_pop)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  )
}
