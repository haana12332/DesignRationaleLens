/** stateGroup（状態グループ）の窓口。domain/stateGroup の外からはこのファイル経由でのみ import する */
export type { ComponentState, ComponentStateGroup } from './entities/StateGroup'
export { DEFAULT_BASE_STATE_NAME, STATEFUL_LAYERS } from './entities/StateGroup'
export { canAddState, groupOfNode, orderedStates, stateNodeIds } from './services/stateGroup'
