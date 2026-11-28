import { useEffect, useMemo, useRef } from "react"

import type { LogTarget, OperationEventType, RawSample } from "@/domain/experiment"
import { EXPERIMENT_REGION } from "@/domain/experiment"

/** sessionStorage に書き出す間隔（リロードしてもログを失わないように） */
const PERSIST_INTERVAL_MS = 1000
const TEXT_LIMIT = 40

type DiscreteType = Exclude<OperationEventType, "scroll" | "pan" | "zoom">

export type OperationLogger = {
    /** キャンバスのパン（wheel・ドラッグ）1 回分 */
    recordPan: (offset: { x: number; y: number }) => void
    /** キャンバスのズーム 1 回分 */
    recordZoom: (factor: number) => void
    /** 単発のイベント（選択・ドロワー開閉・設計根拠の表示切り替えなど） */
    recordEvent: (
        type: DiscreteType,
        opts?: { region?: string | null; target?: LogTarget | null; detail?: Record<string, unknown> | null },
    ) => void
    /** ここまでのサンプルを取り出し、バッファを空にする（以降は次の質問のサンプルになる） */
    drain: () => RawSample[]
    /** バッファを空にする */
    clear: () => void
}

function safeStorage(): Storage | null {
    try {
        return window.sessionStorage
    } catch {
        return null
    }
}

export function loadSamples(storageKey: string): RawSample[] {
    try {
        const raw = safeStorage()?.getItem(storageKey)
        const parsed: unknown = raw ? JSON.parse(raw) : []
        return Array.isArray(parsed) ? (parsed as RawSample[]) : []
    } catch {
        return []
    }
}

function saveSamples(storageKey: string, samples: RawSample[]) {
    try {
        safeStorage()?.setItem(storageKey, JSON.stringify(samples))
    } catch (err) {
        // 容量超過など。ログ自体はメモリに残っているので計測は続ける
        console.warn("[useOperationLogger] sessionStorage への保存に失敗:", err)
    }
}

export function removeSamples(storageKey: string) {
    try {
        safeStorage()?.removeItem(storageKey)
    } catch {
        // 無視
    }
}

/** 要素が属する領域（一番近い祖先の data-log-region）。なければ null */
function regionOf(el: Element | null): string | null {
    return el?.closest("[data-log-region]")?.getAttribute("data-log-region") ?? null
}

function truncate(s: string | null | undefined): string | undefined {
    const t = s?.replace(/\s+/g, " ").trim()
    if (!t) return undefined
    return t.length > TEXT_LIMIT ? `${t.slice(0, TEXT_LIMIT)}…` : t
}

/** クリックした要素の情報。意味のある単位（ボタン・リンク・data-log-id）まで遡ってテキストを取る */
function describeTarget(el: Element): LogTarget {
    const meaningful =
        el.closest("[data-log-id], button, a, [role='button'], [role='tab'], input, select, textarea, label") ?? el
    const logged = el.closest("[data-log-id]")
    // SVG 内のレイヤー（Figma のレイヤー名が id に入っている）
    const svgLayer = el instanceof SVGElement ? el.closest("[id]") : null
    const target: LogTarget = {
        tag: el.tagName.toLowerCase(),
        logId: logged?.getAttribute("data-log-id") ?? undefined,
        text: truncate(meaningful.textContent),
        ariaLabel: meaningful.getAttribute("aria-label") ?? undefined,
        elementId: svgLayer?.id || el.id || undefined,
    }
    // undefined のキーは保存しない
    return Object.fromEntries(Object.entries(target).filter(([, v]) => v !== undefined)) as LogTarget
}

/**
 * 被験者の操作を記録する。active の間だけ document にリスナーを付ける。
 *
 * - scroll: capture フェーズで、どの要素のスクロールも拾う。位置の差分を移動量にする。
 * - click: capture フェーズで、クリックした要素を記録する。
 * - 実験用ドロワー（data-log-region="experiment"）の中の操作は記録しない。
 * - パン・ズーム・選択などは、呼び出し側が recordXxx で記録する。
 */
