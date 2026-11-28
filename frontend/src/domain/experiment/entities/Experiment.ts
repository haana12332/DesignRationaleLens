/** 1 つの課題 = 1 つの質問。被験者は自由記述で回答する */
export type Task = {
    /** DB（question_attempts.task_id / question_id）に保存する識別子。課題セット内で一意にする（例: "q1"） */
    id: string
    /** 被験者に見せる質問文（question_attempts.question_text に保存） */
    question: string
    /** 正解（模範解答）。被験者には見せず、採点用に question_attempts.expected_answer に保存する */
    answer: string
}

/** 被験者 1 人が 1 回の実験で解く課題のまとまり */
export type TaskSet = {
    id: string
    label: string
    /** どのプロジェクトに対する質問か（DB の experiment_sessions.project_name に保存する） */
    projectName: string
    tasks: Task[]
}

/** 被験者の学年 */
export const GRADES = [
    "学部1年",
    "学部2年",
    "学部3年",
    "学部4年",
    "修士1年",
    "修士2年",
    "博士",
    "社会人",
    "その他",
] as const
export type Grade = (typeof GRADES)[number]

/** 課題を始める前に聞く被験者の属性 */
export type ParticipantProfile = {
    /** 所属（例: 〇〇大学 〇〇学部 〇〇研究室） */
    affiliation: string
    grade: Grade
    /** デザイン系の業務経験があるか */
    hasDesignWorkExperience: boolean
    /** UI 設計の経験年数 */
    uiDesignYears: number
}

/** 課題セットの進み具合（未着手は記録しない） */
export type TaskSetProgress = "in_progress" | "finished"

/**
 * いま実験中の被験者。ホーム画面で 1 回だけ入力し、その被験者の全課題で使い回す。
 * 「終了」を押すまで端末に保存しておく。
 */
export type Participant = {
    participantId: string
    profile: ParticipantProfile
    /** 登録した日時（ISO） */
    registeredAt: string
    /** 課題セット ID → 進み具合 */
    progress: Record<string, TaskSetProgress>
}

/** 出題順に番号を振った課題 */
export type FlatQuestion = {
    /** 出題順の通し番号（0 始まり） */
    index: number
    task: Task
}

export type OperationEventType =
    | "scroll"
    | "pan"
    | "zoom"
    | "click"
    | "select"
    | "drawer_open"
    | "drawer_close"
    | "rationale_toggle"
    | "page_reload"

/** 操作した対象の要素の情報 */
export type LogTarget = {
    tag?: string
    /** 一番近い祖先の data-log-id */
    logId?: string
    /** 要素のテキストの先頭 */
    text?: string
    ariaLabel?: string
    /** 要素の id。キャンバス上の SVG なら Figma のレイヤー名（例: O_Header） */
    elementId?: string
    layerNodeId?: string
    layerName?: string
    layer?: string
}

/** 1 問分のログに入るイベント（スクロール・パン・ズームは「ひとまとまり」にまとめたもの） */
export type OperationEvent = {
    seq: number
    type: OperationEventType
    /** ISO 形式の日時 */
    occurredAt: string
    /** その質問の開始からの経過ミリ秒 */
    elapsedMs: number
    region: string | null
    target: LogTarget | null
    detail: Record<string, unknown> | null
}

export type RegionMetrics = {
    scroll: number
    scrollEvents: number
    scrollDistance: number
    pan: number
    zoom: number
    click: number
}

export type AttemptMetrics = {
    /** スクロール操作の回数（ひとまとまり単位） */
    scrollCount: number
    /** scroll イベントの生の回数 */
    scrollEventCount: number
    /** スクロール移動量の絶対値の合計（px） */
    scrollDistance: number
    panCount: number
    zoomCount: number
    clickCount: number
    selectCount: number
    byRegion: Record<string, RegionMetrics>
}

/** ログを取らない領域（実験用ドロワー自身） */
export const EXPERIMENT_REGION = "experiment"

/** 同じ領域で、この間隔未満で続いたスクロール（パン・ズーム）は 1 回の操作とみなす */
export const GESTURE_GAP_MS = 300
