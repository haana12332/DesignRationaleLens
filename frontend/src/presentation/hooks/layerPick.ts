import { createContext, useContext } from "react"

/**
 * レイヤーツリー（とキャンバス）で、選択の代わりにレイヤーを「指定」してもらう依頼。
 * 例: メジャーの起点・終点を、ツリーのレイヤーをクリックして決める。
 * 依頼中にクリックされたレイヤーは onPick に渡され、選択（表示中の設計根拠）は変わらない。
 */
export type LayerPickRequest = {
    /** 依頼した側の識別子（どの入力欄の依頼か） */
    owner: string
    /** ツリーの上に出す案内 */
    prompt: string
    /** 指定されたレイヤー。受け付けないときはその理由を返す（依頼は続く）。受け付けたら null */
    onPick: (layerNodeId: string) => string | null
}

export type LayerPickContextValue = {
    request: LayerPickRequest | null
    start: (request: LayerPickRequest) => void
    cancel: () => void
}

export const LayerPickContext = createContext<LayerPickContextValue | null>(null)

/** レイヤーの指定を依頼する窓口。DesignPage の外（テストなど）では null */
export function useLayerPick(): LayerPickContextValue | null {
    return useContext(LayerPickContext)
}
