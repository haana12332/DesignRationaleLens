import hiddenIcon from "@/assets/icon-small-visibility-hidden.svg?raw"
import visibleIcon from "@/assets/icon-visibility-visible.svg?raw"

import * as styles from "./ModeToolbar.css"

export type EditorMode = "design" | "prototype"

type Props = {
    mode: EditorMode
    onChangeMode: (mode: EditorMode) => void
    /** プレビューできるページがないときは false */
    canPreview: boolean
    onPreview: () => void
    /** 設計根拠を表示中か */
    rationaleVisible: boolean
    onToggleRationale: () => void
    /** undo できる操作が残っているか */
    canUndo: boolean
    onUndo: () => void
}

/** キャンバス上部のツールバー。デザイン／プロトタイプの切り替え、設計根拠の表示切り替え、プレビュー起動 */
export function ModeToolbar({
    mode, onChangeMode, canPreview, onPreview,
    rationaleVisible, onToggleRationale,
    canUndo, onUndo,
}: Props) {
    return (
        <div className={styles.toolbar} data-log-region="toolbar">
            <div className={styles.segment} role="tablist">
                {(["design", "prototype"] as const).map((m) => (
                    <button
                        key={m}
                        role="tab"
                        aria-selected={mode === m}
                        className={`${styles.segmentButton} ${mode === m ? styles.segmentButtonActive : ""}`}
                        onClick={() => onChangeMode(m)}
                        title="Shift+E で切り替え"
                    >
                        {m === "design" ? "デザイン" : "プロトタイプ"}
                    </button>
                ))}
            </div>

            <div className={styles.divider} />

            {/* undo ボタン（Ctrl+Z） */}
            <button
                className={styles.iconButton}
                disabled={!canUndo}
                aria-label="元に戻す"
                title="元に戻す (Ctrl+Z)"
                onClick={onUndo}
            >
                ↩
            </button>

            <div className={styles.divider} />

            {/* 設計根拠の表示／非表示。表示中は Visibility アイコン */}
            <button
                className={`${styles.iconButton} ${rationaleVisible ? styles.iconButtonActive : ""}`}
                aria-pressed={rationaleVisible}
                aria-label={rationaleVisible ? "設計根拠を隠す" : "設計根拠を表示"}
                title={rationaleVisible ? "設計根拠を隠す" : "設計根拠を表示"}
                onClick={onToggleRationale}
                dangerouslySetInnerHTML={{ __html: rationaleVisible ? visibleIcon : hiddenIcon }}
            />

            <div className={styles.divider} />

            <button className={styles.previewButton} disabled={!canPreview} onClick={onPreview} title="新しいタブでプレビューを開く">
                ▶ プレビュー
            </button>
        </div>
    )
}
