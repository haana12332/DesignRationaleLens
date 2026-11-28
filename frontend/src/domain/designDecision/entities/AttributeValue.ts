/**
 * 属性の値（Attributes.value）の「形」を表す部品。
 * 各判断型のファイルで、属性ごとの値の形をこの部品を組み合わせて書く。
 * 形を変えたいときは、その属性の定義をここの部品で書き直すだけでよい（型も一緒に変わる）。
 */

/** JSON の値の種類。DB の jsonb_typeof() と同じ名前 */
export type JsonType = 'number' | 'string' | 'boolean' | 'array' | 'object' | 'null'

export type ParseResult<T> = { ok: true; value: T } | { ok: false }

export type ValueSchema<T> = {
    /** 表の「値の形」に当たる説明 */
    describe: string
    /** DB で検査する JSON の種類。null なら検査しない（形が未定） */
    jsonTypes: readonly JsonType[] | null
    /** 値がこの形に合っているかを調べる */
    parse: (raw: unknown) => ParseResult<T>
}

/** スキーマから値の型を取り出す */
export type ValueOf<S> = S extends ValueSchema<infer T> ? T : never

const ok = <T>(value: T): ParseResult<T> => ({ ok: true, value })
const ng = { ok: false } as const

export const v = {
    number(opts: { min?: number; max?: number; integer?: boolean; describe?: string } = {}): ValueSchema<number> {
        return {
            describe: opts.describe ?? 'number',
            jsonTypes: ['number'],
            parse: (raw) =>
                typeof raw === 'number' && Number.isFinite(raw) &&
                (opts.min === undefined || raw >= opts.min) &&
                (opts.max === undefined || raw <= opts.max) &&
                (!opts.integer || Number.isInteger(raw))
                    ? ok(raw)
                    : ng,
        }
    },

    string(): ValueSchema<string> {
        return { describe: 'string', jsonTypes: ['string'], parse: (raw) => (typeof raw === 'string' ? ok(raw) : ng) }
    },

    /** "#RRGGBB" または "#RRGGBBAA" */
    hexColor(): ValueSchema<string> {
        return {
            describe: '"#RRGGBB"',
            jsonTypes: ['string'],
            parse: (raw) => (typeof raw === 'string' && /^#([0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(raw) ? ok(raw) : ng),
        }
    },

    /** 決められた文字列のどれか */
    oneOf<const T extends readonly string[]>(values: T): ValueSchema<T[number]> {
        return {
            describe: values.map((x) => `"${x}"`).join(' / '),
            jsonTypes: ['string'],
            parse: (raw) => (typeof raw === 'string' && values.includes(raw) ? ok(raw as T[number]) : ng),
        }
    },

    uuid(): ValueSchema<string> {
        return {
            describe: 'uuid',
            jsonTypes: ['string'],
            parse: (raw) =>
                typeof raw === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(raw) ? ok(raw) : ng,
        }
    },

    array<T>(item: ValueSchema<T>, opts: { length?: number } = {}): ValueSchema<T[]> {
        return {
            describe: `${item.describe}[]`,
            jsonTypes: ['array'],
            parse: (raw) => {
                if (!Array.isArray(raw)) return ng
                if (opts.length !== undefined && raw.length !== opts.length) return ng
                const out: T[] = []
                for (const x of raw) {
                    const r = item.parse(x)
                    if (!r.ok) return ng
                    out.push(r.value)
                }
                return ok(out)
            },
        }
    },

    /** 決められたキーを持つオブジェクト（余分なキーは不可） */
    object<S extends Record<string, ValueSchema<unknown>>>(shape: S): ValueSchema<{ [K in keyof S]: ValueOf<S[K]> }> {
        return {
            describe: `{ ${Object.entries(shape).map(([k, s]) => `"${k}": ${s.describe}`).join(', ')} }`,
            jsonTypes: ['object'],
            parse: (raw) => {
                if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return ng
                const record = raw as Record<string, unknown>
                if (Object.keys(record).some((k) => !(k in shape))) return ng
                const out: Record<string, unknown> = {}
                for (const [k, s] of Object.entries(shape)) {
                    const r = s.parse(record[k])
                    if (!r.ok) return ng
                    out[k] = r.value
                }
                return ok(out as { [K in keyof S]: ValueOf<S[K]> })
            },
        }
    },

    /** a か b のどちらかの形 */
    union<A, B>(a: ValueSchema<A>, b: ValueSchema<B>): ValueSchema<A | B> {
        return {
            describe: `${a.describe} または ${b.describe}`,
            jsonTypes: a.jsonTypes && b.jsonTypes ? [...new Set([...a.jsonTypes, ...b.jsonTypes])] : null,
            parse: (raw) => {
                const ra = a.parse(raw)
                return ra.ok ? ra : b.parse(raw)
            },
        }
    },

    nullable<T>(s: ValueSchema<T>): ValueSchema<T | null> {
        return v.union(s, v.none())
    },

    /** 「値なし」の属性。value は null */
    none(): ValueSchema<null> {
        return { describe: '値なし（null）', jsonTypes: ['null'], parse: (raw) => (raw === null ? ok(null) : ng) }
    },

    /** 値の形がまだ決まっていない属性。どんな JSON でも受け付ける */
    undecided(): ValueSchema<unknown> {
        return { describe: '未定', jsonTypes: null, parse: (raw) => (raw === undefined ? ng : ok(raw)) }
    },
}
