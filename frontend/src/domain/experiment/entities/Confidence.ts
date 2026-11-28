/**
 * 質問ごとの自信度（5 段階）。被験者が回答と一緒に選ぶ。question_attempts.confidence に保存する。
 * 操作ログの「迷い」と照らし合わせ、迷わずに着いたのに自信が低い、などのずれを見つけるのに使う。
 */
export type Confidence = 1 | 2 | 3 | 4 | 5

export const CONFIDENCE_LEVELS: readonly { value: Confidence; label: string }[] = [
    { value: 1, label: "まったく自信がない" },
    { value: 2, label: "あまり自信がない" },
    { value: 3, label: "どちらともいえない" },
    { value: 4, label: "やや自信がある" },
    { value: 5, label: "とても自信がある" },
]
