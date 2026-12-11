import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import type { CmsDynamicZoneTemplate } from "@webiny/api-headless-cms/types/index.js";
import type { CmsModel } from "@webiny/api-headless-cms/types/index.js";
import type { CmsModelField } from "@webiny/api-headless-cms/types/index.js";
import { ActivitySource } from "~/api/domain/ActivitySource.js";
import { FreeTextFields } from "~/api/domain/FreeTextFields.js";
import { SummaryRoute } from "~/api/domain/SummaryRoute.js";
import type { ChangesetEntry } from "~/api/domain/types.js";
import type { ChangesetOperation } from "~/api/domain/types.js";
import { DEFAULT_ACTIVITY_SUMMARY_CONFIG } from "~/api/features/summariseActivity/DefaultActivitySummaryConfig.js";
import type { ActivitySummaryConfig } from "~/api/features/summariseActivity/index.js";

/*
 * The routing rule, which decides how often a model is called and so what the feature costs. Each
 * cap is tested at its boundary: an off-by-one here is invisible in review and shows up as a bill.
 */

const CONFIG = DEFAULT_ACTIVITY_SUMMARY_CONFIG;

const field = (overrides: Partial<CmsModelField> & { fieldId: string }): CmsModelField => {
    return {
        id: overrides.fieldId,
        type: "text",
        storageId: `text@${overrides.fieldId}`,
        label: overrides.fieldId,
        validation: [],
        listValidation: [],
        ...overrides
    } as CmsModelField;
};

const template = (fields: CmsModelField[]): CmsDynamicZoneTemplate => {
    return {
        id: "t1",
        name: "Text",
        gqlTypeName: "Text",
        description: "",
        layout: [],
        validation: [],
        fields
    };
};

const model = (fields: CmsModelField[]): Pick<CmsModel, "fields"> => ({ fields });

const change = (path: string, operation?: ChangesetOperation): ChangesetEntry => {
    const entry: ChangesetEntry = { path, label: path };
    if (operation) {
        entry.operation = operation;
    }
    return entry;
};

/** Long enough to count as prose under the default threshold of 200. */
const prose = (marker: string) => `${marker} `.repeat(60);

interface RouteOverrides {
    model?: Pick<CmsModel, "fields">;
    changeset?: ChangesetEntry[];
    before?: Record<string, unknown>;
    after?: Record<string, unknown>;
    noBefore?: boolean;
    source?: string;
    aiAvailable?: boolean;
    isAiAvailable?: () => Promise<boolean>;
    config?: ActivitySummaryConfig.Interface;
}

const route = (overrides: RouteOverrides = {}) => {
    const config = overrides.config ?? CONFIG;
    const source = ActivitySource.from(overrides.source ?? "admin");
    const fields =
        overrides.model ?? model([field({ fieldId: "intro" }), field({ fieldId: "body" })]);
    let before: Record<string, unknown> | undefined = overrides.before ?? {
        intro: prose("old intro"),
        body: prose("old body")
    };
    if (overrides.noBefore) {
        before = undefined;
    }

    return SummaryRoute.decide({
        changeset: overrides.changeset ?? [change("intro"), change("body")],
        before,
        after: overrides.after ?? { intro: prose("new intro"), body: prose("new body") },
        source,
        isAiAvailable: overrides.isAiAvailable ?? (async () => overrides.aiAvailable ?? true),
        freeTextFields: FreeTextFields.of(fields, config.freeTextMinLength),
        rules: config
    });
};

describe("the happy path", () => {
    it("goes to a model when two prose fields changed", async () => {
        const decision = await route();

        expect(decision.kind).toBe("ai");
        expect(decision.reason).toBeUndefined();
        expect(decision.values.entries).toHaveLength(2);
    });

    it("carries before and after for every changed path", async () => {
        const decision = await route();
        const [intro] = decision.values.entries;

        expect(intro).toMatchObject({ path: "intro", label: "intro" });
        expect(intro!.before).toContain("old intro");
        expect(intro!.after).toContain("new intro");
    });
});

