import type { Overlay } from "@/domain/overlay"
import { normalizePosition } from "@/domain/overlay"
import type { PageSettings, PrototypeState, ScreenTransition } from "@/domain/prototype"
import { EMPTY_PROTOTYPE } from "@/domain/prototype"
import { apiClient } from "./apiClient"

/*
 * プロトタイプ設定の保存・読み込み。
 * DB に加えてブラウザの localStorage にも控えを置く。
 * DB に届かないとき（マイグレーション未適用など）でも、同じブラウザならプレビューが動くようにするため。
 */

// v2: 011（画面遷移の改名・オーバレイ）からの形。それより前の控えは形が違うので読まない
const cacheKey = (projectId: string) => `drl:prototype:v2:${projectId}`

/** 足りない一覧を空で補う（古いサーバーや壊れた控えでも落ちないように） */
function normalizeState(raw: unknown): PrototypeState {
    const data = (raw ?? {}) as Partial<Record<keyof PrototypeState, unknown>>
    return {
        // scrollLayers は 013、stickyLayers は 021 より前のサーバー・控えにはないので空で補う
        pageSettings: Array.isArray(data.pageSettings)
            ? (data.pageSettings as PageSettings[]).map((s) => ({
                ...s,
                scrollLayers: Array.isArray(s.scrollLayers) ? s.scrollLayers : [],
                stickyLayers: Array.isArray(s.stickyLayers) ? s.stickyLayers : [],
            }))
            : [],
        screenTransitions: Array.isArray(data.screenTransitions) ? (data.screenTransitions as ScreenTransition[]) : [],
        // 表示場所（position）は 028 より前のサーバー・控えにはないので、出現の種類に合わせた既定の場所で補う
        overlays: Array.isArray(data.overlays)
            ? (data.overlays as Overlay[]).map((o) => ({ ...o, position: normalizePosition(o.position, o.appearance) }))
            : [],
    }
}

function readCache(projectId: string): PrototypeState | null {
    try {
        const raw = localStorage.getItem(cacheKey(projectId))
        return raw ? normalizeState(JSON.parse(raw)) : null
    } catch {
        return null
    }
}

/** 編集のたびに呼ぶ。失敗しても無視する（あくまで控え） */
export function writePrototypeCache(projectId: string, state: PrototypeState): void {
    try {
        localStorage.setItem(cacheKey(projectId), JSON.stringify(state))
    } catch {
        // 容量超過・プライベートモードなど
    }
}

export type FetchPrototypeResult = {
    state: PrototypeState
    /** server: DB から取得 / cache: DB に届かずブラウザの控えを使った */
    source: "server" | "cache"
}

/** GET /api/projects/:projectId/prototype */
export async function fetchPrototype(projectId: string): Promise<FetchPrototypeResult> {
    try {
        const state = normalizeState(await apiClient.get<PrototypeState>(`/projects/${projectId}/prototype`))
        writePrototypeCache(projectId, state)
        return { state, source: "server" }
    } catch (err) {
        console.warn("[prototypeApi] DB から取得できないため、ブラウザの控えを使います:", err)
        return { state: readCache(projectId) ?? EMPTY_PROTOTYPE, source: "cache" }
    }
}

/** PUT /api/prototype/page-settings/:artifactId */
export async function savePageSettings(projectId: string, settings: PageSettings): Promise<void> {
    await apiClient.put(`/prototype/page-settings/${settings.artifactId}`, {
        projectId,
        viewportWidth: settings.viewportWidth,
        viewportHeight: settings.viewportHeight,
        scrollDirection: settings.scrollDirection,
        fixedLayerNodeIds: settings.fixedLayerNodeIds,
        scrollLayers: settings.scrollLayers,
        stickyLayers: settings.stickyLayers ?? [],
    })
}

/** PUT /api/prototype/screen-transitions/:layerNodeId（同じレイヤーのオーバレイは DB 側で消える） */
export async function saveScreenTransition(projectId: string, transition: ScreenTransition): Promise<void> {
    await apiClient.put(`/prototype/screen-transitions/${transition.sourceLayerNodeId}`, {
        projectId,
        action: transition.action,
        destinationArtifactId: transition.destinationArtifactId,
        destinationLayerNodeId: transition.destinationLayerNodeId,
        animation: transition.animation,
    })
}

/** DELETE /api/prototype/screen-transitions/:layerNodeId */
export async function deleteScreenTransition(layerNodeId: string): Promise<void> {
    await apiClient.delete(`/prototype/screen-transitions/${layerNodeId}`)
}

/**
 * PUT /api/prototype/overlays/:layerNodeId（同じレイヤーの画面遷移は DB 側で消える）。
 * 新しく作るときは、画面で付けた id のまま保存される。保存されたオーバレイを返す。
 */
export async function saveOverlay(projectId: string, overlay: Overlay): Promise<Overlay> {
    if (!overlay.sourceLayerNodeId) throw new Error("遷移元のレイヤーがないオーバレイは保存できません")
    return apiClient.put<Overlay>(`/prototype/overlays/${overlay.sourceLayerNodeId}`, {
        projectId,
        id: overlay.id,
        name: overlay.name,
        screenArtifactId: overlay.screenArtifactId,
        overlayArtifactId: overlay.overlayArtifactId,
        trigger: overlay.trigger,
        appearance: overlay.appearance,
        dismiss: overlay.dismiss,
        position: overlay.position,
        closeLayerNodeId: overlay.closeLayerNodeId,
    })
}

/** DELETE /api/prototype/overlays/:layerNodeId */
export async function deleteOverlay(layerNodeId: string): Promise<void> {
    await apiClient.delete(`/prototype/overlays/${layerNodeId}`)
}