export function useOperationLogger(active: boolean, storageKey: string | null): OperationLogger {
    const samplesRef = useRef<RawSample[]>([])
    const activeRef = useRef(active)
    const dirtyRef = useRef(false)
    // 要素ごとの直前のスクロール位置
    const positionsRef = useRef(new WeakMap<Element | Document, { left: number; top: number }>())

    useEffect(() => {
        activeRef.current = active
    }, [active])

    // 保存先が変わったら（リロード後の再開を含む）、保存済みのサンプルを読み込む
    useEffect(() => {
        samplesRef.current = storageKey ? loadSamples(storageKey) : []
        dirtyRef.current = false
    }, [storageKey])

    // ---- DOM リスナー ----
    useEffect(() => {
        if (!active) return

        const positions = positionsRef.current
        // いま見えている領域の位置を控えておく（計測開始前にスクロールしていた分を数えないように）
        document.querySelectorAll("[data-log-region]").forEach((el) => {
            positions.set(el, { left: el.scrollLeft, top: el.scrollTop })
        })

        const push = (s: RawSample) => {
            samplesRef.current.push(s)
            dirtyRef.current = true
        }

        const onScroll = (e: Event) => {
            const target = e.target
            const el =
                target instanceof Element ? target : target instanceof Document ? target.scrollingElement : null
            if (!el) return
            const region = target instanceof Document ? "document" : regionOf(el)
            if (region === EXPERIMENT_REGION) return
            const key: Element | Document = target instanceof Document ? target : el
            // 初めて見る要素は、マウントされたばかり（位置 0）とみなす
            const prev = positions.get(key) ?? { left: 0, top: 0 }
            const left = el.scrollLeft
            const top = el.scrollTop
            positions.set(key, { left, top })
            push({
                kind: "scroll",
                t: Date.now(),
                region,
                dx: left - prev.left,
                dy: top - prev.top,
                scrollLeft: left,
                scrollTop: top,
            })
        }

        const onClick = (e: MouseEvent) => {
            const el = e.target instanceof Element ? e.target : null
            if (!el) return
            const region = regionOf(el)
            if (region === EXPERIMENT_REGION) return
            push({
                kind: "discrete",
                t: Date.now(),
                type: "click",
                region,
                target: describeTarget(el),
                detail: { x: Math.round(e.clientX), y: Math.round(e.clientY), button: e.button },
            })
        }

        document.addEventListener("scroll", onScroll, { capture: true, passive: true })
        document.addEventListener("click", onClick, { capture: true })
        return () => {
            document.removeEventListener("scroll", onScroll, { capture: true })
            document.removeEventListener("click", onClick, { capture: true })
        }
    }, [active])

    // ---- sessionStorage への書き出し ----
    useEffect(() => {
        if (!active || !storageKey) return
        const flush = () => {
            if (!dirtyRef.current) return
            dirtyRef.current = false
            saveSamples(storageKey, samplesRef.current)
        }
        const timer = window.setInterval(flush, PERSIST_INTERVAL_MS)
        window.addEventListener("pagehide", flush)
        return () => {
            window.clearInterval(timer)
            window.removeEventListener("pagehide", flush)
            flush()
        }
    }, [active, storageKey])

    return useMemo<OperationLogger>(() => {
        const push = (s: RawSample) => {
            if (!activeRef.current) return
            samplesRef.current.push(s)
            dirtyRef.current = true
        }
        return {
            recordPan: (offset) =>
                push({ kind: "pan", t: Date.now(), region: "canvas", dx: offset.x, dy: offset.y }),
            recordZoom: (factor) =>
                push({ kind: "zoom", t: Date.now(), region: "canvas", dx: 0, dy: 0, factor }),
            recordEvent: (type, opts = {}) =>
                push({
                    kind: "discrete",
                    t: Date.now(),
                    type,
                    region: opts.region ?? null,
                    target: opts.target ?? null,
                    detail: opts.detail ?? null,
                }),
            drain: () => {
                const taken = samplesRef.current
                samplesRef.current = []
                dirtyRef.current = true
                return taken
            },
            clear: () => {
                samplesRef.current = []
                dirtyRef.current = true
            },
        }
    }, [])
}