describe("who wrote it", () => {
    it("describes nothing an API key wrote", async () => {
        expect(await route({ source: "api-key" })).toMatchObject({
            kind: "none",
            reason: "not-interactive"
        });
    });

    it("describes nothing a background task wrote", async () => {
        // Covers bulk actions, which run as tasks.
        expect(await route({ source: "task:hcmsBulkProcessEntries" })).toMatchObject({
            kind: "none",
            reason: "not-interactive"
        });
    });

    it("describes nothing a system write made", async () => {
        expect(await route({ source: "system" })).toMatchObject({
            kind: "none",
            reason: "not-interactive"
        });
    });

    it("can't tell a script holding a person's token from the person", async () => {
        // The gap the source rule leaves, stated so it fails loudly if someone believes it closed.
        const decision = await route({ source: "admin" });

        expect(decision.kind).toBe("ai");
    });
});

describe("what changed", () => {
    it("describes nothing without a before state", async () => {
        expect(await route({ noBefore: true })).toMatchObject({
            kind: "none",
            reason: "structural-only"
        });
    });

    it("describes nothing for an empty changeset", async () => {
        expect(await route({ changeset: [] })).toMatchObject({
            kind: "none",
            reason: "structural-only"
        });
    });

    it("describes nothing when every change is structural", async () => {
        const changeset = [change("blocks#a1", "added"), change("blocks#b2", "moved")];

        expect(await route({ changeset })).toMatchObject({
            kind: "none",
            reason: "structural-only"
        });
    });

    it("still routes when a structural change sits alongside prose", async () => {
        const changeset = [change("intro"), change("body"), change("blocks#a1", "added")];

        const decision = await route({ changeset });

        expect(decision.kind).toBe("ai");
    });
});

describe("the path cap, at its boundary", () => {
    const manyPaths = (count: number) => Array.from({ length: count }, (_, i) => change(`f${i}`));

    const wideModel = (count: number) => {
        const fields = Array.from({ length: count }, (_, i) => field({ fieldId: `f${i}` }));
        return model(fields);
    };

    const wideValues = (count: number, marker: string) => {
        const entries = Array.from({ length: count }, (_, i) => [`f${i}`, prose(marker)]);
        return Object.fromEntries(entries);
    };

    const wide = (count: number) =>
        route({
            model: wideModel(count),
            changeset: manyPaths(count),
            before: wideValues(count, "old"),
            after: wideValues(count, "new")
        });

    it("goes to a model at exactly the cap", async () => {
        const decision = await wide(CONFIG.maxPaths);

        expect(decision.kind).toBe("ai");
    });

    it("is described mechanically one past it", async () => {
        expect(await wide(CONFIG.maxPaths + 1)).toMatchObject({
            kind: "deterministic",
            reason: "too-many-paths"
        });
    });
});

