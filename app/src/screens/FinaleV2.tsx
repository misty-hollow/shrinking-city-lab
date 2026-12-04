/**
 * 4막 「세 개의 공주」 + 「0.3%의 타협」 (FinaleV2).
 *
 * - 상단 모드 탭: [나란히 보기] · [겹쳐 보기] · [지표 비교] · [배분 지형도] · [0.3%의 타협]
 * - 나란히 보기: 1440/1280px에서도 절대 2+1 줄바꿈이 일어나지 않는 전체 폭 3단 격자.
 * - 겹쳐 보기: 3D 해질녘 지도를 그대로 두고 왼쪽 얇은 스포트라이트 패널에서 갈래 클릭 시 나머지 마을을 0.42×로 낮춰 청록 강조가 또렷하게 선다.
 * - 0.3%의 타협: 831,204개 배분 중 2,680개(0.32%)를 3D 지도 위에서 직접 불씨를 옮기며 찾아보는 도전 모드.
 */

import { copy } from '../content/copy'
import type { Geometry, Landscape, Manifest, Scenario } from '../data/types'
import { type Overlap, overlapCategories, zeroVillages } from '../engine/compare'
import { checkCompromise15 } from '../engine/compromise'
import { allocShort, missionDays, people, weekDays } from '../engine/format'
import { type Kpis, type Model, computeKpis } from '../engine/kpi'
import { chipOf, type FinaleResults, finaleLead } from './Finale'
import type { Hillshade } from '../stage/hillshade'
import type { World } from '../stage/world'
import type { Act4Tab } from '../state/campaign'
import { type MissionResult, comboFor, missionNumber } from '../state/results'
import { Badge, Cells, onTabListKeyDown } from '../ui/common'
import { KPI_KEYS, KPI_NAME, fmtKpi } from '../ui/kpiText'
import { type LandscapePoint, LandscapeV2 } from '../ui/LandscapeV2'
import { MiniMap } from '../ui/MiniMap'
import { dockOrder } from '../ui/PlayPanel'

interface Props {
  tab: Act4Tab
  results: FinaleResults
  compromiseAlloc: readonly number[] | null
  liveAlloc: readonly number[]
  liveK15: Kpis
  /** 15일을 하루 단위로 정확히 채우고 세 목표를 모두 넘었는가(카드·트레이·리듀서 공통 판정, App) */
  compromiseReady: boolean
  currentAlloc: readonly number[]
  currentK15: Kpis
  scenario: Scenario
  geometry: Geometry
  model: Model
  landscape: Landscape
  manifest: Manifest
  hillshade: Hillshade | null
  world: World | null
  overlapFocus: number | null
  onTab(tab: Act4Tab): void
  onOverlapFocus(cat: number | null): void
  onSaveCompromise(): void
  /** fromReference: 확정 기록이 없어 참고 배분을 불러올 때 */
  onLoadCompromiseBase(alloc: readonly number[], fromReference: boolean): void
  onShareImage(): void
  onOpenLab(): void
}

