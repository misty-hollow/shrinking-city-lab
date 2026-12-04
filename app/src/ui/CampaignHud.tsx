/**
 * v2 캠페인 최소 HUD, 상단 막대, 타이틀·서막·1~3막 카드 및 스포일러 없는 성찰 오버레이.
 */

import { useEffect, useRef } from 'react'
import { copy } from '../content/copy'
import type { Landscape, Manifest, Scenario } from '../data/types'
import { kpiDeltas, lostVillages, missionStatus, villageChangeCounts } from '../engine/compare'
import { days1, missionDays, people, weekDays } from '../engine/format'
import { type Kpis, type Model, type Threshold, computeKpis } from '../engine/kpi'
import {
  ACT1_ZERO_TARGET,
  ACT2_M2_STRETCH,
  type Act3Source,
  type CampaignState,
  type V2Screen,
  act3Ready,
  nextAct2Mission,
} from '../state/campaign'
import { DISCOVERY_IDS } from '../state/discoveries'
import { comboFor, missionNumber } from '../state/results'
import { Badge, Delta } from './common'
import { SoundToggle } from './Hud'
import { KPI_NAME, diffText, fmtKpi } from './kpiText'
import { LangSelect } from './LangSelect'
import type { Lang } from '../content/lang'

export interface TopBarProps {
  screen: V2Screen
  isTop: boolean
  deltaMode: boolean
  metricsOpen: boolean
  notesOpen: boolean
  notesUnlockedCount: number
  numericPreview: boolean
  showControls: boolean
  showNumericToggle: boolean
  lang: Lang
  onJump(screen: V2Screen): void
  onToggleTop(): void
  onResetView(): void
  onToggleDelta(): void
  onToggleMetrics(): void
  onToggleNotes(): void
  onToggleNumeric(): void
  onOpenLimits(): void
  onChangeLang(l: Lang): void
}

const CHAPTERS: readonly { id: V2Screen; label: () => string }[] = [
  { id: 'prologue', label: () => copy.v2.chapters.prologue },
  { id: 'act1', label: () => copy.v2.chapters.act1 },
  { id: 'act2', label: () => copy.v2.chapters.act2 },
  { id: 'act3', label: () => copy.v2.chapters.act3 },
  { id: 'act4', label: () => copy.v2.chapters.act4 },
  { id: 'act5', label: () => copy.v2.chapters.act5 },
]

export function V2TopBar(p: TopBarProps) {
  return (
    <header className="v2-topbar" data-occlude>
      <div className="v2-topbar-left">
        <button type="button" className="v2-brand" onClick={() => p.onJump('title')}>
          <strong>{copy.scenario}</strong>
        </button>
        {p.screen !== 'title' && (
          <nav className="v2-chapters" aria-label={copy.v2.chapters.navAria}>
            {CHAPTERS.map((ch) => (
              <button
                key={ch.id}
                type="button"
                className={`v2-ch-btn${p.screen === ch.id ? ' is-active' : ''}`}
                aria-current={p.screen === ch.id ? 'step' : undefined}
                onClick={() => p.onJump(ch.id)}
              >
                {ch.label()}
              </button>
            ))}
          </nav>
        )}
      </div>

      <div className="v2-topbar-right">
        {p.showControls && (
          <>
            <button type="button" className="btn btn-small" onClick={p.onResetView} title="R">
              {copy.v2.hud.resetView}
            </button>
            <button type="button" className="toggle btn-small" aria-pressed={p.isTop} onClick={p.onToggleTop}>
              {p.isTop ? copy.world.topOff : copy.world.topOn}
            </button>
            <button type="button" className="toggle btn-small" aria-pressed={p.deltaMode} onClick={p.onToggleDelta}>
              {p.deltaMode ? copy.controls.deltaOn : copy.controls.deltaOff}
            </button>
            {p.showNumericToggle && (
              <button type="button" className="toggle btn-small" aria-pressed={p.numericPreview} onClick={p.onToggleNumeric}>
                {copy.v2.hud.numericToggle}
              </button>
            )}
            <button type="button" className="toggle btn-small" aria-expanded={p.metricsOpen} onClick={p.onToggleMetrics}>
              {p.metricsOpen ? copy.v2.hud.drawerClose : copy.v2.hud.drawerOpen}
            </button>
          </>
        )}
        {p.screen !== 'title' && (
          <button type="button" className="toggle btn-small" aria-expanded={p.notesOpen} onClick={p.onToggleNotes}>
            {copy.v2.hud.notesCount(p.notesUnlockedCount, DISCOVERY_IDS.length)}
          </button>
        )}
        <SoundToggle />
        <button type="button" className="btn btn-small" onClick={p.onOpenLimits}>
          {copy.dataAndLimits}
        </button>
        <LangSelect value={p.lang} onChange={p.onChangeLang} />
      </div>
    </header>
  )
}