describe("free-text classification", () => {
    const typed = (type: string) =>
        model([field({ fieldId: "a", type }), field({ fieldId: "b", type })]);

    it("counts long-text whatever its length", async () => {
        const decision = await route({
            model: typed("long-text"),
            changeset: [change("a"), change("b")],
            before: { a: "x", b: "y" },
            after: { a: "p", b: "q" }
        });

        expect(decision.kind).toBe("ai");
    });

    it("counts rich-text whatever its length", async () => {
        const decision = await route({
            model: typed("rich-text"),
            changeset: [change("a"), change("b")],
            before: { a: { t: "x" }, b: { t: "y" } },
            after: { a: { t: "p" }, b: { t: "q" } }
        });

        expect(decision.kind).toBe("ai");
    });

    it("describes short text fields mechanically, which is the common save", async () => {
        const decision = await route({
            before: { intro: "Spring launch", body: "/campaigns/aurora" },
            after: { intro: "Summer launch", body: "/campaigns/solstice" }
        });

        expect(decision).toMatchObject({ kind: "deterministic", reason: "too-few-text-fields" });
    });

    it("counts a text field at exactly the threshold", async () => {
        const at = "x".repeat(CONFIG.freeTextMinLength);

        const decision = await route({
            before: { intro: at, body: at },
            after: { intro: "a", body: "b" }
        });

        expect(decision.kind).toBe("ai");
    });

    it("does not count a text field one character below it", async () => {
        const below = "x".repeat(CONFIG.freeTextMinLength - 1);

        const decision = await route({
            before: { intro: below, body: below },
            after: { intro: "a", body: "b" }
        });

        expect(decision).toMatchObject({ kind: "deterministic", reason: "too-few-text-fields" });
    });

    it("measures the longer side, so deleting a paragraph counts", async () => {
        const decision = await route({
            before: { intro: prose("gone"), body: prose("also") },
            after: { intro: "", body: "" }
        });

        expect(decision.kind).toBe("ai");
    });

    it("never counts a text field with predefined values", async () => {
        // An enum wearing a text type: its value can be long without being prose.
        const enumField = (fieldId: string) =>
            field({ fieldId, predefinedValues: { enabled: true, values: [] } });

        const decision = await route({
            model: model([enumField("intro"), enumField("body")]),
            before: { intro: prose("a"), body: prose("b") },
            after: { intro: prose("c"), body: prose("d") }
        });

        expect(decision).toMatchObject({ kind: "deterministic", reason: "too-few-text-fields" });
    });

    it("never counts json, however large", async () => {
        const decision = await route({
            model: model([
                field({ fieldId: "a", type: "json" }),
                field({ fieldId: "b", type: "searchable-json" })
            ]),
            changeset: [change("a"), change("b")],
            before: { a: { v: prose("x") }, b: { v: prose("y") } },
            after: { a: { v: prose("p") }, b: { v: prose("q") } }
        });

        expect(decision).toMatchObject({ kind: "deterministic", reason: "too-few-text-fields" });
    });

    it("never counts an unknown custom type", async () => {
        // Excluded by default is the safe direction: an unknown type can't make a job fire.
        const decision = await route({
            model: model([
                field({ fieldId: "intro", type: "my-custom-field" }),
                field({ fieldId: "body", type: "my-custom-field" })
            ])
        });

        expect(decision).toMatchObject({ kind: "deterministic", reason: "too-few-text-fields" });
    });

    it("follows a path into an object field", async () => {
        const decision = await route({
            model: model([
                field({
                    fieldId: "hero",
                    type: "object",
                    settings: { fields: [field({ fieldId: "copy", type: "long-text" })] }
                }),
                field({ fieldId: "body", type: "long-text" })
            ]),
            changeset: [change("hero.copy"), change("body")],
            before: { hero: { copy: "a" }, body: "b" },
            after: { hero: { copy: "c" }, body: "d" }
        });

        expect(decision.kind).toBe("ai");
    });

    it("follows a path into a dynamic zone's templates", async () => {
        const decision = await route({
            model: model([
                field({
                    fieldId: "blocks",
                    type: "dynamicZone",
                    list: true,
                    settings: {
                        templates: [template([field({ fieldId: "copy", type: "long-text" })])]
                    }
                }),
                field({ fieldId: "body", type: "long-text" })
            ]),
            changeset: [change("blocks#b1.copy"), change("body")],
            before: { blocks: [{ _id: "b1", copy: "a" }], body: "b" },
            after: { blocks: [{ _id: "b1", copy: "c" }], body: "d" }
        });

        expect(decision.kind).toBe("ai");
    });

    it("does not count one prose field in a quiet save", async () => {
        const decision = await route({
            before: { intro: prose("old"), body: "short" },
            after: { intro: prose("new"), body: "shorter" }
        });

        expect(decision).toMatchObject({ kind: "deterministic", reason: "too-few-text-fields" });
    });
});

describe("one prose field amid a busy save", () => {
    // A body rewritten while several headings were retouched is what a sentence captures and a
    // list of field names doesn't.
    const busyModel = model([
        field({ fieldId: "copy", type: "long-text" }),
        field({ fieldId: "h1" }),
        field({ fieldId: "h2" }),
        field({ fieldId: "h3" })
    ]);

    const busy = (pathCount: number) => {
        const changeset = [change("copy"), change("h1"), change("h2"), change("h3")];

        return route({
            model: busyModel,
            changeset: changeset.slice(0, pathCount),
            before: { copy: prose("old"), h1: "A", h2: "B", h3: "C" },
            after: { copy: prose("new"), h1: "D", h2: "E", h3: "F" }
        });
    };

    it("goes to a model at the total-path threshold", async () => {
        const decision = await busy(CONFIG.singleFreeTextMinPaths);

        expect(decision.kind).toBe("ai");
    });

    it("is described mechanically one below it", async () => {
        expect(await busy(CONFIG.singleFreeTextMinPaths - 1)).toMatchObject({
            kind: "deterministic",
            reason: "too-few-text-fields"
        });
    });

    it("still needs one prose field, however busy the save", async () => {
        const decision = await route({
            model: model(["a", "b", "c", "d"].map(fieldId => field({ fieldId }))),
            changeset: [change("a"), change("b"), change("c"), change("d")],
            before: { a: "1", b: "2", c: "3", d: "4" },
            after: { a: "5", b: "6", c: "7", d: "8" }
        });

        expect(decision).toMatchObject({ kind: "deterministic", reason: "too-few-text-fields" });
    });
});

