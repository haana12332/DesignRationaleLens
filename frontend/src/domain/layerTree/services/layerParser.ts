import {
    ALLOWED_CHILDREN,
    LAYER_LABEL_MAP,
    LAYER_PREFIX_MAP,
    type LayerNode,
    type LayerType,
    type ParseError,
    type ParseResult,
} from '../entities/LayerNode'

/** 有効な層 ID: 接頭辞 + "_" + 英数字/アンダースコア1文字以上 */
const VALID_LAYER_ID_RE = /^(P|T|O|M|A)_[A-Za-z0-9_]+$/

/** 英数字とアンダースコア以外を含む → E04 */
const INVALID_CHAR_RE = /[^A-Za-z0-9_]/

/**
 * 接頭辞が崩れている候補：1文字 + "-" または "_" で始まるが VALID にはマッチしない
 * 例: a_Button（小文字）、A-Button（ハイフン）、A__Logo（二重アンダースコア）
 */
const BROKEN_PREFIX_RE = /^[a-zA-Z][-_]/

/** スキップするタグ名（小文字で比較） */
const SKIP_TAGS = new Set([
    'defs', 'clippath', 'mask', 'lineargradient', 'radialgradient', 'style',
])

// ----------------------------------------------------------------
// 公開 API
// ----------------------------------------------------------------

/**
 * SVG 文字列を受け取り、Atomic Design の層ノードツリーを構築する。
 * 最上位の層ノードはどの層でもよい（P_ でも O_ でも A_ でも、その層から下を取り込む）。
 * 命名規則違反（E01〜E05）が1件でもあれば { ok: false, errors } を返す。
 * 違反がなければ { ok: true, nodes } を返す。
 *
 * @param svgString インポート対象の SVG 文字列
 * @param svgId     インポート操作の UUID（外部から渡す）
 */
export function parseLayerTree(svgString: string, svgId: string): ParseResult {
    const parser = new DOMParser()
    const doc = parser.parseFromString(svgString.trim(), 'image/svg+xml')

    if (doc.querySelector('parsererror')) {
        return {
            ok: false,
            errors: [{
                code: 'E01',
                path: '(SVG)',
                message: 'SVG の解析に失敗しました。タグの形が壊れている可能性があります。',
                fix: 'Figma から正しくエクスポートし直してください。',
            }],
        }
    }

    const svgEl = doc.documentElement
    if (svgEl.tagName.toLowerCase() !== 'svg') {
        return {
            ok: false,
            errors: [{
                code: 'E01',
                path: '(root)',
                message: 'ルート要素が <svg> ではありません。',
                fix: 'Figma の「コピー as SVG」でコピーした内容を貼り付けてください。',
            }],
        }
    }

    // フェーズ1: 検証（エラーを全件収集）
    const errors = validate(svgEl)

    if (errors.length > 0) return { ok: false, errors }

    // フェーズ2: 構築（エラーゼロのときのみ）
    const nodes = build(svgEl, svgId)
    return { ok: true, nodes }
}

// ----------------------------------------------------------------
// フェーズ1: 検証
// ----------------------------------------------------------------

type LayerStackEntry = { figmaId: string; layer: LayerType }

