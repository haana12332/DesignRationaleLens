/*
 * 設計根拠の「プロパティ」のまとまり。Figma のデザインパネルと同じく、
 * x・y は「位置」、width・height は「サイズ」、文字の設定は「テキスト」として 1 つに扱う。
 * まとまりの設計根拠は、先頭の属性（x / width / font_family）の行に付け、payload.properties にまとまりの属性を持つ。
 */

export type PropertyGroup = {
    /** まとまりの key（単独の属性なら attribute_type そのもの） */
    key: string
    /** 表示名。単独の属性なら null（表示側の名前を使う） */
    label: string | null
    /** まとまりに入る属性（このコンポーネントで使われているものだけ） */
    attributeTypes: string[]
}

const GROUPS: readonly { key: string; label: string; members: readonly string[] }[] = [
    { key: 'position', label: '位置', members: ['x', 'y'] },
    { key: 'size', label: 'サイズ', members: ['width', 'height'] },
    { key: 'typography', label: 'テキスト', members: ['font_family', 'font_weight', 'font_size', 'line_height', 'letter_spacing', 'text_align'] },
    { key: 'padding', label: '余白', members: ['padding_top', 'padding_right', 'padding_bottom', 'padding_left'] },
]

/** 内側の余白の方向（上下左右で別々の値を取れる） */
const PADDING_TOP = 'padding_top'
const PADDING_RIGHT = 'padding_right'
const PADDING_BOTTOM = 'padding_bottom'
const PADDING_LEFT = 'padding_left'

/** 余白の設計根拠を付けるときに選べる方向の組み合わせ（どの方向を調整したか） */
export const PADDING_SIDE_SETS: readonly (readonly string[])[] = [
    [PADDING_TOP, PADDING_RIGHT, PADDING_BOTTOM, PADDING_LEFT],
    [PADDING_TOP, PADDING_BOTTOM],
    [PADDING_RIGHT, PADDING_LEFT],
    [PADDING_TOP],
    [PADDING_RIGHT],
    [PADDING_BOTTOM],
    [PADDING_LEFT],
]

/** 余白の方向の呼び方。例: 上下 / 左右 / 上下左右 / 上・左。余白の属性がなければ null */
export function paddingSidesText(attributeTypes: readonly string[]): string | null {
    const has = (c: string) => attributeTypes.includes(c)
    const top = has(PADDING_TOP)
    const bottom = has(PADDING_BOTTOM)
    const left = has(PADDING_LEFT)
    const right = has(PADDING_RIGHT)
    if (top && bottom && left && right) return '上下左右'
    const vertical = top && bottom ? '上下' : top ? '上' : bottom ? '下' : ''
    const horizontal = left && right ? '左右' : left ? '左' : right ? '右' : ''
    const text = [vertical, horizontal].filter(Boolean).join('・')
    return text === '' ? null : text
}

/** 属性の値が「使われている」か。値がない（未定）・空の配列（塗りなし等）は使われていないとみなす */
export function isAttributeUsed(attributeType: string, value: unknown): boolean {
    if (value === undefined) return false
    // 行の高さの null は「自動」という設定
    if (value === null) return attributeType === 'line_height'
    if (Array.isArray(value)) return value.length > 0
    return true
}

/** 属性の一覧を、位置・サイズ・テキストのまとまりと単独の属性に分ける（並びは最初に現れた順） */
export function groupProperties(attributeTypes: readonly string[]): PropertyGroup[] {
    const result: PropertyGroup[] = []
    const done = new Set<string>()
    for (const code of attributeTypes) {
        if (done.has(code)) continue
        const group = GROUPS.find((g) => g.members.includes(code))
        if (group) {
            const members = group.members.filter((m) => attributeTypes.includes(m))
            members.forEach((m) => done.add(m))
            result.push({ key: group.key, label: group.label, attributeTypes: members })
        } else {
            done.add(code)
            result.push({ key: code, label: null, attributeTypes: [code] })
        }
    }
    return result
}