describe("the value ceiling", () => {
    const huge = "x".repeat(60 * 1024);

    it("keeps an oversized bundle from the model, and still describes the save", async () => {
        // The ceiling bounds what is stored on a record and sent to a provider, not whether the
        // change can be described: the mechanical summary characterises what it can't quote.
        const decision = await route({
            before: { intro: huge, body: huge },
            after: { intro: `${huge}!`, body: `${huge}!` }
        });

        expect(decision).toMatchObject({ kind: "deterministic", reason: "values-too-large" });
        expect(decision.values.entries).toHaveLength(2);
    });
});

describe("the switches", () => {
    const off = { ...CONFIG, enabled: false };

    it("keeps content from a model when summaries are off, and still describes the save", async () => {
        // The switch means "don't send my content to a model", not "don't describe my changes".
        expect(await route({ config: off })).toMatchObject({
            kind: "deterministic",
            reason: "disabled"
        });
    });

    it("describes the save mechanically when no model is configured", async () => {
        expect(await route({ aiAvailable: false })).toMatchObject({
            kind: "deterministic",
            reason: "ai-unavailable"
        });
    });

    it("describes nothing for a machine write, whatever the switch says", async () => {
        const decision = await route({
            config: off,
            source: "api-key",
            aiAvailable: false,
            changeset: []
        });

        expect(decision).toMatchObject({ kind: "none", reason: "not-interactive" });
    });
});

describe("asking whether a model is reachable", () => {
    // Finding out reads settings and decrypts keys, so the saves settled before the question don't pay for it.
    const asked = () => vi.fn(async () => true);

    it("does not ask for a machine write", async () => {
        const isAiAvailable = asked();

        await route({ source: "api-key", isAiAvailable });

        expect(isAiAvailable).not.toHaveBeenCalled();
    });

    it("does not ask for a structural save", async () => {
        const isAiAvailable = asked();

        await route({ noBefore: true, isAiAvailable });

        expect(isAiAvailable).not.toHaveBeenCalled();
    });

    it("does not ask when summaries are off", async () => {
        const isAiAvailable = asked();
        const config = { ...CONFIG, enabled: false };

        await route({ config, isAiAvailable });

        expect(isAiAvailable).not.toHaveBeenCalled();
    });

    it("does not ask for a save of short text fields, the common save", async () => {
        const isAiAvailable = asked();

        await route({
            before: { intro: "Spring launch", body: "/campaigns/aurora" },
            after: { intro: "Summer launch", body: "/campaigns/solstice" },
            isAiAvailable
        });

        expect(isAiAvailable).not.toHaveBeenCalled();
    });

    it("does not ask for a save with too many paths", async () => {
        const isAiAvailable = asked();
        const count = CONFIG.maxPaths + 1;
        const fieldIds = Array.from({ length: count }, (_, i) => `f${i}`);
        const fields = fieldIds.map(fieldId => field({ fieldId }));
        const before = Object.fromEntries(fieldIds.map(fieldId => [fieldId, "old"]));
        const after = Object.fromEntries(fieldIds.map(fieldId => [fieldId, "new"]));
        const changeset = fieldIds.map(fieldId => change(fieldId));

        await route({ model: model(fields), changeset, before, after, isAiAvailable });

        expect(isAiAvailable).not.toHaveBeenCalled();
    });

    it("does not ask for an oversized bundle", async () => {
        const isAiAvailable = asked();
        const huge = "x".repeat(60 * 1024);

        await route({
            before: { intro: huge, body: huge },
            after: { intro: `${huge}!`, body: `${huge}!` },
            isAiAvailable
        });

        expect(isAiAvailable).not.toHaveBeenCalled();
    });

    it("keeps a cheap check's reason when no model is configured", async () => {
        const decision = await route({
            before: { intro: "Spring launch", body: "/campaigns/aurora" },
            after: { intro: "Summer launch", body: "/campaigns/solstice" },
            aiAvailable: false
        });

        expect(decision).toMatchObject({ kind: "deterministic", reason: "too-few-text-fields" });
    });

    it("asks once when the save could go to a model", async () => {
        const isAiAvailable = asked();

        await route({ isAiAvailable });

        expect(isAiAvailable).toHaveBeenCalledTimes(1);
    });
});
