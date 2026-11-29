import { useEffect, useId, useState } from "react"
import type { ClipboardEvent, KeyboardEvent, ReactNode } from "react"

import editIconRaw from "@/assets/icon-edit.svg?raw"
import type { RationalePayload, RecordChoice, RecordField } from "@/domain/designDecision"
import {
    hasContent, mainTextField, measurementsOf, normalizePayload, SNAPSHOTS_KEY, TITLE_KEY, titleOf, withMeasurements,
} from "@/domain/designDecision"

import * as measurementStyles from "../measurement/Measurement.css"
import { MeasurementEditor } from "../measurement/MeasurementEditor"
import { useMeasurementContext } from "../measurement/MeasurementContext"
import { asImages, filesToImages, pastedImageFiles } from "@/presentation/utils/imageFiles"

import { FieldEditor, FieldView } from "./fields"
import * as styles from "./RationaleEditor.css"

const isImageField = (f: RecordField) => f.kind === "image" || f.kind === "images"

/** 画像の欄に入っている枚数 */
function imageCountOf(field: RecordField, value: RationalePayload[string]): number {
    if (field.kind === "images") return asImages(value).length
    return value && typeof value === "object" && !Array.isArray(value) && value.dataUrl ? 1 : 0
}

/** 操作ログから取り込んだ「記録時の画面」の表示（記録項目ではないので編集はしない） */
const SNAPSHOTS_FIELD: RecordField = { key: SNAPSHOTS_KEY, label: "記録時の画面", kind: "images" }

// アイコンの色を文字色に合わせる
const editIcon = editIconRaw.replace(/fill="white"/g, 'fill="currentColor"')

type Props = {
    choice: RecordChoice
    payload: RationalePayload
    /** 見出しの下に出す補足 */
    subtitle?: ReactNode
    /** 属性の設計根拠のとき、項目の後ろに「プロパティ」として出す（Figma 風の値の表示） */
    property?: ReactNode
    editing: boolean
    /** 修正に入る。渡さなければ（読み取り専用）鉛筆ボタンを出さない */
    onStartEdit?: () => void
    onCancel: () => void
    onSave: (payload: RationalePayload) => Promise<void>
    /** 保存済みのものだけ消せる */
    onDelete?: () => void
    /** 編集中に項目の上へ出す追加の入力（属性のプロパティ選択など） */
    extraEditor?: ReactNode
    /** false なら保存できない（プロパティ未選択など） */
    canSave?: boolean
}

/**
 * 設計根拠 1 件。修正に入るのは鉛筆ボタンを押したときだけ。
 * 読むときの文字はクリックしても修正に入らず、選択してコピーできる
 */
export function RationaleItem(props: Props) {
    const { choice, payload, subtitle, property, editing, onStartEdit, onDelete } = props
    const onlyLists = choice.spec.fields.every((f) => f.kind === "list")
    const title = titleOf(payload, choice.label)
    const customTitle = title !== choice.label
    const typeHint = `${choice.decision.name}\nレビュー者の疑問: ${choice.decision.reviewQuestions}`

    // 画像（記録項目の画像・記録時の画面）が 1 枚でもあるか
    const snapshotCount = asImages(payload[SNAPSHOTS_KEY]).length
    const hasAnyImage =
        snapshotCount > 0 || choice.spec.fields.some((f) => isImageField(f) && imageCountOf(f, payload[f.key]) > 0)

    // メジャー: レビュー者がこの設計根拠にホバーしている間、キャンバスに出す
    const measurementContext = useMeasurementContext()
    const show = measurementContext?.show
    const hoverOwner = `hover-${useId()}`
    const measurements = measurementsOf(payload)
    const [hovered, setHovered] = useState(false)
    const showMeasurements = hovered && !editing && measurements.length > 0
    // payload は読み直すたびに別のオブジェクトになるので、中身が変わったときだけ出し直す
    const measurementsKey = JSON.stringify(measurements)

    useEffect(() => {
        if (!show) return
        show(hoverOwner, showMeasurements ? measurementsOf({ measurements: JSON.parse(measurementsKey) }) : null)
        return () => show(hoverOwner, null)
    }, [show, hoverOwner, showMeasurements, measurementsKey])

    return (
        <article
            className={`${styles.item} ${editing ? styles.itemEditing : ""} ${showMeasurements ? measurementStyles.itemActive : ""}`}
            data-determine-type={choice.code}
            data-measurement-count={measurements.length || undefined}
            onMouseEnter={() => setHovered(true)}
            onMouseLeave={() => setHovered(false)}
        >
            {/* 判断型の名前（タイトルを自分で付けたとき・編集中は、タイトルの上に小さく出す） */}
            {(customTitle || editing) && (
                <p className={styles.itemType} title={typeHint}>
                    {choice.label}
                </p>
            )}
            <header className={styles.itemHeader}>
                {!editing && (
                    <span className={styles.itemTitle} title={typeHint} data-title>
                        {title}
                    </span>
                )}
                {!editing && onStartEdit && (
                    <button
                        type="button"
                        className={styles.iconButton}
                        onClick={onStartEdit}
                        aria-label="設計根拠を修正する"
                        title="設計根拠を修正する"
                        dangerouslySetInnerHTML={{ __html: editIcon }}
                    />
                )}
                {!editing && onDelete && (
                    <button type="button" className={styles.iconButton} onClick={onDelete} aria-label="削除" title="削除">
                        ✕
                    </button>
                )}
            </header>
            {subtitle && <p className={styles.itemSubtitle}>{subtitle}</p>}
            {/* メジャーがあることを知らせる（ホバーでキャンバスに出る） */}
            {!editing && measurements.length > 0 && measurementContext && (
                <p className={measurementStyles.badge} title="この設計根拠にマウスを重ねると、キャンバスにメジャーが表示されます">
                    📏 メジャー {measurements.length}（ホバーで表示）
                </p>
            )}

            {editing ? (
                <ItemEditor {...props} />
            ) : (
                <div className={onlyLists ? styles.twoColumns : undefined}>
                    {choice.spec.fields
                        // 画像が 1 枚でもあれば、空の画像の欄（「（画像なし）」）は見出しごと出さない
                        .filter((f) => !(hasAnyImage && isImageField(f) && imageCountOf(f, payload[f.key]) === 0))
                        .map((f) => (
                            <div key={f.key} className={styles.field}>
                                <p className={styles.fieldLabel}>{f.label}</p>
                                <FieldView field={f} value={payload[f.key]} />
                            </div>
                        ))}
                    {snapshotCount > 0 && (
                        <div className={styles.field}>
                            <p className={styles.fieldLabel}>記録時の画面</p>
                            <FieldView field={SNAPSHOTS_FIELD} value={payload[SNAPSHOTS_KEY]} />
                        </div>
                    )}
                </div>
            )}
            {!editing && property && (
                <div className={styles.field}>
                    <p className={styles.fieldLabel}>プロパティ</p>
                    {property}
                </div>
            )}
        </article>
    )
}

