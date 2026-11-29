import { useEffect, useState } from "react"

import * as styles from "./ImageGallery.css"
import { ZoomCanvas } from "./ZoomCanvas"

type Size = { width: number; height: number }

/** 大きさが分かるまでの仮の大きさ */
const PENDING_SIZE: Size = { width: 400, height: 300 }

/** 画像の元の大きさ（読み込んで測る）。測れるまでは null */
function useImageSize(src: string | null): Size | null {
    const [measured, setMeasured] = useState<{ src: string; size: Size } | null>(null)
    useEffect(() => {
        if (!src) return
        let alive = true
        const img = new Image()
        img.onload = () => {
            if (alive && img.naturalWidth > 0 && img.naturalHeight > 0) {
                setMeasured({ src, size: { width: img.naturalWidth, height: img.naturalHeight } })
            }
        }
        img.src = src
        return () => {
            alive = false
        }
    }, [src])
    return measured && measured.src === src ? measured.size : null
}

type Props = {
    /** 画像（data URL など） */
    images: readonly { dataUrl: string }[]
    /** 見出し（「画像」「記録時の画面」など）。拡大表示のタイトルと操作ログに使う */
    label: string
    /** 小さなキャンバスの高さ（px） */
    canvasHeight?: number
    /** サムネイルの列を出すか（狭い場所では出さない） */
    thumbnails?: boolean
}

/**
 * 設計根拠の画像。1 つの小さなキャンバスで、移動・拡大縮小しながら見る。
 * 複数枚あるときは ‹ › とサムネイルで切り替える（拡大表示の中でも ‹ › と ← → で切り替えられる）。
 */
export function ImageGallery({ images, label, canvasHeight = 200, thumbnails = true }: Props) {
    const [index, setIndex] = useState(0)
    const count = images.length
    const current = count > 0 ? Math.min(index, count - 1) : 0
    const image = images[current] ?? null
    const size = useImageSize(image?.dataUrl ?? null)
    if (!image) return null

    const prev = () => setIndex((i) => (Math.min(i, count - 1) - 1 + count) % count)
    const next = () => setIndex((i) => (Math.min(i, count - 1) + 1) % count)
    const title = count > 1 ? `${label}（${current + 1} / ${count}）` : label

    const pager =
        count > 1 ? (
            <div className={styles.pager}>
                <button type="button" className={styles.pagerButton} onClick={prev} aria-label="前の画像">‹</button>
                <span className={styles.pagerCount} aria-live="polite">{current + 1} / {count}</span>
                <button type="button" className={styles.pagerButton} onClick={next} aria-label="次の画像">›</button>
            </div>
        ) : null

    const footer =
        count > 1 ? (
            <div className={styles.footer}>
                {pager}
                {thumbnails && (
                    <div className={styles.thumbs} role="tablist" aria-label={`${label}の一覧`}>
                        {images.map((img, i) => (
                            <button
                                key={i}
                                type="button"
                                role="tab"
                                aria-selected={i === current}
                                className={`${styles.thumb} ${i === current ? styles.thumbActive : ""}`}
                                onClick={() => setIndex(i)}
                                aria-label={`${label} ${i + 1}`}
                            >
                                <img src={img.dataUrl} alt="" className={styles.thumbImage} />
                            </button>
                        ))}
                    </div>
                )}
            </div>
        ) : null

    const { width, height } = size ?? PENDING_SIZE
    return (
        <ZoomCanvas
            src={size ? image.dataUrl : null}
            width={width}
            height={height}
            label={title}
            canvasHeight={canvasHeight}
            footer={footer}
            modalFooter={pager}
            onPrev={count > 1 ? prev : undefined}
            onNext={count > 1 ? next : undefined}
            expandLogId={`image-expand:${label}`}
        />
    )
}
