import { useState } from "react"
import type { KeyboardEvent } from "react"

import editIconRaw from "@/assets/icon-edit.svg?raw"
import type { RationaleImage } from "@/domain/designDecision"
import { IMAGES_FIELD } from "@/domain/designDecision"
import type { LayerNode } from "@/domain/layerTree"
import { LayerLabel } from "@/presentation/components/LayerIcon"

import * as styles from "../RationaleContainers.css"
import { FieldEditor, FieldView } from "./fields"
import * as editor from "./RationaleEditor.css"

const editIcon = editIconRaw.replace(/fill="white"/g, 'fill="currentColor"')

type Props = {
    /** 選択中のノード（コンポーネント） */
    node: LayerNode
    /** ノードの種類（名前の前のアイコンに使う） */
    nodeKind?: string | null
    /** 目的（オブジェクトの目的の設計根拠のコメント）。まだなければ null */
    purpose: string | null
    /** 目的に付けた画像 */
    purposeImages: RationaleImage[]
    /** 目的を編集中か（＋ から「オブジェクトの目的」を選んだときも true になる） */
    editingPurpose: boolean
    onStartEditPurpose: () => void
    onCancelPurpose: () => void
    onSavePurpose: (text: string, images: RationaleImage[]) => Promise<void>
}

/**
 * 左コンテナの上部：対象コンポーネント → 目的。
 * 目的の文章をクリックすると、その場で修正できる。
 */
export function NodeOverview(props: Props) {
    const { node, nodeKind, purpose, purposeImages, editingPurpose, onStartEditPurpose } = props
    return (
        <div className={styles.overview}>
            <div className={styles.componentBlock}>
                <p className={styles.componentLabel}>対象コンポーネント</p>
                <p className={styles.componentName}><LayerLabel figmaId={node.figmaId} layer={node.layer} nodeKind={nodeKind} size="text" /></p>
            </div>

            <div className={styles.purposeHeader}>
                <h3 className={styles.purposeHeading}>作成理由</h3>
                {!editingPurpose && (
                    <button
                        type="button"
                        className={editor.iconButton}
                        onClick={onStartEditPurpose}
                        aria-label="目的を修正する"
                        title="目的を修正する"
                        dangerouslySetInnerHTML={{ __html: editIcon }}
                    />
                )}
            </div>
            {editingPurpose ? (
                <PurposeEditor {...props} />
            ) : (
                <p
                    className={`${styles.purposeText} ${editor.fieldText} ${purpose ? "" : styles.purposeEmpty}`}
                    data-purpose
                >
                    {purpose ?? "目的はまだ書かれていません（鉛筆アイコンから入力）"}
                </p>
            )}
            {!editingPurpose && purposeImages.length > 0 && (
                <FieldView field={IMAGES_FIELD} value={purposeImages} />
            )}
        </div>
    )
}

function PurposeEditor({ purpose, purposeImages, onCancelPurpose, onSavePurpose }: Props) {
    const [text, setText] = useState(purpose ?? "")
    const [images, setImages] = useState<RationaleImage[]>(purposeImages)
    const [saving, setSaving] = useState(false)
    const [error, setError] = useState<string | null>(null)

    async function save() {
        if (saving) return
        // 目的は空でも保存できる（画像だけ・あとで書く場合もある）
        setSaving(true)
        setError(null)
        try {
            await onSavePurpose(text.trim(), images)
        } catch (err) {
            setError((err as Error).message)
            setSaving(false)
        }
    }

    function handleKeyDown(e: KeyboardEvent) {
        if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
            e.preventDefault()
            void save()
        } else if (e.key === "Escape") {
            e.preventDefault()
            onCancelPurpose()
        }
    }

    return (
        <div className={styles.purposeEditor} onKeyDown={handleKeyDown}>
            <textarea
                className={editor.textarea}
                value={text}
                onChange={(e) => setText(e.target.value)}
                autoFocus
                placeholder="このコンポーネントの目的は？"
            />
            <FieldEditor
                field={IMAGES_FIELD}
                value={images}
                onChange={(v) => setImages(Array.isArray(v) ? (v as RationaleImage[]) : [])}
            />
            {error && <p className={editor.errorText}>{error}</p>}
            <div className={editor.actions}>
                <span className={editor.actionsHint}>Ctrl+Enter で保存 / Esc で取り消し</span>
                <button type="button" className={editor.smallButton} onClick={onCancelPurpose} disabled={saving}>
                    キャンセル
                </button>
                <button type="button" className={editor.primaryButton} onClick={() => void save()} disabled={saving}>
                    {saving ? "保存中…" : "保存"}
                </button>
            </div>
        </div>
    )
}
