import { useEffect, useRef, useState } from "react"
import type { ChangeEvent, DragEvent, KeyboardEvent, ReactNode } from "react"

import type { RationaleFieldValue, RationaleImage, RecordField } from "@/domain/designDecision"
import { ImageGallery } from "@/presentation/components/ZoomCanvas"
import { asImages, filesToImages, imageFilesFrom } from "@/presentation/utils/imageFiles"

import * as styles from "./RationaleEditor.css"

const asText = (v: RationaleFieldValue | undefined) => (typeof v === "string" ? v : "")
const asList = (v: RationaleFieldValue | undefined): string[] =>
    Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []
const asImage = (v: RationaleFieldValue | undefined): RationaleImage | null =>
    v && typeof v === "object" && !Array.isArray(v) && v.dataUrl ? v : null

/** 読むときの表示。文字は選択してコピーできる（編集には鉛筆アイコンから入る） */
export function FieldView({ field, value }: { field: RecordField; value: RationaleFieldValue | undefined }) {
    if (field.kind === "text") return <TextView text={asText(value)} />
    if (field.kind === "list") {
        const items = asList(value)
        const mark = field.key === "notTodo" ? "✕" : "✓"
        return (
            <ul className={styles.bulletList}>
                {items.length === 0 && <li className={styles.fieldEmpty}>（なし）</li>}
                {items.map((item, i) => (
                    <li key={i} className={styles.bullet}>
                        <span aria-hidden>{mark}</span>
                        {item}
                    </li>
                ))}
            </ul>
        )
    }
    // 画像は小さなキャンバスで見る（移動・拡大縮小、⤢ で拡大表示。複数枚は ‹ › で切り替え）
    const images = field.kind === "images" ? asImages(value) : [asImage(value)].filter((x): x is RationaleImage => x !== null)
    if (images.length === 0) {
        return (
            <p className={`${styles.fieldText} ${styles.fieldEmpty}`}>
                （画像なし）
            </p>
        )
    }
    return <ImageGallery images={images} label={field.label} />
}

/** 長い文章は 3 行で畳み、「続きを読む」で開く。3 行に収まらないかは実際の表示で測る */
function TextView({ text }: { text: string }) {
    const [open, setOpen] = useState(false)
    const [overflowing, setOverflowing] = useState(false)
    const ref = useRef<HTMLParagraphElement>(null)

    useEffect(() => {
        const el = ref.current
        if (!el || open) return
        const observer = new ResizeObserver(() => setOverflowing(el.scrollHeight > el.clientHeight + 1))
        observer.observe(el)
        return () => observer.disconnect()
    }, [open, text])

    return (
        <>
            <p
                ref={ref}
                className={`${styles.fieldText} ${text ? "" : styles.fieldEmpty} ${open ? "" : styles.clamped}`}
            >
                {text || "（未記入）"}
            </p>
            {(overflowing || open) && (
                <button type="button" className={styles.readMore} onClick={() => setOpen((o) => !o)}>
                    {open ? "閉じる" : "続きを読む"}
                </button>
            )}
        </>
    )
}

type EditorProps = {
    field: RecordField
    value: RationaleFieldValue | undefined
    onChange: (value: RationaleFieldValue) => void
    autoFocus?: boolean
}

/** 編集するときの入力欄 */
export function FieldEditor({ field, value, onChange, autoFocus }: EditorProps) {
    if (field.kind === "text") {
        return (
            <textarea
                className={styles.textarea}
                value={asText(value)}
                onChange={(e) => onChange(e.target.value)}
                autoFocus={autoFocus}
                placeholder={`${field.label}を入力`}
            />
        )
    }
    if (field.kind === "list") return <ListEditor items={asList(value)} onChange={onChange} autoFocus={autoFocus} label={field.label} />
    if (field.kind === "images") return <ImagesEditor images={asImages(value)} onChange={onChange} label={field.label} />
    return <ImageEditor image={asImage(value)} onChange={onChange} label={field.label} />
}

/** TODO リスト（やること・やらないこと）。Enter で次の行を足す */
function ListEditor({ items, onChange, autoFocus, label }: { items: string[]; onChange: (v: string[]) => void; autoFocus?: boolean; label: string }) {
    const rows = items.length === 0 ? [""] : items
    const refs = useRef<(HTMLInputElement | null)[]>([])

    function setRow(i: number, text: string) {
        onChange(rows.map((r, j) => (j === i ? text : r)))
    }
    function addRow(after: number) {
        onChange([...rows.slice(0, after + 1), "", ...rows.slice(after + 1)])
        // 足した行にフォーカスを移す（描画後）
        requestAnimationFrame(() => refs.current[after + 1]?.focus())
    }
    function removeRow(i: number) {
        onChange(rows.filter((_, j) => j !== i))
    }
    function handleKeyDown(e: KeyboardEvent<HTMLInputElement>, i: number) {
        if (e.key === "Enter" && !e.nativeEvent.isComposing && !(e.ctrlKey || e.metaKey)) {
            e.preventDefault()
            addRow(i)
        }
    }

    return (
        <div>
            {rows.map((row, i) => (
                <div key={i} className={styles.listRow}>
                    <input
                        ref={(el) => {
                            refs.current[i] = el
                        }}
                        className={styles.input}
                        value={row}
                        onChange={(e) => setRow(i, e.target.value)}
                        onKeyDown={(e) => handleKeyDown(e, i)}
                        autoFocus={autoFocus && i === 0}
                        placeholder={label}
                    />
                    <button type="button" className={styles.iconButton} onClick={() => removeRow(i)} aria-label="この行を消す">
                        ×
                    </button>
                </div>
            ))}
            <button type="button" className={styles.smallButton} onClick={() => addRow(rows.length - 1)}>
                + 行を追加
            </button>
        </div>
    )
}