/** 編集中の入力欄。開いたときの値を下書きとして持ち、保存で確定する */
function ItemEditor({ choice, payload, onSave, onCancel, extraEditor, canSave = true }: Props) {
    const [draft, setDraft] = useState<RationalePayload>(payload)
    const [saving, setSaving] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const spec = choice.spec
    const onlyLists = spec.fields.every((f) => f.kind === "list")
    // 開いたときに入力を始める項目（メインのコメント。なければ先頭の項目）
    const mainKey = mainTextField(spec)?.key ?? spec.fields[0]?.key

    // 編集中のメジャーは、ホバーしていなくてもキャンバスに出し続ける（置いた位置を見ながら直せる）
    const show = useMeasurementContext()?.show
    const editOwner = `edit-${useId()}`
    const draftMeasurements = measurementsOf(draft)
    const draftKey = JSON.stringify(draftMeasurements)
    useEffect(() => {
        if (!show) return
        show(editOwner, measurementsOf({ measurements: JSON.parse(draftKey) }))
        return () => show(editOwner, null)
    }, [show, editOwner, draftKey])

    async function save() {
        if (saving) return
        const cleaned = normalizePayload(spec, draft)
        if (!hasContent(spec, cleaned)) {
            setError("どれか 1 つは入力してください")
            return
        }
        setSaving(true)
        setError(null)
        try {
            await onSave(cleaned)
        } catch (err) {
            setError((err as Error).message)
            setSaving(false)
        }
    }

    /** 編集中に画像を貼り付けたら（Ctrl+V）、画像の欄に足す。文字の貼り付けはそのまま */
    async function handlePaste(e: ClipboardEvent) {
        const files = pastedImageFiles(e)
        if (!files) return
        const field = spec.fields.find((f) => f.kind === "images") ?? spec.fields.find((f) => f.kind === "image")
        if (!field) return
        try {
            const added = await filesToImages(files)
            setDraft((d) =>
                field.kind === "images" ? { ...d, [field.key]: [...asImages(d[field.key]), ...added] } : { ...d, [field.key]: added[0] ?? null },
            )
            setError(null)
        } catch (err) {
            setError((err as Error).message)
        }
    }

    function handleKeyDown(e: KeyboardEvent) {
        if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
            e.preventDefault()
            void save()
        } else if (e.key === "Escape") {
            e.preventDefault()
            onCancel()
        }
    }

    return (
        <div onKeyDown={handleKeyDown} onPaste={(e) => void handlePaste(e)} data-rationale-editor>
            {/* タイトル（空なら判断型の名前を使う） */}
            <input
                className={styles.titleInput}
                value={typeof draft[TITLE_KEY] === "string" ? draft[TITLE_KEY] : ""}
                onChange={(e) => setDraft((d) => ({ ...d, [TITLE_KEY]: e.target.value }))}
                placeholder={choice.label}
                aria-label="タイトル"
            />
            {extraEditor}
            <div className={onlyLists ? styles.twoColumns : undefined}>
                {spec.fields.map((f) => (
                    <div key={f.key} className={styles.field}>
                        <p className={styles.fieldLabel}>{f.label}</p>
                        <FieldEditor
                            field={f}
                            value={draft[f.key]}
                            onChange={(value) => setDraft((d) => ({ ...d, [f.key]: value }))}
                            autoFocus={f.key === mainKey && !extraEditor}
                        />
                    </div>
                ))}
            </div>
            <MeasurementEditor
                value={draftMeasurements}
                onChange={(next) => setDraft((d) => withMeasurements(d, next))}
            />
            {error && <p className={styles.errorText}>{error}</p>}
            <div className={styles.actions}>
                <span className={styles.actionsHint}>Ctrl+Enter で保存 / Esc で取り消し</span>
                <button type="button" className={styles.smallButton} onClick={onCancel} disabled={saving}>
                    キャンセル
                </button>
                <button type="button" className={styles.primaryButton} onClick={() => void save()} disabled={saving || !canSave}>
                    {saving ? "保存中…" : "保存"}
                </button>
            </div>
        </div>
    )
}
