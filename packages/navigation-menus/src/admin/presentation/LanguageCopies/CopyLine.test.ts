import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { MenuCopyItem } from "~/admin/domain/MenuCopyItem.js";
import type { MenuSourceChange } from "~/admin/domain/MenuSourceChange.js";
import type { MenuSourceChangeKind } from "~/admin/domain/MenuSourceChange.js";
import type { CopyLineVm } from "./abstractions.js";
import { CopyLine } from "./CopyLine.js";
import type { CopyLineInput } from "./CopyLine.js";

interface ILineOptions {
    copy?: Partial<MenuCopyItem>;
    canEdit?: boolean;
    canPublish?: boolean;
    dirty?: boolean;
    saving?: boolean;
    busy?: boolean;
    syncing?: boolean;
    actionError?: string | null;
    changes?: CopyLineInput["changes"];
}

const copyItem = (patch: Partial<MenuCopyItem> = {}): MenuCopyItem => {
    return {
        menuId: "copy-de",
        title: "Main",
        language: "de",
        status: "draft",
        syncMode: "draft",
        sourceHasChanges: false,
        syncPending: false,
        syncRecommended: false,
        publishPending: false,
        changesPending: false,
        flags: { nodes: 0, translated: 0, needsTranslation: 0, missingTranslation: 0 },
        syncError: null,
        ...patch
    };
};

const line = (options: ILineOptions = {}) => {
    return CopyLine.from({
        copy: copyItem(options.copy),
        languageLabel: "German",
        sourceLanguageLabel: "English",
        permissions: {
            canCreate: true,
            canEdit: options.canEdit ?? true,
            canDelete: true,
            canPublish: options.canPublish ?? true
        },
        dirty: options.dirty ?? false,
        saving: options.saving ?? false,
        action: {
            busy: options.busy ?? false,
            syncing: options.syncing ?? false,
            error: options.actionError ?? null
        },
        changes: options.changes ?? null
    }).toVm();
};

const tagTexts = (options: ILineOptions) => {
    return line(options).tags.map(tag => tag.text);
};

const disabledOptions = (vm: CopyLineVm) => {
    return vm.syncModeSelectOptions.filter(option => option.disabled).map(option => option.value);
};

const blockedOptions = (options: ILineOptions) => {
    return line(options).blockedSyncModes;
};

