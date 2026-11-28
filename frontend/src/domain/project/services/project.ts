import type { RationaleView } from '../entities/Project'
import { DEFAULT_RATIONALE_VIEW, UNAVAILABLE_RATIONALE_VIEWS } from '../entities/Project'

export function isRationaleView(value: unknown): value is RationaleView {
    return value === 'structure' || value === 'timeline'
}

/** API の値を表示方法にする。分からない値・ない値（012 より前の DB）は構造ベース */
export function toRationaleView(value: unknown): RationaleView {
    return isRationaleView(value) ? value : DEFAULT_RATIONALE_VIEW
}

/** その表示方法がもう使えるか（時系列ベースは今後作る） */
export function isRationaleViewAvailable(view: RationaleView): boolean {
    return !UNAVAILABLE_RATIONALE_VIEWS.has(view)
}