export function FinaleV2(p: Props) {
  const { results, scenario, geometry, model, landscape, manifest, hillshade, world } = p
  const overlap: Overlap = overlapCategories(model, results.map((r) => r.k15), 15)
  const order = dockOrder(scenario)
  const combo = comboFor(landscape, landscape.missions.m1)
  const compCheck = checkCompromise15(p.liveK15, landscape)
  const compSavedK = p.compromiseAlloc ? computeKpis(model, p.compromiseAlloc, 15) : null

  const landscapePoints: LandscapePoint[] = [
    {
      id: 'current',
      label: copy.debrief.legendCurrent,
      mean: p.currentK15.meanDays,
      worst: p.currentK15.worstEmdDays,
      cov3: p.currentK15.cov3Pop,
      kind: 'current',
    },
    ...results.map((r, idx): LandscapePoint => ({
      id: r.mission,
      label: copy.finale.col(idx + 1),
      mean: r.k15.meanDays,
      worst: r.k15.worstEmdDays,
      cov3: r.k15.cov3Pop,
      kind: r.mission,
    })),
    ...(compSavedK
      ? [
          {
            id: 'compromise',
            label: copy.v2.act4.tabs.compromise,
            mean: compSavedK.meanDays,
            worst: compSavedK.worstEmdDays,
            cov3: compSavedK.cov3Pop,
            kind: 'compromise' as const,
          },
        ]
      : []),
  ]

  const isOverlay3D = p.tab === 'overlap' || p.tab === 'compromise'

  return (
    <div className={`v2-act4${isOverlay3D ? ' is-3d-mode' : ' is-sheet-mode'}`}>
      <div className="v2-act4-bar" data-occlude>
        <div className="v2-act4-tabs" role="tablist" aria-label={copy.world.finaleTabs} onKeyDown={onTabListKeyDown}>
          {(['board', 'overlap', 'table', 'landscape', 'compromise'] as const).map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={p.tab === t}
              tabIndex={p.tab === t ? 0 : -1}
              className={`v2-tab-btn${p.tab === t ? ' is-active' : ''}`}
              onClick={() => p.onTab(t)}
            >
              {copy.v2.act4.tabs[t]}
            </button>
          ))}
        </div>
        <div className="v2-act4-bar-actions">
          <button type="button" className="btn btn-small" onClick={p.onShareImage}>
            {copy.share.open}
          </button>
          <button type="button" className="btn btn-primary btn-small" onClick={p.onOpenLab}>
            {copy.v2.act4.toLab}
          </button>
        </div>
      </div>

      {p.tab === 'board' && (
        <div className="v2-act4-sheet">
          <header className="v2-act4-head">
            <div>
              <span className="v2-eyebrow">{copy.v2.act4.eyebrow}</span>
              <h1 data-screen-heading tabIndex={-1}>
                {copy.finale.title}
              </h1>
              <p className="v2-act4-lead">{finaleLead(results)}</p>
            </div>
            <div className="v2-act4-badges">
              <Badge cls="REAL_DATA">{copy.briefing.realBadge(manifest.display_dates.schedule)}</Badge>
              <Badge cls="SIMULATION_ASSUMPTION">{copy.briefing.assumptionBadge}</Badge>
              <span className="small">{copy.finale.basis}</span>
            </div>
          </header>

          <div className="v2-board-grid">
            {results.map((r: MissionResult) => {
              const m = r.mission
              const n = missionNumber(m)
              const k = r.k15
              const zeros = zeroVillages(k)
              const zPop = zeros.reduce((s, i) => s + model.pop[i], 0)
              return (
                <article key={m} className="v2-board-col">
                  <div className="v2-board-col-head">
                    <div>
                      <span className="v2-col-num">{copy.finale.col(n)}</span>
                      <h2>{copy.missions[m].name}</h2>
                    </div>
                    <span className={`v2-col-chip${r.source === 'reference' ? ' is-ref' : ''}`}>{chipOf(r)}</span>
                  </div>

                  <div className="v2-board-map">
                    <MiniMap
                      geometry={geometry}
                      scenario={scenario}
                      k={k}
                      alloc={r.alloc}
                      hillshade={hillshade}
                      world={world}
                      label={copy.finale.mapLabel(copy.missions[m].name, zeros.length, scenario.emds[k.worstEmd].name)}
                    />
                  </div>

                  <div className="v2-alloc-bars" aria-label={copy.finale.allocStrip}>
                    {order.map((j) => {
                      const d = r.alloc[j]
                      return (
                        <div key={scenario.facilities[j].id} className="v2-alloc-bar">
                          <div className="v2-bar-col">
                            {[4, 3, 2, 1, 0].map((c) => (
                              <i key={c} className={d - c >= 1 ? 'on' : ''} />
                            ))}
                          </div>
                          <span className="num">{allocShort(d).replace(/[^0-9.]/g, '')}</span>
                          <small>{scenario.facilities[j].short}</small>
                        </div>
                      )
                    })}
                  </div>

                  <dl className="v2-board-facts">
                    <div className={m === 'm1' ? 'is-goal' : ''}>
                      <dt>{copy.finale.factMean}</dt>
                      <dd className="num">{weekDays(k.meanDays)}</dd>
                    </div>
                    <div className={m === 'm2' ? 'is-goal' : ''}>
                      <dt>{copy.finale.factWorst}</dt>
                      <dd className="num">
                        {scenario.emds[k.worstEmd].name} {weekDays(k.worstEmdDays)}
                      </dd>
                    </div>
                    <div className={m === 'm3' ? 'is-goal' : ''}>
                      <dt>{copy.finale.factCov3}</dt>
                      <dd className="num">{people(k.cov3Pop)}</dd>
                    </div>
                  </dl>

                  <p className="v2-board-zero num">{copy.finale.factZero(zeros.length, people(zPop))}</p>
                </article>
              )
            })}
          </div>

          <section className="v2-compromise-banner">
            <div>
              <strong>{copy.v2.act4.compromise.title}</strong>
              <p className="small">{copy.v2.act4.compromise.sub}</p>
            </div>
            <button type="button" className="btn btn-primary" onClick={() => p.onTab('compromise')}>
              {copy.v2.act4.compromise.startChallenge}
            </button>
          </section>

          <footer className="v2-act4-foot">
            <p>{copy.finale.closing}</p>
            <p className="small">{copy.start.notPolicy}</p>
          </footer>
        </div>
      )}

      {p.tab === 'overlap' && (
        <aside className="v2-hud-card v2-overlap-card" role="region" aria-label={copy.world.overlapAria} data-occlude>
          <span className="v2-eyebrow">{copy.world.overlapTab}</span>
          <h2>{copy.world.overlapTabSub}</h2>
          <p className="small">{copy.world.overlapBasis}</p>

          <div className="v2-overlap-list" role="group" aria-label={copy.world.overlapCatsAria}>
            {copy.world.overlapCats.map((cat, idx) => {
              const cnt = overlap.counts[idx]
              const active = p.overlapFocus === idx
              return (
                <button
                  key={cat.title}
                  type="button"
                  className={`v2-ov-btn${active ? ' is-active' : ''}`}
                  aria-pressed={active}
                  onClick={() => p.onOverlapFocus(idx)}
                >
                  <div className="v2-ov-top">
                    <strong>{cat.title}</strong>
                    <span className="num">
                      {copy.world.overlapCount(cnt.villages)} · {people(cnt.pop)}
                    </span>
                  </div>
                  <span className="small">{cat.sub}</span>
                </button>
              )
            })}
          </div>

          {p.overlapFocus !== null ? (
            <div className="v2-ov-status">
              <span className="small num">
                {copy.v2.act4.overlapSelected(
                  copy.world.overlapCats[p.overlapFocus].title,
                  overlap.counts[p.overlapFocus].villages,
                  people(overlap.counts[p.overlapFocus].pop),
                )}
              </span>
              <button type="button" className="btn btn-small" onClick={() => p.onOverlapFocus(null)}>
                {copy.v2.act4.overlapReset}
              </button>
            </div>
          ) : (
            <p className="small">{copy.world.overlapHint}</p>
          )}
        </aside>
      )}

      {p.tab === 'table' && (
        <div className="v2-act4-sheet">
          <div className="v2-table-grid">
            <section className="v2-card-panel">
              <h2>{copy.finale.tableTitle}</h2>
              <table className="v2-compare-table">
                <thead>
                  <tr>
                    <th>{copy.debrief.colKpi}</th>
                    <th>{copy.finale.baseCurrent}</th>
                    {results.map((r, i) => (
                      <th key={r.mission}>{copy.finale.col(i + 1)}</th>
                    ))}
                    {compSavedK && <th>{copy.v2.act4.tabs.compromise}</th>}
                  </tr>
                </thead>
                <tbody>
                  {KPI_KEYS.map((key) => (
                    <tr key={key}>
                      <td>{KPI_NAME[key]}</td>
                      <td className="num">{fmtKpi(key, p.currentK15[key], p.currentK15, scenario)}</td>
                      {results.map((r) => (
                        <td key={r.mission} className="num">
                          {fmtKpi(key, r.k15[key], r.k15, scenario)}
                        </td>
                      ))}
                      {compSavedK && <td className="num">{fmtKpi(key, compSavedK[key], compSavedK, scenario)}</td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>

            <section className="v2-card-panel">
              <h2>{copy.finale.allocTitle}</h2>
              <table className="v2-compare-table">
                <thead>
                  <tr>
                    <th>{copy.facility.listLabel}</th>
                    <th>{copy.finale.baseCurrent}</th>
                    {results.map((r, i) => (
                      <th key={r.mission}>{copy.finale.col(i + 1)}</th>
                    ))}
                    {p.compromiseAlloc && <th>{copy.v2.act4.tabs.compromise}</th>}
                  </tr>
                </thead>
                <tbody>
                  {order.map((j) => (
                    <tr key={scenario.facilities[j].id}>
                      <td>{scenario.facilities[j].short}</td>
                      <td className="num">
                        <Cells value={p.currentAlloc[j]} /> {allocShort(p.currentAlloc[j])}
                      </td>
                      {results.map((r) => (
                        <td key={r.mission} className="num">
                          <Cells value={r.alloc[j]} /> {allocShort(r.alloc[j])}
                        </td>
                      ))}
                      {p.compromiseAlloc && (
                        <td className="num">
                          <Cells value={p.compromiseAlloc[j]} /> {allocShort(p.compromiseAlloc[j])}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          </div>
        </div>
      )}

      {p.tab === 'landscape' && (
        <div className="v2-act4-sheet">
          <div className="v2-card-panel v2-landscape-wrap">
            <h2>{copy.debrief.landscape}</h2>
            <p className="small">{copy.debrief.landscapeSentence}</p>
            <LandscapeV2 combo={combo} scenario={scenario} points={landscapePoints} />
          </div>
        </div>
      )}

      {p.tab === 'compromise' && (
        <aside className={`v2-hud-card v2-compromise-card${p.compromiseReady ? ' is-achieved' : ''}`} data-occlude>
          <div className="v2-hud-top">
            <span className="v2-eyebrow">{copy.v2.act4.tabs.compromise}</span>
            <span className="v2-badge-pair">
              <Badge cls="REAL_DATA">{copy.badges.real10}</Badge>
              <Badge cls="SIMULATION_ASSUMPTION">{copy.badges.assumed5}</Badge>
            </span>
          </div>
          <h2>{copy.v2.act4.compromise.title}</h2>
          <p className="small">{copy.v2.act4.compromise.sub}</p>

          <ul className="v2-check-list num">
            <li className={compCheck.meanOk ? 'is-pass' : ''}>
              <span>{copy.v2.act4.compromise.checkMean}</span>
              <strong>{missionDays(p.liveK15.meanDays, compCheck.targets.mean)}</strong>
            </li>
            <li className={compCheck.worstOk ? 'is-pass' : ''}>
              <span>{copy.v2.act4.compromise.checkWorst}</span>
              <strong>
                {scenario.emds[p.liveK15.worstEmd].name} {missionDays(p.liveK15.worstEmdDays, compCheck.targets.worst)}
              </strong>
            </li>
            <li className={compCheck.cov3Ok ? 'is-pass' : ''}>
              <span>{copy.v2.act4.compromise.checkCov3}</span>
              <strong>{people(p.liveK15.cov3Pop)}</strong>
            </li>
          </ul>

          {compCheck.allOk && !p.compromiseReady && <p className="small v2-code-err">{copy.v2.act4.compromise.wholeDaysHint}</p>}

          {p.compromiseReady && (
            <div className="v2-comp-found">
              <strong>{copy.v2.act4.compromise.foundTitle}</strong>
              <p className="small">{copy.v2.act4.compromise.foundBody}</p>
              <button type="button" className="btn btn-primary btn-small" onClick={p.onSaveCompromise}>
                {copy.v2.act4.compromise.saveCompromise}
              </button>
            </div>
          )}

          <div className="v2-comp-presets">
            <span className="small">{copy.v2.act4.compromise.loadFrom}</span>
            <div className="v2-pill-row">
              {results.map((r, i) => (
                <button key={r.mission} type="button" className="btn btn-small" onClick={() => p.onLoadCompromiseBase(r.alloc, r.source === 'reference')}>
                  {copy.finale.col(i + 1)}
                </button>
              ))}
            </div>
          </div>
        </aside>
      )}
    </div>
  )
}
