export type CmsSettingKind = "entry" | "model";

/** A CMS URL template settings key: a default key or a per-model key. */
export class CmsSettingKey {
    private static readonly DEFAULT_KEY = /^cms\.(entry|model)UrlTemplate$/;
    private static readonly MODEL_KEY = /^cms\.models\.(.+)\.(entry|model)UrlTemplate$/;

    private constructor(
        readonly kind: CmsSettingKind,
        /** The model id of a per-model key, null for a default key. */
        readonly modelId: string | null
    ) {}

    /** Reads a CMS URL template settings key; null for any other key. */
    static parse(key: string): CmsSettingKey | null {
        const byDefault = CmsSettingKey.DEFAULT_KEY.exec(key);
        if (byDefault) {
            const kind = CmsSettingKey.toKind(byDefault[1]);
            return new CmsSettingKey(kind, null);
        }
        const byModel = CmsSettingKey.MODEL_KEY.exec(key);
        if (byModel) {
            const kind = CmsSettingKey.toKind(byModel[2]);
            return new CmsSettingKey(kind, byModel[1]);
        }
        return null;
    }

    /** The patterns only match `entry` or `model`. */
    private static toKind(value: string): CmsSettingKind {
        return value === "model" ? "model" : "entry";
    }
}
