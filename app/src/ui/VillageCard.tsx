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
import { allocDays, people, roadMinutes, weekDays } from '../engine/format'
import { type Model, type Threshold, facilitiesReaching, nearestFacility } from '../engine/kpi'

interface Props {
  scenario: Scenario
  model: Model
  villageIndex: number
  T: Threshold
  alloc: readonly number[]
  villageDays: number
  onClose(): void
}

export function VillageCard({ scenario, model, villageIndex, T, alloc, villageDays, onClose }: Props) {
  const v = scenario.villages[villageIndex]
  const emd = scenario.emds.find((e) => e.id === v.emd)
  const reach = facilitiesReaching(model, villageIndex, T)
  const nearest = reach.length === 0 ? nearestFacility(model, villageIndex) : null
  const excessMin = nearest ? ((nearest.tenths - T * 10) / 10).toFixed(1) : null

  return (
    <aside className="village-card" role="region" aria-label={`${v.name} ${copy.v2.villageCard.title}`} data-occlude>
      <div className="village-card-head">
        <div>
          <span className="village-card-eyebrow">{copy.v2.villageCard.title}</span>
          <h3>{v.name}</h3>
          <p className="village-card-sub num">{copy.v2.villageCard.pop(emd?.name ?? '', people(v.pop))}</p>
        </div>
        <button type="button" className="btn btn-small" onClick={onClose}>
          {copy.v2.villageCard.close}
        </button>
      </div>

      <div className="village-card-access num">
        <span className={villageDays >= 3 ? 'is-thick' : villageDays >= 1 ? 'is-mid' : 'is-zero'}>
          {copy.v2.villageCard.access(weekDays(villageDays))}
        </span>
      </div>

      {reach.length > 0 ? (
        <div className="village-card-list">
          <span className="small">{copy.v2.villageCard.withinTitle(T)}</span>
          <ul>
            {reach.map((r) => {
              const f = scenario.facilities[r.j]
              const d = alloc[r.j]
              return (
                <li key={f.id} className={d > 0 ? 'is-on' : 'is-off'}>
                  <span>{f.name}</span>
                  <span className="num">
                    {roadMinutes(r.tenths)} · {d > 0 ? allocDays(d) : copy.facility.closed}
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
                  (nearest.tenths / 10).toFixed(1),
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
