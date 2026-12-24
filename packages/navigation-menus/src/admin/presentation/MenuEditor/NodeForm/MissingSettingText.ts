import type { MissingSetting } from "./MissingSetting.js";

export class MissingSettingText {
    public static of(missing: MissingSetting): string {
        return `${missing.segment} has no ${missing.field} set, so this node has no URL. Set one in navigation settings or override it here.`;
    }
}