/**
 * 画像を付ける枠。ドロップ・ファイル選択を受け付ける。
 * 貼り付け（Ctrl+V）は、編集中の設計根拠の枠全体（RationaleItem・目的の編集）で受けて足す（pastedImageFiles）。
 */
function ImageDropZone({
    onFiles, multiple, loading, children,
}: { onFiles: (files: File[]) => void; multiple: boolean; loading: boolean; children?: ReactNode }) {
    const inputRef = useRef<HTMLInputElement>(null)
    const [over, setOver] = useState(false)

    function handleDrop(e: DragEvent) {
        e.preventDefault()
        setOver(false)
        const files = imageFilesFrom(e.dataTransfer)
        if (files.length > 0) onFiles(multiple ? files : files.slice(0, 1))
    }

    return (
        <div
            className={`${styles.imageDrop} ${over ? styles.imageDropActive : ""}`}
            onDragOver={(e) => {
                e.preventDefault()
                setOver(true)
            }}
            onDragLeave={() => setOver(false)}
            onDrop={handleDrop}
            data-image-drop
        >
            {children}
            <span className={styles.imageDropHint}>
                画像を貼り付け（Ctrl+V）・ドロップ、または{" "}
                <button type="button" className={styles.smallButton} onClick={() => inputRef.current?.click()} disabled={loading}>
                    {loading ? "読み込み中…" : "ファイルを選ぶ"}
                </button>
            </span>
            <input
                ref={inputRef}
                type="file"
                accept="image/*"
                multiple={multiple}
                style={{ display: "none" }}
                onChange={(e: ChangeEvent<HTMLInputElement>) => {
                    const files = Array.from(e.target.files ?? [])
                    e.target.value = ""
                    if (files.length > 0) onFiles(files)
                }}
            />
        </div>
    )
}

/** 画像を縮小して足す処理（読み込み中・エラーの表示つき） */
function useAddImages(onAdded: (images: RationaleImage[]) => void) {
    const [error, setError] = useState<string | null>(null)
    const [loading, setLoading] = useState(false)
    async function add(files: File[]) {
        setError(null)
        setLoading(true)
        try {
            onAdded(await filesToImages(files))
        } catch (err) {
            setError((err as Error).message)
        } finally {
            setLoading(false)
        }
    }
    return { add, error, loading }
}

/** 画像 1 枚 */
function ImageEditor({ image, onChange, label }: { image: RationaleImage | null; onChange: (v: RationaleImage | null) => void; label: string }) {
    const { add, error, loading } = useAddImages((added) => onChange(added[0] ?? image))
    return (
        <div className={styles.imageEditor}>
            <ImageDropZone onFiles={(files) => void add(files.slice(0, 1))} multiple={false} loading={loading}>
                {image && (
                    <div className={styles.thumbItem}>
                        <img className={styles.thumb} src={image.dataUrl} alt={label} />
                        <button type="button" className={styles.thumbRemove} onClick={() => onChange(null)} aria-label={`${label}を外す`} title="この画像を外す">
                            ×
                        </button>
                    </div>
                )}
            </ImageDropZone>
            {error && <p className={styles.errorText}>{error}</p>}
        </div>
    )
}

/** 画像（複数枚）。まとめて足せる。1 枚ずつ外せる */
function ImagesEditor({ images, onChange, label }: { images: RationaleImage[]; onChange: (v: RationaleImage[]) => void; label: string }) {
    // 読み込みの間に別の画像が足されても消えないよう、最新の一覧に足す
    const latest = useRef(images)
    useEffect(() => {
        latest.current = images
    })
    const { add, error, loading } = useAddImages((added) => onChange([...latest.current, ...added]))
    return (
        <div className={styles.imageEditor}>
            <ImageDropZone onFiles={(files) => void add(files)} multiple loading={loading}>
                {images.length > 0 && (
                    <div className={styles.thumbGrid}>
                        {images.map((image, i) => (
                            <div key={i} className={styles.thumbItem}>
                                <img className={styles.thumbSmall} src={image.dataUrl} alt={`${label} ${i + 1}`} />
                                <button
                                    type="button"
                                    className={styles.thumbRemove}
                                    onClick={() => onChange(images.filter((_, j) => j !== i))}
                                    aria-label={`${label} ${i + 1} を外す`}
                                    title="この画像を外す"
                                >
                                    ×
                                </button>
                            </div>
                        ))}
                    </div>
                )}
            </ImageDropZone>
            {error && <p className={styles.errorText}>{error}</p>}
        </div>
    )
}
