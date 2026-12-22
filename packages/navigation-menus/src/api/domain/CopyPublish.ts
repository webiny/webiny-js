import type { NavigationMenu } from "./NavigationMenu.js";
import type { NavigationMenuSyncMode } from "./NavigationMenuSettingsRecord.js";
import type { NavigationMenuSyncState } from "./NavigationMenuSyncState.js";
import { TranslationFlags } from "./TranslationFlags.js";

type StampedMenu = Pick<NavigationMenu, "systemStamp">;

/** When the system publishes a language copy. */
export class CopyPublish {
    static isPublishingMode(mode: NavigationMenuSyncMode | undefined): boolean {
        return mode === "publish" || mode === "publishWhenTranslated";
    }

    static isPending(
        latest: StampedMenu,
        published: StampedMenu | null,
        state: NavigationMenuSyncState | null
    ): boolean {
        const stamp = latest.systemStamp;
        if (!state || !stamp) {
            return false;
        }
        if (stamp !== state.pendingStamp && stamp !== state.nextStamp) {
            return false;
        }
        return !published || published.systemStamp !== stamp;
    }

    /** A pending publish the copy's mode allows; `latest` is the revision to publish. */
    static shouldPublish(
        mode: NavigationMenuSyncMode | undefined,
        latest: NavigationMenu,
        published: NavigationMenu | null,
        state: NavigationMenuSyncState | null
    ): boolean {
        if (
            !CopyPublish.isPublishingMode(mode) ||
            !CopyPublish.isPending(latest, published, state)
        ) {
            return false;
        }
        if (mode === "publish") {
            return true;
        }
        const flags = TranslationFlags.count(latest.tree);
        return flags.needsTranslation + flags.missingTranslation === 0;
    }
}
