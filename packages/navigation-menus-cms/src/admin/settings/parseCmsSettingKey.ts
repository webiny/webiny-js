export interface CmsSettingKey {
    kind: "entry" | "model";
    /** The model id of a per-model key, null for a default key. */
    modelId: string | null;
}

const DEFAULT_KEY = /^cms\.(entry|model)UrlTemplate$/;
const MODEL_KEY = /^cms\.models\.(.+)\.(entry|model)UrlTemplate$/;

/** Reads a CMS URL template settings key; null for any other key. */
export const parseCmsSettingKey = (key: string): CmsSettingKey | null => {
    const byDefault = DEFAULT_KEY.exec(key);
    if (byDefault) {
        return { kind: byDefault[1] as CmsSettingKey["kind"], modelId: null };
    }
    const byModel = MODEL_KEY.exec(key);
    if (byModel) {
        return { kind: byModel[2] as CmsSettingKey["kind"], modelId: byModel[1] };
    }
    return null;
};