describe("CopyLine", () => {
    it("maps the status to the shared status tag", () => {
        expect(line({ copy: { status: "published" } }).status).toEqual({
            text: "Published",
            variant: "success-light"
        });
        expect(line({ copy: { status: "unpublished" } }).status.text).toBe("Unpublished");
        expect(line({ copy: { status: "draft" } }).status.text).toBe("Draft");
        expect(line({ copy: { status: "draft", changesPending: true } }).status).toEqual({
            text: "Changes pending",
            variant: "warning-light"
        });
    });

    it("shows untranslated live titles only on a published latest revision", () => {
        const flags = { nodes: 4, translated: 1, needsTranslation: 3, missingTranslation: 0 };

        expect(tagTexts({ copy: { status: "published", flags } })).toEqual([
            "Live with 3 untranslated titles"
        ]);
        expect(
            tagTexts({
                copy: {
                    status: "published",
                    flags: { nodes: 4, translated: 3, needsTranslation: 1, missingTranslation: 0 }
                }
            })
        ).toEqual(["Live with 1 untranslated title"]);
        expect(tagTexts({ copy: { status: "draft", flags } })).toEqual([]);
        expect(
            tagTexts({
                copy: {
                    status: "published",
                    flags: { nodes: 4, translated: 4, needsTranslation: 0, missingTranslation: 0 }
                }
            })
        ).toEqual([]);
        expect(line({ copy: { status: "published", flags } }).tags[0].variant).toBe(
            "warning-light"
        );
    });

    it("shows the original's changes and the sync recommendation only in manual mode", () => {
        const copy = { sourceHasChanges: true, syncRecommended: true };

        expect(tagTexts({ copy: { ...copy, syncMode: "manual" } })).toEqual([
            "Original has changes",
            "Sync recommended"
        ]);
        expect(line({ copy: { ...copy, syncMode: "manual" } }).tags[0].variant).toBe(
            "neutral-light"
        );
        expect(tagTexts({ copy: { ...copy, syncMode: "draft" } })).toEqual([]);
        const recommended = line({ copy: { ...copy, syncMode: "manual" } }).tags[1];
        expect(recommended.tooltip).toBe(
            "A revision of this copy was deleted, so synced changes may be missing."
        );
    });

    it("hides the original's changes once the loaded list is empty", () => {
        const copy = { sourceHasChanges: true, syncMode: "manual" };
        const changes = { open: true, loading: false, error: null, items: [] };

        expect(tagTexts({ copy, changes })).toEqual([]);
        expect(line({ copy, changes }).changes).not.toBeNull();
    });

    it("orders the tags with the live untranslated count last", () => {
        expect(
            tagTexts({
                copy: {
                    status: "published",
                    syncMode: "manual",
                    sourceHasChanges: true,
                    syncRecommended: true,
                    syncPending: true,
                    publishPending: true,
                    flags: { nodes: 4, translated: 1, needsTranslation: 3, missingTranslation: 0 }
                }
            })
        ).toEqual([
            "Original has changes",
            "Sync recommended",
            "Sync requested",
            "Publish pending",
            "Live with 3 untranslated titles"
        ]);
    });

    it("shows a requested sync and a pending publish", () => {
        expect(tagTexts({ copy: { syncPending: true, publishPending: true } })).toEqual([
            "Sync requested",
            "Publish pending"
        ]);
    });

    it("shows the translation progress, none at 0 nodes", () => {
        expect(
            line({
                copy: {
                    flags: { nodes: 40, translated: 31, needsTranslation: 9, missingTranslation: 0 }
                }
            }).progress
        ).toEqual({ percent: 78, text: "31 of 40 nodes translated" });
        expect(line().progress).toBeNull();
    });

    it("shows a sync error", () => {
        expect(line().syncError).toBeNull();
        expect(
            line({ copy: { syncError: { message: "Source missing.", at: "2026-12-10" } } })
                .syncError
        ).toEqual({ message: "Source missing.", at: "2026-12-10" });
    });

    it("describes the selected mode", () => {
        expect(line({ copy: { syncMode: "manual" } }).syncModeDescription).toBe(
            "Nothing happens automatically. Use Sync now."
        );
        expect(line({ copy: { syncMode: "publishWhenTranslated" } }).syncModeDescription).toBe(
            "Publishes by itself once every node is translated."
        );
    });

    it("lists the four modes, all enabled with every permission", () => {
        const vm = line();
        expect(vm.syncModeSelectOptions.map(option => option.value)).toEqual([
            "manual",
            "draft",
            "publish",
            "publishWhenTranslated"
        ]);
        expect(blockedOptions({})).toEqual([]);
        expect(vm.syncModeNote).toBeNull();
        expect(vm.syncModeDisabled).toBe(false);
    });

    it("disables the publishing options with the permission note without canPublish", () => {
        const vm = line({ canPublish: false });
        expect(disabledOptions(vm)).toEqual(["publish", "publishWhenTranslated"]);
        expect(vm.syncModeNote).toBe("You can't publish menus, so publishing modes are off.");
        expect(vm.syncModeDisabled).toBe(false);
    });

    it("disables the publishing options with the permission note when also dirty", () => {
        const vm = line({ canPublish: false, dirty: true });
        expect(disabledOptions(vm)).toEqual(["publish", "publishWhenTranslated"]);
        expect(vm.syncModeNote).toBe("You can't publish menus, so publishing modes are off.");
    });

    it("disables the mode select without canEdit and for an unknown mode", () => {
        expect(line({ canEdit: false }).syncModeDisabled).toBe(true);
        expect(line({ canEdit: false }).syncModeNote).toBe("You are not allowed to edit menus.");
        const unknown = line({ copy: { syncMode: "somethingNew" } });
        expect(unknown.syncModeDisabled).toBe(true);
        expect(unknown.syncMode).toBe("somethingNew");
        expect(unknown.syncModeDescription).toBeNull();
    });

    it("gives the select the four modes, or only an unknown mode as it is", () => {
        expect(line({ canPublish: false }).syncModeSelectOptions).toEqual([
            { label: "Manual", value: "manual", disabled: false },
            { label: "Draft", value: "draft", disabled: false },
            { label: "Publish (with original)", value: "publish", disabled: true },
            { label: "Publish when translated", value: "publishWhenTranslated", disabled: true }
        ]);
        expect(line({ copy: { syncMode: "somethingNew" } }).syncModeSelectOptions).toEqual([
            { label: "somethingNew", value: "somethingNew", disabled: false }
        ]);
    });

    it("on a dirty line disables Sync now and blocks the publishing modes, manual and draft stay", () => {
        const vm = line({ dirty: true });

        expect(vm.syncNowDisabledReason).toBe("Save or discard your changes first.");
        expect(blockedOptions({ dirty: true })).toEqual(["publish", "publishWhenTranslated"]);
        expect(vm.syncModeNote).toBe("Publishing modes need your changes saved first.");
        expect(disabledOptions(vm)).toEqual([]);
        expect(vm.syncModeDisabled).toBe(false);
    });

    it("while the host saves disables the mode select, Sync now and Detach", () => {
        const vm = line({ saving: true });

        expect(vm.syncModeDisabled).toBe(true);
        expect(vm.syncNowDisabledReason).toBe("Wait for the save to finish.");
        expect(vm.canDetach).toBe(false);
        expect(vm.detachDisabledReason).toBe("Wait for the save to finish.");
    });

    it("disables Sync now without canEdit and while a sync is requested", () => {
        expect(line().syncNowDisabledReason).toBeNull();
        expect(line({ canEdit: false }).syncNowDisabledReason).toBe(
            "You are not allowed to edit menus."
        );
        expect(line({ copy: { syncPending: true } }).syncNowDisabledReason).toBe(
            "A sync is already requested."
        );
    });

    it("carries the line's action state", () => {
        const vm = line({ busy: true, actionError: "Refused." });
        expect(vm.busy).toBe(true);
        expect(vm.syncing).toBe(false);
        expect(vm.actionError).toBe("Refused.");
        expect(line({ busy: true, syncing: true }).syncing).toBe(true);
    });

    it("names the Sync now button while it runs", () => {
        expect(line({}).syncNowText).toBe("Sync now");
        const syncing = line({ busy: true, syncing: true });
        expect(syncing.syncNowText).toBe("Syncing…");
    });

    it("shows the sync error's retry as Syncing… while Sync now runs", () => {
        expect(line({}).retryText).toBe("Try again");
        expect(line({ busy: true, syncing: true }).retryText).toBe("Syncing…");
    });

    it("has no changes item without changes in the original", () => {
        expect(line().changes).toBeNull();
        expect(line({ copy: { sourceHasChanges: true } }).changes).toEqual({
            title: "What changed in English since the last sync",
            open: false,
            loading: false,
            loaded: false,
            error: null,
            items: []
        });
        const loaded = line({
            copy: { sourceHasChanges: true },
            changes: { open: true, loading: false, error: null, items: [] }
        });
        expect(loaded.changes?.loaded).toBe(true);
    });

    it("lists the loaded changes with a row per node and a tag per kind", () => {
        const change = (
            kind: MenuSourceChangeKind,
            sourceNodeId: string,
            nodeId: string | null,
            title: string | null
        ): MenuSourceChange => {
            return { kind, sourceNodeId, nodeId, title, settings: null, fieldLabels: null };
        };
        const vm = line({
            copy: { sourceHasChanges: true },
            changes: {
                open: true,
                loading: false,
                error: null,
                items: [
                    change("added", "n1", null, "Blog"),
                    {
                        ...change("settings", "n3", "c3", "Team"),
                        settings: ["openIn", "hidden"],
                        fieldLabels: ["Layout section", "Icon", "Badge"]
                    },
                    change("moved", "n2", "c2", "About"),
                    change("renamed", "n3", "c3", "Team"),
                    change("relinked", "n4", "c4", "Shop"),
                    change("removed", "n5", "c5", null),
                    change("removed", "n5", "c6", "Old")
                ]
            }
        });

        expect(vm.changes?.open).toBe(true);
        expect(
            vm.changes?.items.map(item => [
                item.title,
                item.tags.map(tag => tag.text),
                item.description
            ])
        ).toEqual([
            ["Blog", ["Added"], null],
            [
                "Team",
                ["Renamed", "Settings changed"],
                "Open in new tab, Visible, Layout section and 2 more"
            ],
            ["About", ["Moved"], null],
            ["Shop", ["Relinked"], null],
            ["Untitled", ["Removed"], null],
            ["Old", ["Removed"], null]
        ]);
    });
});
