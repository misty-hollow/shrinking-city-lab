/**
 * v2 마을 경로 점검 카드(VillageCard).
 *
 * 지도의 마을을 클릭하면 실제 도로망 경로와 함께 떠서:
 * - 기준 T 안에 있는 보건지소 목록(도로망 분 · 운영 일수)을 보여 주고,
 * - 기준 T 안에 지소가 하나도 없는 마을(예: 15분 기준 사각지대 8개 마을)이면
 *   가장 가까운 지소까지의 실제 도로망 시간과 초과분(예: 사곡 15.1분, +0.1분 초과)을 산호빛 점선과 짝지어 설명한다.
 */

import { copy } from '../content/copy'
import type { Scenario } from '../data/types'
import { allocDays, dec, people, roadMinutes, weekDays } from '../engine/format'
import { type Model, type Threshold, facilitiesReaching, nearestFacility } from '../engine/kpi'
import { useDialogFocus } from './common'

interface Props {
  scenario: Scenario
  model: Model
  villageIndex: number
  T: Threshold
  alloc: readonly number[]
  villageDays: number
  /**
   * 4막 겹쳐 보기: 한 배분이 아니라 세 미션 결과를 함께 보여 준다(갈래 이름 + 배분마다 15분 기준 닿는 진료일).
   * 있으면 지소 목록의 진료일은 숨기고 도로망 시간만 보여 준다.
   */
  overlap?: { catTitle: string; rows: readonly { label: string; days: number }[] } | null
  onClose(): void
}

export function VillageCard({ scenario, model, villageIndex, T, alloc, villageDays, overlap, onClose }: Props) {
  // 열리면 마을 이름으로 포커스를 옮기고, 닫히면 연 곳(지표 서랍의 마을 단추 등)으로 돌려준다
  const headRef = useDialogFocus<HTMLHeadingElement>(true)
  const v = scenario.villages[villageIndex]
  const emd = scenario.emds.find((e) => e.id === v.emd)
  const reach = facilitiesReaching(model, villageIndex, T)
  const nearest = reach.length === 0 ? nearestFacility(model, villageIndex) : null
  const excessMin = nearest ? dec((nearest.tenths - T * 10) / 10, 1) : null

  return (
    <aside className="village-card" role="region" aria-label={`${v.name} ${copy.v2.villageCard.title}`} data-occlude>
      <div className="village-card-head">
        <div>
          <span className="village-card-eyebrow">{copy.v2.villageCard.title}</span>
          <h3 ref={headRef} tabIndex={-1}>
            {v.name}
          </h3>
          <p className="village-card-sub num">{copy.v2.villageCard.pop(emd?.name ?? '', people(v.pop))}</p>
        </div>
        <button type="button" className="btn btn-small" onClick={onClose}>
          {copy.v2.villageCard.close}
        </button>
      </div>

      {overlap ? (
        <div className="village-card-overlap num">
          <span className="small">{copy.v2.villageCard.overlapTitle}</span>
          <strong className="village-card-cat">{copy.v2.villageCard.overlapCat(overlap.catTitle)}</strong>
          <ul>
            {overlap.rows.map((r) => (
              <li key={r.label} className={r.days >= 3 ? 'is-thick' : r.days >= 1 ? 'is-mid' : 'is-zero'}>
                <span>{r.label}</span>
                <span className="num">{weekDays(r.days)}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <div className="village-card-access num">
          <span className={villageDays >= 3 ? 'is-thick' : villageDays >= 1 ? 'is-mid' : 'is-zero'}>
            {copy.v2.villageCard.access(weekDays(villageDays))}
          </span>
        </div>
      )}

      {reach.length > 0 ? (
        <div className="village-card-list">
          <span className="small">{copy.v2.villageCard.withinTitle(T)}</span>
          <ul>
            {reach.map((r) => {
              const f = scenario.facilities[r.j]
              const d = alloc[r.j]
              return (
                <li key={f.id} className={overlap || d > 0 ? 'is-on' : 'is-off'}>
                  <span>{f.name}</span>
                  <span className="num">
                    {overlap ? roadMinutes(r.tenths) : `${roadMinutes(r.tenths)} · ${d > 0 ? allocDays(d) : copy.facility.closed}`}
                  </span>
                </li>
              )
            })}
          </ul>
        </div>
      ) : (
        <div className="village-card-excess">
          <p className="excess-lead">{copy.v2.villageCard.noneWithin(T)}</p>
          {nearest && excessMin && (
            <div className="excess-box">
              <span className="small">{copy.v2.villageCard.nearestLabel}</span>
              <strong className="num">
                {copy.v2.villageCard.excessLine(
                  scenario.facilities[nearest.j].name,
                  dec(nearest.tenths / 10, 1),
                  T,
                  excessMin,
                )}
              </strong>
            </div>
          )}
          <p className="small">{copy.v2.villageCard.structuralNote(T)}</p>
        </div>
      )}
    </aside>
  )
}
