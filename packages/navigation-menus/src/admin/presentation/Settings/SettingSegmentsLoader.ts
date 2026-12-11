import { makeAutoObservable } from "mobx";
import { observableRef } from "mobx";
import { runInAction } from "mobx";
import type { SettingsFieldInfo } from "~/admin/domain/settings/SettingsFieldInfo.js";
import type { SettingKeySegments } from "~/admin/features/SettingKeySegments/abstractions.js";
import type { SettingSegmentList } from "./SettingsSectionsInput.js";

const WILDCARD = ".*";

/**
 * The segment lists of the wildcard fields (plan 7d Decision 6), shared by the settings screen
 * and the menu settings drawer: one `list()` per provider a loaded field uses, and a retry lists
 * one provider again, once while it runs.
 */
export class SettingSegmentsLoader {
    private lists: SettingSegmentList[] = [];
    /** The prefixes whose retry runs; a second click waits for the first. */
    private retrying: string[] = [];
    private disposed = false;

    constructor(private readonly providers: SettingKeySegments.Interface[]) {
        makeAutoObservable<SettingSegmentsLoader, "lists" | "retrying" | "disposed" | "providers">(
            this,
            {
                lists: observableRef,
                retrying: false,
                disposed: false,
                providers: false
            }
        );
    }

    get segments(): SettingSegmentList[] {
        return this.lists;
    }

    /** Lists the providers the fields use; the caller adopts the result with its own state. */
    async listUsed(fields: SettingsFieldInfo[]): Promise<SettingSegmentList[]> {
        const used = fields
            .filter(field => field.key.includes(WILDCARD))
            .map(field => field.key.slice(0, field.key.indexOf(WILDCARD)));
        const providers = this.providers.filter(provider => used.includes(provider.prefix));
        return Promise.all(providers.map(provider => SettingSegmentsLoader.listOf(provider)));
    }

    adopt(lists: SettingSegmentList[]): void {
        this.lists = lists;
    }

    async retry(prefix: string): Promise<void> {
        const provider = this.providers.find(item => item.prefix === prefix);
        if (!provider || this.retrying.includes(prefix)) {
            return;
        }
        this.retrying = [...this.retrying, prefix];
        const list = await SettingSegmentsLoader.listOf(provider);
        if (this.disposed) {
            return;
        }
        runInAction(() => {
            this.retrying = this.retrying.filter(item => item !== prefix);
            this.lists = this.lists.map(item => (item.prefix === prefix ? list : item));
        });
    }

    dispose(): void {
        this.disposed = true;
    }

    private static async listOf(
        provider: SettingKeySegments.Interface
    ): Promise<SettingSegmentList> {
        const result = await provider.list();
        if (result.isFail()) {
            return {
                prefix: provider.prefix,
                label: provider.label,
                segments: [],
                error: provider.loadErrorText ?? result.error.message,
                defaultsNote: provider.defaultsNote ?? null
            };
        }
        return {
            prefix: provider.prefix,
            label: provider.label,
            segments: result.value,
            error: null,
            defaultsNote: provider.defaultsNote ?? null
        };
    }
}
