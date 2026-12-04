/**
 * v2 슬라이드 서랍: 「지표 · 읍·면」 (MetricsDrawer).
 *
 * 기본 화면에서는 최소 HUD만 띄워 3D 해질녘 지도를 넓게 보여 주고,
 * 필요할 때 이 서랍을 열면 6개 지표(기준선 대비 증감 + 설명)와 10개 읍·면 목록·상세 카드를 한 번에 살펴본다.
 */

import { useState } from 'react'

import { copy } from '../content/copy'
import { getLang } from '../content/lang'
import type { Manifest, Scenario } from '../data/types'
import { type KpiKey, kpiDeltas, unreachableVillages, zeroVillages } from '../engine/compare'
import { allocDays, dec, people, weekDays } from '../engine/format'
import type { Kpis, Model, Threshold } from '../engine/kpi'
import { Badge, Delta, DeltaLegend, useDialogFocus } from './common'
import { KPI_NAME, diffText, fmtKpi } from './kpiText'

interface Props {
  open: boolean
  scenario: Scenario
  model: Model
  manifest: Manifest
  T: Threshold
  alloc: readonly number[]
  k: Kpis
  baseK: Kpis
  baseLabel: string
  goalKey?: KpiKey | null
  selectedEmd: number | null
  onSelectEmd(m: number | null): void
  onHoverEmd(m: number | null): void
  onEmphasis(e: 'worst' | 'zero' | 'thick' | null): void
  /** 마을 경로 점검 카드 열기(3D 클릭 없이 키보드·목록으로) */
  onSelectVillage(i: number): void
  onClose(): void
}

