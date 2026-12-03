/**
 * WebGL을 쓸 수 없을 때(3D 무대 대신) 지소 10곳을 서→동 순서 목록으로 보여 주는 대체 편집판.
 * 이름 · 지금 진료일 · [−] / [+]만으로 서막~5막 배분을 끝까지 진행할 수 있다(copy.noWebgl 안내).
 */

import { copy } from '../content/copy'
import type { Scenario } from '../data/types'
import { allocDays } from '../engine/format'

interface Props {
  scenario: Scenario
  order: readonly number[]
  alloc: readonly number[]
  interactive: boolean
  allowed(j: number): { inc: boolean; dec: boolean }
  onInc(j: number): void
  onDec(j: number): void
  onDenied(j: number, dir: 1 | -1): void
}

export function FlatClinicList(p: Props) {
  const emdName = new Map(p.scenario.emds.map((e) => [e.id, e.name]))
  return (
    <section className="v2-flat-list" aria-label={copy.v2.hud.flatTitle} data-occlude>
      <h2 className="v2-flat-title">{copy.v2.hud.flatTitle}</h2>
      <ul>
        {p.order.map((j) => {
          const f = p.scenario.facilities[j]
          const days = p.alloc[j]
          const ok = p.allowed(j)
          const value = days <= 0 ? copy.facility.closed : allocDays(days)
          return (
            <li key={f.id} className={days > 0 ? 'is-open' : 'is-closed'} data-facility={f.short}>
              <span className="v2-flat-name">
                <strong>{f.short}</strong>
                <small>{emdName.get(f.emd) ?? ''}</small>
              </span>
              <span className="v2-flat-value num">{value}</span>
              {p.interactive && (
                <span className="v2-flat-steps">
                  <button
                    type="button"
                    className="chip-step"
                    aria-label={copy.facility.dec(f.short)}
                    disabled={!ok.dec}
                    onClick={() => (ok.dec ? p.onDec(j) : p.onDenied(j, -1))}
                  >
                    −
                  </button>
                  <button
                    type="button"
                    className="chip-step"
                    aria-label={copy.facility.inc(f.short)}
                    disabled={!ok.inc}
                    onClick={() => (ok.inc ? p.onInc(j) : p.onDenied(j, 1))}
                  >
                    +
                  </button>
                </span>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