export function TitleOverlay({
  manifest,
  hasProgress,
  onStart,
  onContinue,
  onJumpLab,
}: {
  manifest: Manifest
  /** 지난 판의 진행(확정 기록·막 이동)이 남아 있으면 [이어서 하기]를 함께 보여 준다 */
  hasProgress: boolean
  onStart(): void
  onContinue(): void
  onJumpLab(): void
}) {
  const d = manifest.display_dates
  return (
    <section className="v2-title-overlay" data-occlude>
      <span className="v2-eyebrow">{copy.v2.title.eyebrow}</span>
      <h1 className="v2-title-h1" data-screen-heading tabIndex={-1}>
        {copy.v2.title.headline.map((line) => (
          <span key={line}>{line}</span>
        ))}
      </h1>
      <p className="v2-title-sub">{copy.v2.title.sub}</p>
      <div className="v2-title-actions">
        {hasProgress && (
          <button type="button" className="btn btn-primary btn-big" onClick={onContinue}>
            {copy.v2.title.continueSaved}
          </button>
        )}
        <button type="button" className={`btn btn-big${hasProgress ? '' : ' btn-primary'}`} onClick={onStart}>
          {copy.v2.title.play}
        </button>
        <button type="button" className="link-button" onClick={onJumpLab}>
          {copy.v2.title.jumpLab}
        </button>
      </div>
      {hasProgress && <p className="small v2-title-newrun">{copy.v2.title.newRunNote}</p>}
      <div className="v2-title-foot">
        <p className="small">{copy.v2.title.meta}</p>
        <p className="small">{copy.dataChip(d.population, d.schedule, d.road_network)}</p>
        <p className="small">{copy.start.notPolicy}</p>
      </div>
    </section>
  )
}

export function PrologueHud({
  done,
  currentK,
  liveK,
  model,
  onNext,
  onSkip,
}: {
  done: boolean
  currentK: Kpis
  liveK: Kpis
  model: Model
  onNext(): void
  onSkip(): void
}) {
  const diff = lostVillages(liveK, currentK, model.pop)
  const gainedPop = diff.gained.reduce((s, i) => s + model.pop[i], 0)
  return (
    <section className="v2-hud-card" data-occlude>
      <span className="v2-eyebrow">{copy.v2.prologue.eyebrow}</span>
      <h2 className="v2-hud-q" data-screen-heading tabIndex={-1}>{copy.v2.prologue.question}</h2>
      <p className="v2-hud-body">
        {done
          ? copy.v2.prologue.guideDone(diff.gained.length, people(gainedPop), diff.thinner.length + diff.lost.length)
          : copy.v2.prologue.guideDrag}
      </p>
      <div className="v2-hud-actions">
        {done ? (
          <button type="button" className="btn btn-primary" onClick={onNext}>
            {copy.v2.prologue.next}
          </button>
        ) : (
          <button type="button" className="link-button" onClick={onSkip}>
            {copy.v2.prologue.skip}
          </button>
        )}
      </div>
    </section>
  )
}

