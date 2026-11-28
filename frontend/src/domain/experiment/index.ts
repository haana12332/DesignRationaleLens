/** experiment（被験者実験の操作ログ）の窓口。domain/experiment の外からはこのファイル経由でのみ import する */
export type {
    AttemptMetrics,
    LogTarget,
    FlatQuestion,
    Grade,
    Participant,
    ParticipantProfile,
    TaskSetProgress,
    OperationEvent,
    OperationEventType,
    RegionMetrics,
    Task,
    TaskSet,
} from "./entities/Experiment"
export { EXPERIMENT_REGION, GESTURE_GAP_MS, GRADES } from "./entities/Experiment"
export type { Confidence } from "./entities/Confidence"
export { CONFIDENCE_LEVELS } from "./entities/Confidence"
export type { ContinuousKind, RawSample } from "./services/gestureAggregator"
export { aggregateSamples } from "./services/gestureAggregator"
export { flattenQuestions, taskSetsForProject, validateTaskSet } from "./services/flattenQuestions"
export { TASK_SETS } from "./taskSets"
