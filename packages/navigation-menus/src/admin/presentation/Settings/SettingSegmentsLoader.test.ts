import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { DomainError } from "@webiny/feature/admin";
import { Result } from "@webiny/feature/admin";
import type { SettingsFieldInfo } from "~/admin/domain/settings/SettingsFieldInfo.js";
import type { SettingKeySegments } from "~/admin/features/SettingKeySegments/abstractions.js";
import { SettingSegmentsLoader } from "./SettingSegmentsLoader.js";

const FIELDS: SettingsFieldInfo[] = [
    { key: "baseUrl", label: "Base URL", group: "General", description: null },
    { key: "cms.models.*.entryUrlTemplate", label: "Entry URL", group: "CMS", description: null }
];

const provider = (
    prefix: string,
    list: SettingKeySegments.Interface["list"]
): SettingKeySegments.Interface => ({ prefix, label: prefix, list });

describe("SettingSegmentsLoader", () => {
    it("lists only the providers a wildcard field uses", async () => {
        const used = vi.fn(async () => Result.ok([{ value: "article", label: "Article" }]));
        const unused = vi.fn(async () => Result.ok([]));
        const loader = new SettingSegmentsLoader([
            provider("cms.models", used),
            provider("other", unused)
        ]);

        const lists = await loader.listUsed(FIELDS);

        expect(lists).toEqual([
            {
                prefix: "cms.models",
                label: "cms.models",
                segments: [{ value: "article", label: "Article" }],
                error: null,
                defaultsNote: null
            }
        ]);
        expect(unused).not.toHaveBeenCalled();
    });

    it("keeps a failed list's message and retries it once while the retry runs", async () => {
        const list = vi.fn<SettingKeySegments.Interface["list"]>(async () =>
            Result.fail(new DomainError({ message: "Failed." }))
        );
        const loader = new SettingSegmentsLoader([provider("cms.models", list)]);
        loader.adopt(await loader.listUsed(FIELDS));
        expect(loader.segments[0].error).toBe("Failed.");

        list.mockResolvedValue(Result.ok([{ value: "page", label: "Page" }]));
        await Promise.all([loader.retry("cms.models"), loader.retry("cms.models")]);

        expect(list).toHaveBeenCalledTimes(2);
        expect(loader.segments[0]).toEqual({
            prefix: "cms.models",
            label: "cms.models",
            segments: [{ value: "page", label: "Page" }],
            error: null,
            defaultsNote: null
        });
        await loader.retry("cms.models");
        expect(list).toHaveBeenCalledTimes(3);
    });

    it("shows the provider's own load error text instead of the raw message", async () => {
        const list = vi.fn<SettingKeySegments.Interface["list"]>(async () =>
            Result.fail(new DomainError({ message: "Failed." }))
        );
        const loader = new SettingSegmentsLoader([
            { ...provider("cms.models", list), loadErrorText: "Couldn't load the models." }
        ]);
        const lists = await loader.listUsed(FIELDS);
        expect(lists[0].error).toBe("Couldn't load the models.");
    });

    it("carries the provider's defaults note, also on a failed list", async () => {
        const list = vi.fn<SettingKeySegments.Interface["list"]>(async () => Result.ok([]));
        const loader = new SettingSegmentsLoader([
            { ...provider("cms.models", list), defaultsNote: "Each model previews." }
        ]);
        const lists = await loader.listUsed(FIELDS);
        expect(lists[0].defaultsNote).toBe("Each model previews.");
        list.mockResolvedValue(Result.fail(new DomainError({ message: "Failed." })));
        const failed = await loader.listUsed(FIELDS);
        expect(failed[0].defaultsNote).toBe("Each model previews.");
    });

    it("ignores an unknown prefix", async () => {
        const list = vi.fn(async () => Result.ok([]));
        const loader = new SettingSegmentsLoader([provider("cms.models", list)]);
        await loader.retry("unknown");
        expect(list).not.toHaveBeenCalled();
    });
});