export function Act1Hud({
  liveK,
  manifest,
}: {
  liveK: Kpis
  manifest: Manifest
}) {
  const achieved = liveK.zeroPop <= ACT1_ZERO_TARGET
  // 15,217 → 865 바닥 기준으로 진행률 계산
  const floor = 865
  const start = 15217
  const pctFill = Math.max(0, Math.min(100, ((start - liveK.zeroPop) / (start - floor)) * 100))
  const targetMarkPct = ((start - ACT1_ZERO_TARGET) / (start - floor)) * 100
  const remain = Math.max(0, liveK.zeroPop - ACT1_ZERO_TARGET)

  return (
    <section className={`v2-hud-card${achieved ? ' is-achieved' : ''}`} data-occlude>
      <div className="v2-hud-top">
        <span className="v2-eyebrow">{copy.v2.act1.eyebrow}</span>
        <Badge cls="REAL_DATA">{copy.briefing.realBadge(manifest.display_dates.schedule)}</Badge>
      </div>
      <h2 className="v2-hud-q" data-screen-heading tabIndex={-1}>{copy.v2.act1.question}</h2>
      <div className="v2-hero-row">
        <div>
          <span className="small">{copy.v2.act1.tensionLabel}</span>
          <strong className="v2-hero-num num">
            <HeroValue text={people(liveK.zeroPop)} />
          </strong>
        </div>
        <span className="v2-target-chip">{copy.v2.act1.goalLabel}</span>
      </div>
      <div className="v2-gauge" aria-hidden="true">
        <i className="v2-gauge-fill" style={{ width: `${pctFill.toFixed(1)}%` }} />
        <span className="v2-gauge-tick" style={{ left: `${targetMarkPct.toFixed(1)}%` }} />
      </div>
      <p className="v2-hud-status num">
        {achieved ? copy.v2.act1.statusAchieved(people(liveK.zeroPop)) : copy.v2.act1.statusRemaining(people(remain))}
      </p>
      <div className="v2-tension-strip num">
        <span>
          {copy.kpi.meanDays} <strong>{weekDays(liveK.meanDays)}</strong>
        </span>
        <span>
          {copy.kpi.cov3} <strong>{people(liveK.cov3Pop)}</strong>
        </span>
      </div>
      <p className="small v2-floor-note">{copy.v2.act1.physicalFloorHint}</p>
      <p className="small v2-integer-note">{copy.v2.act1.integerNote}</p>
    </section>
  )
}

export function Act2Hud({
  state,
  scenario,
  model,
  landscape,
  liveK,
}: {
  state: CampaignState
  scenario: Scenario
  model: Model
  landscape: Landscape
  liveK: Kpis
}) {
  const m = state.act2Mission
  const num = missionNumber(m)
  const mission = landscape.missions[m]
  const combo = comboFor(landscape, mission)
  const k15 = state.T === 15 ? liveK : computeKpis(model, state.alloc, 15)
  const st = missionStatus(k15, mission, combo)
  const question = m === 'm1' ? copy.v2.act2.m1Question : m === 'm2' ? copy.v2.act2.m2Question : copy.v2.act2.m3Question

  const heroVal =
    m === 'm1'
      ? missionDays(st.value, st.target)
      : m === 'm2'
        ? `${scenario.emds[k15.worstEmd].name} ${missionDays(st.value, st.target)}`
        : people(st.value)
  const targetVal = m === 'm3' ? people(st.target) : weekDays(st.target)

  // 2-2는 1.0일 기본 목표 + 1.5일 심화 눈금(최대 눈금 1.8일)
  const isM2 = m === 'm2'
  const gaugePct = isM2 ? Math.min(100, (st.value / 1.8) * 100) : Math.min(100, st.progress * 100)
  const m2BaseTick = (st.target / 1.8) * 100
  const m2StretchTick = (ACT2_M2_STRETCH / 1.8) * 100
  const m2StretchHit = isM2 && st.value >= ACT2_M2_STRETCH

  return (
    <section className={`v2-hud-card${st.achieved ? ' is-achieved' : ''}`} data-occlude>
      <div className="v2-hud-top">
        <span className="v2-eyebrow">{copy.v2.act2.eyebrow(num)}</span>
        <span className="v2-badge-pair">
          <Badge cls="REAL_DATA">{copy.badges.real10}</Badge>
          <Badge cls="SIMULATION_ASSUMPTION">{copy.badges.assumed5}</Badge>
        </span>
      </div>
      <h2 className="v2-hud-q" data-screen-heading tabIndex={-1}>{question}</h2>
      <div className="v2-hero-row">
        <strong className="v2-hero-num num">
          <HeroValue text={heroVal} />
        </strong>
        <span className="v2-target-chip num">{copy.missionCard.targetLabel(targetVal)}</span>
      </div>
      <div className="v2-gauge" aria-hidden="true">
        <i className="v2-gauge-fill" style={{ width: `${gaugePct.toFixed(1)}%` }} />
        {isM2 ? (
          <>
            <span className="v2-gauge-tick" style={{ left: `${m2BaseTick.toFixed(1)}%` }} />
            <span className={`v2-gauge-tick is-stretch${m2StretchHit ? ' is-hit' : ''}`} style={{ left: `${m2StretchTick.toFixed(1)}%` }} />
          </>
        ) : (
          <span className="v2-gauge-tick" style={{ left: '100%' }} />
        )}
      </div>
      <p className="v2-hud-status num">
        {st.achieved
          ? copy.missionCard.achieved(st.topPercent)
          : m === 'm3'
            ? copy.missionCard.remainingPop(people(st.remaining))
            : copy.missionCard.remainingDays(days1(st.remaining))}
      </p>
      {isM2 && (
        <p className={`small num${m2StretchHit ? ' is-stretch-done' : ''}`}>
          {m2StretchHit ? copy.v2.act2.m2StretchDone : copy.v2.act2.m2Stretch(weekDays(st.value))}
        </p>
      )}
      <div className="v2-tension-strip num">
        <span>
          {copy.kpi.cov1Sub(people(k15.zeroPop))}
        </span>
        <span>
          {m === 'm2'
            ? `${copy.kpi.meanDays} ${weekDays(k15.meanDays)}`
            : `${copy.kpi.worst} ${scenario.emds[k15.worstEmd].name} ${weekDays(k15.worstEmdDays)}`}
        </span>
      </div>
      <p className="small v2-carry-hint">{num === 1 ? copy.v2.act2.addedNotice : copy.v2.act2.carryHint}</p>
    </section>
  )
}

