import type { MissingSetting } from "./MissingSetting.js";

/** Why a node has no URL: a setting it needs is set nowhere. */
export class MissingSettingText {
    public static of(missing: MissingSetting): string {
        return `${missing.segment} has no ${missing.field} set, so this node has no URL. Set one in navigation settings or override it here.`;
    }
}
