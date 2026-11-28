/** project（プロジェクト）の窓口。domain/project の外からはこのファイル経由でのみ import する */
export type { Project, RationaleView } from './entities/Project'
export {
    DEFAULT_RATIONALE_VIEW,
    RATIONALE_VIEW_DESCRIPTION,
    RATIONALE_VIEW_LABEL,
} from './entities/Project'
export { isRationaleView, isRationaleViewAvailable, toRationaleView } from './services/project'