function validate(svgEl: Element): ParseError[] {
    const errors: ParseError[] = []
    const topLevelIds: string[] = []

    /** DFS で全 <g> を走査。ancestorLayers はツリー上位の層ノードスタック */
    function walk(el: Element, ancestorLayers: LayerStackEntry[]): void {
        for (const child of Array.from(el.children)) {
            const tag = child.tagName.toLowerCase()
            if (SKIP_TAGS.has(tag)) continue
            const id = child.getAttribute('id') ?? ''
            const path = buildPath(ancestorLayers, id)

            if (tag !== 'g') {
                // <g> 以外（<rect>,<path>,<text> 等）は、層の名前が付いていれば子を持たない層ノードとして扱う
                // （Figma は図形 1 つだけのレイヤーを <g> で包まずに書き出す）
                if (VALID_LAYER_ID_RE.test(id)) {
                    checkLayer(id, path, ancestorLayers)
                } else if (id && BROKEN_PREFIX_RE.test(id)) {
                    errors.push(brokenPrefixError(id, path))
                }
                continue
            }

            // E04: id に英数字・アンダースコア以外の文字
            if (id && INVALID_CHAR_RE.test(id)) {
                errors.push({
                    code: 'E04',
                    path,
                    message: `id "${id}" に英数字と _ 以外の文字が含まれています。日本語のレイヤー名は文字化けします。`,
                    fix: 'Figma でこのレイヤー名を英語（英数字とアンダースコアのみ）に変えてください。',
                })
                // E04 が出た要素は E05 をスキップし、子も層判定から外れた扱いで続ける
                walk(child, ancestorLayers)
                continue
            }

            // E05: 接頭辞の形が崩れている
            if (id && BROKEN_PREFIX_RE.test(id) && !VALID_LAYER_ID_RE.test(id)) {
                errors.push(brokenPrefixError(id, path))
                walk(child, ancestorLayers)
                continue
            }

            if (VALID_LAYER_ID_RE.test(id)) {
                const currentLayer = checkLayer(id, path, ancestorLayers)
                walk(child, [...ancestorLayers, { figmaId: id, layer: currentLayer }])
            } else {
                // 接頭辞なし: 吸収対象。子に層ノードがあれば検証する
                walk(child, ancestorLayers)
            }
        }
    }

    /**
     * 層ノード 1 つ分の検査（E03: 親子の制約）。最上位なら記録する。
     * 最上位はどの層でもよい（ページ・テンプレート・有機体・分子・原子のどれからでも取り込める）。
     */
    function checkLayer(id: string, path: string, ancestorLayers: LayerStackEntry[]): LayerType {
        const currentLayer = LAYER_PREFIX_MAP[id[0] as keyof typeof LAYER_PREFIX_MAP]
        if (ancestorLayers.length === 0) {
            topLevelIds.push(id)
            return currentLayer
        }
        const parent = ancestorLayers[ancestorLayers.length - 1]
        const allowed = ALLOWED_CHILDREN[parent.layer]
        if (!allowed.includes(currentLayer)) {
            const allowedLabels = allowed.length > 0
                ? allowed.map(l => LAYER_LABEL_MAP[l]).join('・')
                : 'なし'
            errors.push({
                code: 'E03',
                path,
                message: `${LAYER_LABEL_MAP[parent.layer]}（${parent.figmaId}）の直下に${LAYER_LABEL_MAP[currentLayer]}は置けません。置けるのは: ${allowedLabels}`,
                fix: `Figma で "${id}" を正しい親の下に移動するか、層の接頭辞を変えてください。`,
            })
        }
        return currentLayer
    }

    walk(svgEl, [])

    // E02: 最上位の層ノードが2件以上
    if (topLevelIds.length >= 2) {
        errors.push({
            code: 'E02',
            path: topLevelIds.join(', '),
            message: `最上位の層ノードは1つだけ許可されていますが、${topLevelIds.length}件見つかりました（${topLevelIds.join(', ')}）。複数のフレームを同時にコピーした可能性があります。`,
            fix: '1つのフレーム（P_/T_/O_/M_/A_ のどれか）だけをコピーして貼り付けてください。',
        })
    }

    return errors
}

/** E05: 接頭辞の形が崩れている */
function brokenPrefixError(id: string, path: string): ParseError {
    const prefix = id[0]
    let detail: string
    if (prefix === prefix.toLowerCase()) {
        detail = `接頭辞 "${prefix}_" は小文字です。大文字（P_/T_/O_/M_/A_）を使用してください。`
    } else if (id.includes('-')) {
        detail = `接頭辞の区切り文字にハイフン "-" が使われています。アンダースコア "_" を使用してください。`
    } else {
        detail = `接頭辞 "${id.substring(0, 2)}" の後に識別子が必要です（例: A_ComponentName）。`
    }
    return {
        code: 'E05',
        path,
        message: detail,
        fix: `Figma で "${id}" を A_ComponentName 形式（大文字接頭辞 + _ + 英数字）に変えてください。`,
    }
}

/** エラー表示用のパス文字列を生成する */
function buildPath(ancestors: LayerStackEntry[], currentId: string): string {
    const parts = ancestors.map(e => e.figmaId)
    if (currentId) parts.push(currentId)
    return parts.join(' > ') || '(root)'
}

// ----------------------------------------------------------------
// フェーズ2: 構築
// ----------------------------------------------------------------

type BuildStackEntry = { uuid: string; figmaId: string }

function build(svgEl: Element, svgId: string): LayerNode[] {
    const nodes: LayerNode[] = []

    function walk(el: Element, ancestorStack: BuildStackEntry[]): void {
        for (const child of Array.from(el.children)) {
            const tag = child.tagName.toLowerCase()
            if (SKIP_TAGS.has(tag)) continue

            const id = child.getAttribute('id') ?? ''
            // <g> 以外は、層の名前が付いた図形だけを（子を持たない）層ノードにする
            if (tag !== 'g' && !VALID_LAYER_ID_RE.test(id)) continue

            if (VALID_LAYER_ID_RE.test(id)) {
                const prefix = id[0] as keyof typeof LAYER_PREFIX_MAP
                const layer = LAYER_PREFIX_MAP[prefix]
                const parentId = ancestorStack.at(-1)?.uuid ?? null
                const order = nodes.filter(n => n.parentId === parentId).length
                const uuid = crypto.randomUUID()

                const node: LayerNode = {
                    id: uuid,
                    figmaId: id,
                    layer,
                    parentId,
                    order,
                    absorbedIds: [],
                    svgId,
                }
                nodes.push(node)

                if (tag === 'g') walk(child, [...ancestorStack, { uuid, figmaId: id }])
            } else {
                // 接頭辞なし: 最近祖先ノードに吸収
                if (id) {
                    const nearestNode = ancestorStack.length > 0
                        ? nodes.find(n => n.id === ancestorStack.at(-1)!.uuid)
                        : undefined
                    if (nearestNode) nearestNode.absorbedIds.push(id)
                }
                // 子を引き続き走査（中に層ノードがある可能性）
                walk(child, ancestorStack)
            }
        }
    }

    walk(svgEl, [])
    return nodes
}
