/**
 * 「공주 관찰 노트」 서랍(FieldNotesDrawer).
 * 별점·등급 대신, 직접 조작하며 발견한 공주시 실제 공간 데이터의 7가지 사실을 카드 형태로 보여 준다.
 */

import { copy } from '../content/copy'
import { DISCOVERY_IDS, type DiscoveryId } from '../state/discoveries'
import { useDialogFocus } from './common'

interface Props {
  open: boolean
  unlocked: ReadonlySet<DiscoveryId>
  onClose(): void
}

export function FieldNotesDrawer({ open, unlocked, onClose }: Props) {
  const headRef = useDialogFocus<HTMLHeadingElement>(open)
  if (!open) return null
  return (
    <aside className="v2-drawer v2-notes-drawer" role="dialog" aria-label={copy.v2.notes.title} data-occlude>
      <div className="v2-drawer-head">
        <div>
          <span className="v2-drawer-eyebrow num">
            {unlocked.size} / {DISCOVERY_IDS.length}
          </span>
          <h2 ref={headRef} tabIndex={-1}>
            {copy.v2.notes.title}
          </h2>
          <p className="small">{copy.v2.notes.subtitle}</p>
        </div>
        <button type="button" className="btn btn-small" onClick={onClose}>
          {copy.region.close}
        </button>
      </div>
      <div className="v2-drawer-body">
        <ul className="notes-list">
          {DISCOVERY_IDS.map((id, idx) => {
            const isOpen = unlocked.has(id)
            const item = copy.v2.notes.items[id]
            return (
              <li key={id} className={`note-card${isOpen ? ' is-unlocked' : ' is-locked'}`}>
                <div className="note-card-head">
                  <span className="note-idx num">0{idx + 1}</span>
                  <strong>{isOpen ? item.title : copy.v2.notes.locked}</strong>
                </div>
                <p className={isOpen ? 'note-body' : 'note-hint'}>{isOpen ? item.body : item.hint}</p>
              </li>
            )
          })}
        </ul>
      </div>
    </aside>
  )
}