export function Act3Hud({
  state,
  model,
  onThreshold,
  onSource,
  onNext,
}: {
  state: CampaignState
  model: Model
  onThreshold(T: Threshold): void
  onSource(src: Act3Source): void
  onNext(): void
}) {
  const k10 = computeKpis(model, state.alloc, 10)
  const k15 = computeKpis(model, state.alloc, 15)
  const k20 = computeKpis(model, state.alloc, 20)
  // 이번 3막에서 10분과 20분을 모두 눌러 본 뒤 4막으로 간다(설계안 v2.0 §2 3장). 다른 화면에서 눌러 본 기록은 세지 않는다
  const ready = act3Ready(state)
  // 아직 확정하지 않은 갈래(2-1·2-2·2-3)를 고르면 미리 계산된 참고 배분이 들어온다: 그 사실을 함께 보여 준다
  const isReference = (id: Act3Source) => id !== 'current' && !state.results[id]
  const showingReference = isReference(state.act3Source)
  const sources: { id: Act3Source; label: string }[] = [
    { id: 'm2', label: copy.v2.act3.sourceM2 },
    { id: 'm1', label: copy.v2.act3.sourceM1 },
    { id: 'm3', label: copy.v2.act3.sourceM3 },
    { id: 'current', label: copy.v2.act3.sourceCurrent },
  ]

  return (
    <section className="v2-hud-card v2-act3-card" data-occlude>
      <div className="v2-hud-top">
        <span className="v2-eyebrow">{copy.v2.act3.eyebrow}</span>
        {/* 2장 배분(실제 10일 + 가정 5일)과 현재 실제 10일을 구분해 표시한다 */}
        {state.act3Source === 'current' ? (
          <Badge cls="REAL_DATA">{copy.badges.real10}</Badge>
        ) : (
          <span className="v2-badge-pair">
            <Badge cls="REAL_DATA">{copy.badges.real10}</Badge>
            <Badge cls="SIMULATION_ASSUMPTION">{copy.badges.assumed5}</Badge>
          </span>
        )}
      </div>
      <h2 className="v2-hud-q" data-screen-heading tabIndex={-1}>{copy.v2.act3.question}</h2>
      <p className="small">{copy.v2.act3.sub}</p>

      <div className="v2-dial" role="radiogroup" aria-label={copy.threshold.label}>
        {([10, 15, 20] as const).map((t) => {
          const active = state.T === t
          const seen = state.act3Tried.includes(t)
          return (
            <button
              key={t}
              type="button"
              role="radio"
              aria-checked={active}
              className={`v2-dial-btn${active ? ' is-active' : ''}${seen ? ' is-seen' : ''}`}
              onClick={() => onThreshold(t)}
            >
              <strong className="num">{copy.threshold.option(t)}</strong>
              <span className="num">{people(t === 10 ? k10.zeroPop : t === 15 ? k15.zeroPop : k20.zeroPop)}</span>
            </button>
          )
        })}
      </div>

      <div className="v2-act3-sources">
        <span className="small">{copy.v2.act3.sourceLabel}</span>
        <div className="v2-pill-row">
          {sources.map((s) => (
            <button
              key={s.id}
              type="button"
              className={`toggle btn-small${state.act3Source === s.id ? ' is-on' : ''}`}
              aria-pressed={state.act3Source === s.id}
              onClick={() => onSource(s.id)}
            >
              {s.label}
              {isReference(s.id) && <span className="v2-ref-tag">{copy.v2.act3.referenceTag}</span>}
            </button>
          ))}
        </div>
        {showingReference && <p className="small v2-ref-note">{copy.v2.act3.referenceNote}</p>}
      </div>

      <p className="v2-hud-body num">{copy.v2.act3.diffNote(people(k10.zeroPop), people(k15.zeroPop), people(k20.zeroPop))}</p>
      {state.T === 20 && <p className="small">{copy.v2.act3.blindspot20}</p>}

      <div className="v2-hud-actions">
        <button
          type="button"
          className="btn btn-primary"
          disabled={!ready}
          aria-describedby={ready ? undefined : 'v2-act3-tried-hint'}
          onClick={() => {
            if (ready) onNext()
          }}
        >
          {copy.v2.act3.next}
        </button>
        {!ready && (
          <span className="small" id="v2-act3-tried-hint">
            {copy.v2.act3.triedHint}
          </span>
        )}
      </div>
    </section>
  )
}

