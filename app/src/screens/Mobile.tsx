import { useEffect, useMemo, useRef, useState } from 'react'

import { copy } from '../content/copy'
import type { Lang } from '../content/i18n'
import type { AppData } from '../data/types'
import { people } from '../engine/format'
import { buildModel, computeKpis, tierOf } from '../engine/kpi'
import { buildHillshade } from '../stage/hillshade'
import { LangSwitch } from '../ui/LangSwitch'
import { MiniMap } from '../ui/MiniMap'
import { FinaleLegend } from './Finale'

/**
 * 휴대폰 안내(설계안 5-10 · 6-32). 폭 768 미만이거나 가로로 돌린 휴대폰(터치 기기에서 높이 500 미만)에서 게임 대신 보인다.
 * 플레이는 열지 않는다. 대신 지금 실제 주 10일이 닿는 모습(S6과 같은 작은 지도, 실제 자료 + 계산값)과
 * 게임에서 할 일을 보여 주고, 주소를 컴퓨터로 보낼 수 있게 한다. 참고 배분은 보이지 않는다(확정 뒤에만, 10-1).
 */
export function MobileNotice({ lang, onLang, onData, data }: { lang: Lang; onLang(l: Lang): void; onData(): void; data: AppData | null }) {
  return (
    <main className="mobile" aria-labelledby="mobile-title">
      <LangSwitch value={lang} onChange={onLang} />
      <div className="small">
        {copy.scenario} · {copy.subtitle}
      </div>
      <h1 id="mobile-title">{copy.start.headline}</h1>
      {data && <NowMap data={data} />}
      <h2 className="mobile-h2">{copy.mobile.stepsTitle}</h2>
      <ol className="mobile-steps">
        {copy.start.steps.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ol>
      <div className="mobile-play">
        <p className="mobile-body">{copy.mobile.body}</p>
        <p className="small">{copy.mobile.why}</p>
        <SendLink lang={lang} />
      </div>
      <p className="small">{copy.start.notPolicy}</p>
      <button type="button" className="btn" onClick={onData}>
        {copy.dataAndLimits}
      </button>
    </main>
  )
}

/** 지금 실제 배분(주 10일)의 위에서 본 지도와 사실 한 줄. 값은 앱 계산 엔진으로 낸다(15분 기준). */
function NowMap({ data }: { data: AppData }) {
  const { scenario, geometry, manifest } = data
  const now = useMemo(() => {
    const model = buildModel(scenario)
    const k = computeKpis(model, scenario.current_allocation, 15)
    let zero = 0
    for (const d of k.villageDays) if (tierOf(d) === 0) zero++
    return { k, zero }
  }, [scenario])
  // 무대가 없으므로 S6의 대체 바탕(높이 음영)을 쓴다. 2D 캔버스가 없거나 그리지 못하면 바탕색
  const hillshade = useMemo(() => {
    try {
      return buildHillshade(geometry, data.terrain)
    } catch {
      return null
    }
  }, [geometry, data.terrain])
  const pop = people(now.k.zeroPop)
  return (
    <section className="mobile-now" aria-labelledby="mobile-now-title">
      <h2 id="mobile-now-title" className="mobile-h2">
        {copy.mobile.mapTitle}
      </h2>
      <MiniMap
        geometry={geometry}
        scenario={scenario}
        k={now.k}
        alloc={scenario.current_allocation}
        hillshade={hillshade}
        label={copy.mobile.mapLabel(now.zero, pop)}
        showWorst={false}
      />
      <p className="mobile-fact">{copy.mobile.fact(now.zero, pop)}</p>
      <p className="small">{copy.mobile.factSmall(manifest.display_dates.schedule)}</p>
      <FinaleLegend worst={false} />
    </section>
  )
}

/** 컴퓨터로 주소 보내기: 기기 공유가 있으면 공유, 없으면 복사. 둘 다 안 되면 주소를 글로 남긴다. 외부 호출은 없다. */
function SendLink({ lang }: { lang: Lang }) {
  const [msg, setMsg] = useState<'copied' | 'failed' | null>(null)
  const url = `${location.origin}${location.pathname}${lang === 'ko' ? '' : `?lang=${lang}`}`
  const canShare = typeof navigator.share === 'function'
  const timer = useRef(0)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  const copyUrl = async () => {
    try {
      await navigator.clipboard.writeText(url)
      setMsg('copied')
      return
    } catch {
      // QR 앱 안의 브라우저 등은 클립보드 API를 막는다 → 옛 방식으로 한 번 더
    }
    setMsg(legacyCopy(url) ? 'copied' : 'failed')
  }
  const send = async () => {
    if (canShare) {
      try {
        await navigator.share({ title: `${copy.scenario} · ${copy.subtitle}`, url })
        return
      } catch (e) {
        // 사용자가 공유 창을 닫은 것은 실패가 아니다
        if (e instanceof DOMException && e.name === 'AbortError') return
      }
    }
    await copyUrl()
  }
  return (
    <div className="mobile-send">
      <div className="actions">
        <button type="button" className="btn btn-primary" onClick={send}>
          {canShare ? copy.mobile.share : copy.mobile.copy}
        </button>
        {canShare && (
          <button type="button" className="btn" onClick={copyUrl}>
            {copy.mobile.copy}
          </button>
        )}
      </div>
      <p className="mobile-url num">{url.replace(/^https?:\/\//, '')}</p>
      <p className="small" role="status">
        {msg === 'copied' ? copy.mobile.copied : msg === 'failed' ? copy.mobile.copyFailed : ''}
      </p>
    </div>
  )
}

/** 클립보드 API가 막힌 브라우저용: 보이지 않는 글상자를 골라 복사 명령을 보낸다. 성공 여부를 돌려준다. */
function legacyCopy(text: string): boolean {
  const ta = document.createElement('textarea')
  ta.value = text
  ta.setAttribute('readonly', '')
  ta.style.position = 'fixed'
  ta.style.opacity = '0'
  document.body.appendChild(ta)
  const active = document.activeElement
  ta.select()
  let ok = false
  try {
    ok = document.execCommand('copy')
  } catch {
    ok = false
  }
  ta.remove()
  if (active instanceof HTMLElement) active.focus()
  return ok
}

/**
 * 세로로 세운 태블릿·좁고 긴 창(폭 768~1099, 세로가 더 김) 안내. 게임은 뒤에서 그대로 돌고(판 상태 유지),
 * 가로로 돌리면 저절로 사라진다. `이대로 보기`로 닫을 수도 있다.
 */
export function RotateNotice({ onDismiss }: { onDismiss(): void }) {
  const btn = useRef<HTMLButtonElement>(null)
  const dismiss = useRef(onDismiss)
  dismiss.current = onDismiss
  useEffect(() => {
    btn.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') dismiss.current()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  return (
    <div className="rotate-notice" role="dialog" aria-modal="true" aria-labelledby="rotate-title">
      <div className="rotate-card paper">
        <h2 id="rotate-title">{copy.rotate.title}</h2>
        <p>{copy.rotate.body}</p>
        <button type="button" className="btn btn-primary" ref={btn} onClick={onDismiss}>
          {copy.rotate.dismiss}
        </button>
      </div>
    </div>
  )
}
