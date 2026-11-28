import { useEffect, useRef, useState } from "react"

import type { PrototypeUseCases } from "@/application/prototype"
import type { Overlay } from "@/domain/overlay"
import type { LayerPinMode, PageSettings, PrototypeState, ScreenTransition, ScrollDirection } from "@/domain/prototype"
import { EMPTY_PROTOTYPE } from "@/domain/prototype"
import {
    deleteOverlay,
    deleteScreenTransition,
    fetchPrototype,
    saveOverlay,
    savePageSettings,
    saveScreenTransition,
    writePrototypeCache,
} from "@/infra/prototypeApi"

const SAVE_ERROR_MESSAGE =
    "プロトタイプ設定を DB に保存できませんでした（migrations/011_overlay_design.sql が未実行かもしれません）。このブラウザには一時保存されています。"

/**
 * プロトタイプ設定（画面遷移・オーバレイ・スクロール）の状態と操作をまとめたフック。
 * 画面には即座に反映し、DB への保存は裏で行う。
 */
export function usePrototype(projectId: string | undefined, useCases: PrototypeUseCases) {
    const [state, setState] = useState<PrototypeState>(EMPTY_PROTOTYPE)
    const [saveError, setSaveError] = useState<string | null>(null)
    // 連続で操作されても最新の状態から次の状態を作れるようにする
    const stateRef = useRef(state)

    useEffect(() => {
        if (!projectId) return
        let cancelled = false
        fetchPrototype(projectId).then(({ state: loaded, source }) => {
            if (cancelled) return
            stateRef.current = loaded
            setState(loaded)
            if (source === "cache") setSaveError(SAVE_ERROR_MESSAGE)
        })
        return () => { cancelled = true }
    }, [projectId])

    function commit(next: PrototypeState) {
        stateRef.current = next
        setState(next)
        if (projectId) writePrototypeCache(projectId, next)
    }

    function persist<T>(request: Promise<T>, onSaved?: (saved: T) => void) {
        request
            .then((saved) => {
                setSaveError(null)
                onSaved?.(saved)
            })
            .catch((err) => {
                console.error("[usePrototype] DB 保存に失敗:", err)
                setSaveError(SAVE_ERROR_MESSAGE)
            })
    }

    function persistPageSettings(settings: PageSettings) {
        if (projectId) persist(savePageSettings(projectId, settings))
    }

    function updatePageSettings(artifactId: string, patch: Partial<Omit<PageSettings, "artifactId">>) {
        const result = useCases.updatePageSettings(stateRef.current, artifactId, patch)
        commit(result.state)
        persistPageSettings(result.settings)
    }

    function setLayerFixed(artifactId: string, layerNodeId: string, fixed: boolean) {
        const result = useCases.setLayerFixed(stateRef.current, artifactId, layerNodeId, fixed)
        commit(result.state)
        persistPageSettings(result.settings)
    }

    function setLayerPinMode(artifactId: string, layerNodeId: string, mode: LayerPinMode, keepAfterStuck?: boolean) {
        const result = useCases.setLayerPinMode(stateRef.current, artifactId, layerNodeId, mode, keepAfterStuck)
        commit(result.state)
        persistPageSettings(result.settings)
    }

    function setLayerScroll(artifactId: string, layerNodeId: string, direction: ScrollDirection) {
        const result = useCases.setLayerScroll(stateRef.current, artifactId, layerNodeId, direction)
        commit(result.state)
        persistPageSettings(result.settings)
    }

    function setScreenTransition(transition: ScreenTransition) {
        const result = useCases.setScreenTransition(stateRef.current, transition)
        commit(result.state)
        if (projectId) persist(saveScreenTransition(projectId, result.transition))
    }

    function clearScreenTransition(layerNodeId: string) {
        commit(useCases.clearScreenTransition(stateRef.current, layerNodeId))
        persist(deleteScreenTransition(layerNodeId))
    }

    function setOverlay(overlay: Overlay) {
        commit(useCases.setOverlay(stateRef.current, overlay))
        if (!projectId) return
        // 既に DB にあった（別の id の）オーバレイを更新したときは、DB の id に合わせる
        persist(saveOverlay(projectId, overlay), (saved) => {
            if (saved?.id && saved.id !== overlay.id) {
                const current = stateRef.current.overlays.find((o) => o.id === overlay.id)
                if (current) commit(useCases.setOverlay(stateRef.current, { ...current, id: saved.id }))
            }
        })
    }

    function clearOverlay(layerNodeId: string) {
        commit(useCases.clearOverlay(stateRef.current, layerNodeId))
        persist(deleteOverlay(layerNodeId))
    }

    /**
     * 存在しないページ・レイヤーへの参照を取り除く（GUI 成果物の削除後など）。
     * DB 側は外部キーの CASCADE で消えるので、ここでは画面の状態だけ整える。
     */
    function prune(artifactIds: readonly string[], layerNodeIds: readonly string[]) {
        commit(useCases.pruneDangling(stateRef.current, artifactIds, layerNodeIds))
    }

    return {
        state, saveError,
        getPageSettings: (artifactId: string) => useCases.getPageSettings(state, artifactId),
        findScreenTransition: (layerNodeId: string) => useCases.findScreenTransition(state, layerNodeId),
        findOverlay: (layerNodeId: string) => useCases.findOverlay(state, layerNodeId),
        updatePageSettings, setLayerFixed, setLayerPinMode, setLayerScroll,
        setScreenTransition, clearScreenTransition, setOverlay, clearOverlay, prune,
    }
}
