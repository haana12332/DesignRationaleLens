import { useEffect, useRef, useState } from "react"
import type { ChangeEvent, KeyboardEvent } from "react"

import type { RationaleFieldValue, RationaleImage, RecordField } from "@/domain/designDecision"
import { imageToDataUrl } from "@/presentation/utils/imageToDataUrl"

import * as styles from "./RationaleEditor.css"

const asText = (v: RationaleFieldValue | undefined) => (typeof v === "string" ? v : "")
const asList = (v: RationaleFieldValue | undefined): string[] =>
    Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []
const asImage = (v: RationaleFieldValue | undefined): RationaleImage | null =>
    v && typeof v === "object" && !Array.isArray(v) && v.dataUrl ? v : null
const asImages = (v: RationaleFieldValue | undefined): RationaleImage[] =>
    Array.isArray(v) ? v.filter((x): x is RationaleImage => typeof x === "object" && x !== null && !!x.dataUrl) : []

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
    if (field.kind === "images") {
        const images = asImages(value)
        if (images.length === 0) {
            return (
                <p className={`${styles.fieldText} ${styles.fieldEmpty}`}>
                    （画像なし）
                </p>
            )
        }
        return (
            <div className={styles.thumbGrid}>
                {images.map((image, i) => (
                    <a key={i} href={image.dataUrl} target="_blank" rel="noreferrer" title="クリックで原寸表示">
                        <img className={styles.thumbSmall} src={image.dataUrl} alt={`${field.label} ${i + 1}`} />
                    </a>
                ))}
            </div>
        )
    }
    const image = asImage(value)
    if (!image) {
        return (
            <p className={`${styles.fieldText} ${styles.fieldEmpty}`}>
                （画像なし）
            </p>
        )
    }
    return (
        <a href={image.dataUrl} target="_blank" rel="noreferrer" title="クリックで原寸表示">
            <img className={styles.thumb} src={image.dataUrl} alt={field.label} />
        </a>
    )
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

/** 画像 1 枚。選ぶとブラウザで縮小して data URL にする */
function ImageEditor({ image, onChange, label }: { image: RationaleImage | null; onChange: (v: RationaleImage | null) => void; label: string }) {
    const inputRef = useRef<HTMLInputElement>(null)
    const [error, setError] = useState<string | null>(null)
    const [loading, setLoading] = useState(false)

    async function handleFile(e: ChangeEvent<HTMLInputElement>) {
        const file = e.target.files?.[0]
        e.target.value = ""
        if (!file) return
        setError(null)
        setLoading(true)
        try {
            onChange({ dataUrl: await imageToDataUrl(file) })
        } catch (err) {
            setError((err as Error).message)
        } finally {
            setLoading(false)
        }
    }

    return (
        <div className={styles.imageEditor}>
            {image && <img className={styles.thumb} src={image.dataUrl} alt={label} />}
            <div style={{ display: "flex", gap: 6 }}>
                <button type="button" className={styles.smallButton} onClick={() => inputRef.current?.click()} disabled={loading}>
                    {loading ? "読み込み中…" : image ? "画像を変える" : "画像を選ぶ"}
                </button>
                {image && (
                    <button type="button" className={styles.smallButton} onClick={() => onChange(null)}>
                        画像を外す
                    </button>
                )}
            </div>
            <input ref={inputRef} type="file" accept="image/*" style={{ display: "none" }} onChange={handleFile} />
            {error && <p className={styles.errorText}>{error}</p>}
        </div>
    )
}

/** 画像（複数枚）。まとめて選べる。1 枚ずつ外せる */
function ImagesEditor({ images, onChange, label }: { images: RationaleImage[]; onChange: (v: RationaleImage[]) => void; label: string }) {
    const inputRef = useRef<HTMLInputElement>(null)
    const [error, setError] = useState<string | null>(null)
    const [loading, setLoading] = useState(false)

    async function handleFiles(e: ChangeEvent<HTMLInputElement>) {
        const files = Array.from(e.target.files ?? [])
        e.target.value = ""
        if (files.length === 0) return
        setError(null)
        setLoading(true)
        try {
            const added = await Promise.all(files.map(async (file) => ({ dataUrl: await imageToDataUrl(file) })))
            onChange([...images, ...added])
        } catch (err) {
            setError((err as Error).message)
        } finally {
            setLoading(false)
        }
    }

    return (
        <div className={styles.imageEditor}>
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
            <button type="button" className={styles.smallButton} onClick={() => inputRef.current?.click()} disabled={loading}>
                {loading ? "読み込み中…" : "+ 画像を追加"}
            </button>
            <input ref={inputRef} type="file" accept="image/*" multiple style={{ display: "none" }} onChange={handleFiles} />
            {error && <p className={styles.errorText}>{error}</p>}
        </div>
    )
}
