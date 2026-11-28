import { useRef, useState } from "react"
import { useQueryClient } from "@tanstack/react-query"

import type { LayerNode } from "@/domain/layerTree"
import { importRationalesFromHtml, parseRationaleHtml, type ImportStats } from "@/infra/rationaleApi"

import * as styles from "./RationaleImportModal.css"

type Props = {
    projectId: string
    /** ログの要素名と照らし合わせて、自動で紐づける要素 */
    layerNodes: readonly LayerNode[]
    /** 画面遷移が付いている要素（状態遷移の判断をリンクに紐づけるため） */
    transitionSourceIds: ReadonlySet<string>
    onClose: () => void
}

export function RationaleImportModal({ projectId, layerNodes, transitionSourceIds, onClose }: Props) {
    const fileInputRef = useRef<HTMLInputElement>(null)
    const [stats, setStats] = useState<ImportStats | null>(null)
    const [htmlContent, setHtmlContent] = useState<string | null>(null)
    const [status, setStatus] = useState<"idle" | "importing" | "done" | "error">("idle")
    const [errorMsg, setErrorMsg] = useState<string | null>(null)
    const [importedCount, setImportedCount] = useState<number | null>(null)
    const queryClient = useQueryClient()

    function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
        const file = e.target.files?.[0]
        if (!file) return
        setStats(null)
        setHtmlContent(null)
        setStatus("idle")
        setErrorMsg(null)
        setImportedCount(null)

        const reader = new FileReader()
        reader.onerror = () => {
            setErrorMsg(`ファイルの読み込みに失敗しました: ${reader.error?.message ?? "不明なエラー"}`)
            setStatus("error")
        }
        reader.onload = (ev) => {
            try {
                const content = ev.target?.result as string
                if (!content) {
                    setErrorMsg("ファイルの内容が空です。")
                    setStatus("error")
                    return
                }
                setHtmlContent(content)
                const { stats: s } = parseRationaleHtml(content, layerNodes, transitionSourceIds)
                setStats(s)
                setStatus("idle")
            } catch (err) {
                setErrorMsg(`ファイルのパースに失敗しました: ${(err as Error).message}`)
                setStatus("error")
            }
        }
        reader.readAsText(file, "utf-8")
    }

    async function handleImport() {
        if (!htmlContent) return
        setStatus("importing")
        setErrorMsg(null)
        setImportedCount(null)
        try {
            const result = await importRationalesFromHtml(projectId, htmlContent, layerNodes, transitionSourceIds)
            await queryClient.invalidateQueries({ queryKey: ["rationales"] })
            setImportedCount(result.imported)
            setStatus("done")
        } catch (err) {
            setErrorMsg((err as Error).message)
            setStatus("error")
        }
    }

    const canImport = !!htmlContent && !!stats && stats.total > 0 && status !== "importing" && status !== "done"

    return (
        <div className={styles.overlay} onClick={onClose}>
            <div className={styles.dialog} onClick={(e) => e.stopPropagation()}>
                <p className={styles.title}>設計根拠ログをインポート</p>

                <div className={styles.fileArea}>
                    <span className={styles.fileLabel}>HTML ファイルを選択（Figmaプラグインの書き出しファイル）</span>
                    <input
                        ref={fileInputRef}
                        type="file"
                        accept=".html,.htm"
                        onChange={handleFileChange}
                        style={{ fontSize: 12 }}
                    />
                </div>

                {/* パース結果プレビュー */}
                {stats && stats.total > 0 && (
                    <div className={styles.previewBox}>
                        <span className={styles.previewRow}>✓ {stats.total} 件を検出（全 {stats.rawTotal} 行中）</span>
                        <span className={styles.previewRow}>
                            スキップ: 判断の種類なし {stats.skippedNoDetermineType} 件、コメントなし {stats.skippedNoContent} 件
                        </span>
                        <span className={styles.previewRow}>
                            要素に自動で紐づけ: {stats.linked} 件（構造型にも表示されます）
                        </span>
                        {stats.unlinked > 0 && (
                            <span className={styles.previewRow}>
                                未紐づけ: {stats.unlinked} 件（同じ名前の要素が複数 {stats.unlinkedAmbiguous} 件、要素が見つからない{" "}
                                {stats.unlinkedNotFound} 件、プロパティの選択などが必要 {stats.unlinkedUnsupported} 件）
                                — 時系列型の編集で、キャンバスから要素を選んで紐づけられます
                            </span>
                        )}
                        <span className={styles.previewRow}>変更内容はタイトルに、コメントはコメント欄に入ります</span>
                    </div>
                )}

                {/* 0件ワーニング */}
                {stats && stats.total === 0 && status !== "error" && (
                    <div className={styles.warnBanner}>
                        <span className={styles.warnBannerTitle}>⚠ インポート対象が 0 件です</span>
                        <span className={styles.warnBannerBody}>
                            全 {stats.rawTotal} 行を確認しましたが、有効なレコードが見つかりませんでした。
                        </span>
                        <span className={styles.warnBannerBody}>
                            スキップ内訳 — 判断の種類なし: {stats.skippedNoDetermineType} 件、コメントなし: {stats.skippedNoContent} 件
                        </span>
                        <span className={styles.warnBannerBody}>
                            Figmaプラグインの書き出しHTMLファイル（列: #/時刻/操作/種類/要素名/変更内容/画像/判断の種類/対象の階層/コメント）を選択してください。
                        </span>
                    </div>
                )}

                {/* 完了メッセージ */}
                {status === "done" && (
                    <span className={styles.statusText}>
                        {importedCount !== null
                            ? `✓ ${importedCount} 件をインポートしました`
                            : "インポート完了しました"}
                    </span>
                )}

                {/* エラーバナー */}
                {status === "error" && errorMsg && (
                    <div className={styles.errorBanner}>
                        <span className={styles.errorBannerTitle}>⛔ エラーが発生しました</span>
                        <span className={styles.errorBannerBody}>{errorMsg}</span>
                    </div>
                )}

                <div className={styles.actions}>
                    <button className={styles.btnSecondary} onClick={onClose}>
                        キャンセル
                    </button>
                    <button
                        className={styles.btnPrimary}
                        disabled={!canImport}
                        onClick={handleImport}
                    >
                        {status === "importing" ? "インポート中…" : "インポート実行"}
                    </button>
                </div>
            </div>
        </div>
    )
}