/** 1막·2막 확정 후 짧은 성찰 카드(다음 미션의 참고 배분을 절대 스포일러하지 않는다) */
export function ReflectionOverlay({
  state,
  scenario,
  model,
  currentK,
  onEditAgain,
  onProceed,
}: {
  state: CampaignState
  scenario: Scenario
  model: Model
  currentK: Kpis
  onEditAgain(): void
  onProceed(): void
}) {
  const deb = state.debrief
  // 확정 단추가 트레이와 함께 사라지므로, 성찰 창이 열리면 제목으로 포커스를 옮겨 스크린리더가 결과를 읽게 한다
  const headRef = useRef<HTMLHeadingElement>(null)
  const debKey = deb ? `${deb.kind}:${deb.mission ?? ''}` : ''
  useEffect(() => {
    if (debKey) headRef.current?.focus({ preventScroll: true })
  }, [debKey])
  if (!deb) return null

  if (deb.kind === 'act1') {
    const k15 = computeKpis(model, state.alloc, 15)
    // 지금 실제 일정(격주 0.5일 그대로) 대비, 하루 이상 늘거나 줄어든 마을을 같은 기준(±1일)으로 센다
    const diff = villageChangeCounts(k15, currentK)
    const trend = k15.zeroPop < currentK.zeroPop ? 'less' : k15.zeroPop > currentK.zeroPop ? 'more' : 'same'
    return (
      <aside className="v2-reflection" role="dialog" aria-label={copy.v2.act1.debriefTitle} data-occlude>
        <span className="v2-eyebrow">{copy.v2.act1.eyebrow}</span>
        <h2 ref={headRef} tabIndex={-1}>
          {copy.v2.act1.debriefTitle}
        </h2>
        <p className="v2-ref-body num">
          {copy.v2.act1.debriefVsReal(people(k15.zeroPop), people(currentK.zeroPop), trend)}{' '}
          {copy.v2.act1.debriefBody(people(k15.zeroPop), weekDays(k15.meanDays), people(k15.cov3Pop))}
        </p>
        <div className="v2-ref-stats num">
          <div>
            <span className="small">{copy.world.betterLabel}</span>
            <strong>{copy.world.sideVillages(diff.better)}</strong>
          </div>
          <div>
            <span className="small">{copy.world.worseLabel}</span>
            <strong>{copy.world.sideVillages(diff.worse)}</strong>
          </div>
        </div>
        <p className="small">{copy.v2.act1.debriefBridge}</p>
        <div className="v2-ref-actions">
          <button type="button" className="btn" onClick={onEditAgain}>
            {copy.debrief.again}
          </button>
          <button type="button" className="btn btn-primary" onClick={onProceed}>
            {copy.v2.act1.toAct2}
          </button>
        </div>
      </aside>
    )
  }

  const m = deb.mission ?? state.act2Mission
  const res = state.results[m]
  if (!res) return null
  const num = missionNumber(m)
  const nextM = nextAct2Mission(m)
  const deltas = kpiDeltas(res.k15, currentK)
  const prevRes = m === 'm2' ? state.results.m1 : m === 'm3' ? state.results.m2 : null
  const prevDiff = prevRes ? villageChangeCounts(res.k15, prevRes.k15) : null

  return (
    <aside className="v2-reflection" role="dialog" aria-label={copy.v2.act2.debriefTitle(copy.missions[m].name)} data-occlude>
      <div className="v2-hud-top">
        <span className="v2-eyebrow">{copy.v2.act2.eyebrow(num)}</span>
        <span className="v2-badge-pair">
          <Badge cls="REAL_DATA">{copy.badges.real10}</Badge>
          <Badge cls="SIMULATION_ASSUMPTION">{copy.badges.assumed5}</Badge>
        </span>
      </div>
      <h2 ref={headRef} tabIndex={-1}>
        {copy.v2.act2.debriefTitle(copy.missions[m].name)}
      </h2>
      <p className="v2-ref-verdict num">
        <strong>{copy.world.verdict(res.status.achieved)}</strong> {copy.world.rank(res.status.topPercent)}
      </p>
      {prevDiff && prevRes && (
        <p className="v2-ref-body num">{copy.v2.act2.debriefComparePrev(missionNumber(prevRes.mission), prevDiff.better, prevDiff.worse)}</p>
      )}
      <p className="small">{copy.debrief.mixedEffect}</p>

      <table className="v2-mini-table">
        <thead>
          <tr>
            <th>{copy.world.debriefCols[0]}</th>
            <th>{copy.world.debriefCols[1]}</th>
            <th>{copy.world.debriefCols[2]}</th>
          </tr>
        </thead>
        <tbody>
          {deltas.map((d) => (
            <tr key={d.key}>
              <td>{KPI_NAME[d.key]}</td>
              <td className="num">{fmtKpi(d.key, d.now, res.k15, scenario)}</td>
              <td className="num">
                <Delta change={d.change} text={diffText(d, true)} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <p className="small">{nextM ? copy.v2.act2.debriefCarryNote : copy.v2.act2.debriefLastNote}</p>

      <div className="v2-ref-actions">
        <button type="button" className="btn" onClick={onEditAgain}>
          {copy.debrief.again}
        </button>
        <button type="button" className="btn btn-primary" onClick={onProceed}>
          {nextM ? copy.v2.act2.debriefNext(missionNumber(nextM)) : copy.v2.act2.debriefToAct3}
        </button>
      </div>
    </aside>
  )
}

/** 큰 수치의 숫자와 단위를 나눠 숫자를 또렷하게(「865명」 → 865 + 명). 숫자로 시작하지 않는 값(「탄천면 주 1.0일」)은 그대로 */
function HeroValue({ text }: { text: string }) {
  const m = /^([+−-]?[\d.,]+)(\s?\D+)$/u.exec(text)
  if (!m) return <>{text}</>
  return (
    <>
      {m[1]}
      <span className="v2-hero-unit">{m[2]}</span>
    </>
  )
}