export function MetricsDrawer({
  open,
  scenario,
  model,
  manifest,
  T,
  alloc,
  k,
  baseK,
  baseLabel,
  goalKey = null,
  selectedEmd,
  onSelectEmd,
  onHoverEmd,
  onEmphasis,
  onSelectVillage,
  onClose,
}: Props) {
  const [sortLow, setSortLow] = useState(true)
  const [openInfo, setOpenInfo] = useState<KpiKey | null>(null)
  const headRef = useDialogFocus<HTMLHeadingElement>(open)

  if (!open) return null

  const deltas = kpiDeltas(k, baseK)
  const emdOrder = scenario.emds
    .map((_, m) => m)
    .sort((a, b) => (sortLow ? k.emdDays[a] - k.emdDays[b] || a - b : scenario.emds[a].name.localeCompare(scenario.emds[b].name, getLang())))

  const explainOf = (key: KpiKey): string => {
    if (key === 'meanDays') return copy.kpi.explain.meanDays(T)
    if (key === 'cov1Pop') return copy.kpi.explain.cov1(T)
    if (key === 'cov3Pop') return copy.kpi.explain.cov3(T)
    if (key === 'worstEmdDays') return copy.kpi.explain.worst
    if (key === 'gapDays') return copy.kpi.explain.gap
    return copy.kpi.explain.p90
  }

  const selEmdObj = selectedEmd !== null ? scenario.emds[selectedEmd] : null
  const selFacIdx = selEmdObj ? scenario.facilities.findIndex((f) => f.emd === selEmdObj.id) : -1
  const selZeroVillages =
    selectedEmd !== null ? zeroVillages(k).filter((i) => model.emd[i] === selectedEmd) : []
  const unreachSet = new Set(unreachableVillages(model, T))

  return (
    <aside className="v2-drawer v2-metrics-drawer" role="dialog" aria-label={copy.v2.hud.drawerOpen} data-occlude>
      <div className="v2-drawer-head">
        <div>
          <span className="v2-drawer-eyebrow">{copy.hud.kpiTitle}</span>
          <h2 ref={headRef} tabIndex={-1}>
            {copy.v2.hud.drawerOpen}
          </h2>
        </div>
        <button type="button" className="btn btn-small" onClick={onClose}>
          {copy.region.close}
        </button>
      </div>

      <div className="v2-drawer-body">
        <section className="drawer-section">
          <DeltaLegend base={baseLabel} />
          <div className="drawer-kpi-list">
            {deltas.map((d) => {
              const isGoal = d.key === goalKey
              const emph = d.key === 'worstEmdDays' ? 'worst' : d.key === 'cov1Pop' ? 'zero' : d.key === 'cov3Pop' ? 'thick' : null
              return (
                <div
                  key={d.key}
                  className={`drawer-kpi-row${isGoal ? ' is-goal' : ''}`}
                  // 가리키기 강조는 마우스만: 터치 탭 뒤에 강조가 붙어 남지 않게 한다(터치는 읍·면 단추 선택으로 본다)
                  onPointerEnter={(e) => {
                    if (e.pointerType === 'mouse') onEmphasis(emph)
                  }}
                  onPointerLeave={(e) => {
                    if (e.pointerType === 'mouse') onEmphasis(null)
                  }}
                  // 키보드로 지표 이름 단추에 오면 마우스와 같은 강조를 보여 준다
                  onFocus={() => onEmphasis(emph)}
                  onBlur={() => onEmphasis(null)}
                >
                  <div className="drawer-kpi-main">
                    <button
                      type="button"
                      className="drawer-kpi-name"
                      aria-expanded={openInfo === d.key}
                      onClick={() => setOpenInfo(openInfo === d.key ? null : d.key)}
                    >
                      <span>{KPI_NAME[d.key]}</span>
                      <span className="drawer-kpi-q" aria-hidden="true">?</span>
                    </button>
                    <strong className="num">{fmtKpi(d.key, d.now, k, scenario)}</strong>
                    <Delta change={d.change} text={diffText(d)} />
                  </div>
                  {openInfo === d.key && <p className="drawer-kpi-explain">{explainOf(d.key)}</p>}
                </div>
              )
            })}
          </div>
        </section>

        <section className="drawer-section">
          <div className="drawer-sec-head">
            <h3>{copy.emdList.title}</h3>
            <button type="button" className="btn btn-small" onClick={() => setSortLow((v) => !v)}>
              {sortLow ? copy.emdList.sortLow : copy.emdList.sortName}
            </button>
          </div>
          <ul className="drawer-emd-list">
            {emdOrder.map((m) => {
              const e = scenario.emds[m]
              const isWorst = m === k.worstEmd
              const isSel = m === selectedEmd
              const days = k.emdDays[m]
              const zeroN = scenario.villages.reduce((acc, _, i) => acc + (model.emd[i] === m && k.villageDays[i] < 1 ? 1 : 0), 0)
              return (
                <li key={e.id}>
                  <button
                    type="button"
                    className={`drawer-emd-btn${isWorst ? ' is-worst' : ''}${isSel ? ' is-selected' : ''}`}
                    onPointerEnter={(e) => {
                      if (e.pointerType === 'mouse') onHoverEmd(m)
                    }}
                    onPointerLeave={(e) => {
                      if (e.pointerType === 'mouse') onHoverEmd(null)
                    }}
                    onClick={() => onSelectEmd(isSel ? null : m)}
                  >
                    <span className="emd-row-name">
                      {e.name}
                      {isWorst && <span className="emd-worst-pill">{copy.village.worstTag}</span>}
                    </span>
                    <span className="emd-row-bar" aria-hidden="true">
                      <i style={{ width: `${Math.min(100, (days / 5) * 100)}%` }} />
                    </span>
                    <span className="emd-row-val num">{weekDays(days)}</span>
                    <span className="emd-row-zero num">{zeroN > 0 ? copy.emdList.zeroVillages(zeroN) : ''}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        </section>

        {selEmdObj && selectedEmd !== null && (
          <section className="drawer-section drawer-region-detail">
            <div className="drawer-sec-head">
              <h3>{selEmdObj.name}</h3>
              <button type="button" className="btn btn-small" onClick={() => onSelectEmd(null)}>
                {copy.region.close}
              </button>
            </div>
            <p className="num small">
              {copy.region.pop(people(selEmdObj.pop))} · {copy.region.pop65(dec(selEmdObj.pop65_pct, 1))} · {copy.region.days(weekDays(k.emdDays[selectedEmd]))}
            </p>
            <div className="badges">
              <Badge cls="REAL_DATA">{copy.region.pop65Badge(manifest.display_dates.population)}</Badge>
            </div>
            {selFacIdx >= 0 && (
              <p className="small">
                {copy.region.facility(
                  scenario.facilities[selFacIdx].name,
                  alloc[selFacIdx] > 0 ? allocDays(alloc[selFacIdx]) : copy.facility.closed,
                )}
              </p>
            )}
            {selFacIdx >= 0 && alloc[selFacIdx] <= 0 && k.emdDays[selectedEmd] > 0 && (
              <p className="small">{copy.region.neighbor(T)}</p>
            )}
            <div className="region-zeros">
              <strong>{copy.region.zeroTitle}</strong>
              {selZeroVillages.length === 0 ? (
                <p className="small">{copy.region.zeroNone}</p>
              ) : (
                <>
                  <p className="small num">
                    {copy.region.zeroSummary(
                      selZeroVillages.length,
                      people(k.emdZeroPop[selectedEmd]),
                      String(Math.round((k.emdZeroPop[selectedEmd] / selEmdObj.pop) * 100)),
                    )}
                  </p>
                  <ul className="region-zero-ul">
                    {selZeroVillages.slice(0, 10).map((i) => (
                      <li key={scenario.villages[i].id}>
                        {/* 마을을 눌러 도로망 경로 점검 카드를 연다(3D 지도를 클릭하지 않아도 된다) */}
                        <button
                          type="button"
                          className="region-zero-btn"
                          aria-label={`${scenario.villages[i].name} ${copy.v2.villageCard.title}`}
                          onClick={() => onSelectVillage(i)}
                        >
                          <span>{scenario.villages[i].name}</span>
                          <span className="num">
                            {people(scenario.villages[i].pop)}
                            {unreachSet.has(i) ? ` · ${copy.region.unreachable(T)}` : ''}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          </section>
        )}
      </div>
    </aside>
  )
}
