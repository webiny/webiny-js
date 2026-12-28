import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { SettingPlaceholder } from "~/admin/domain/settings/SettingPlaceholder.js";
import { QuickPlaceholders } from "./QuickPlaceholders.js";

interface IPlaceholderOptions {
    kind?: string;
    uniquePerEntry?: boolean;
}

const placeholder = (key: string, options: IPlaceholderOptions = {}): SettingPlaceholder => ({
    key,
    label: key,
    kind: options.kind ?? "text",
    uniquePerEntry: options.uniquePerEntry ?? false,
    warning: null
});

const keys = (placeholders: SettingPlaceholder[]): string[] =>
    QuickPlaceholders.from(placeholders).map(item => item.key);

describe("QuickPlaceholders", () => {
    it("puts the slug, the entry ID and the first published date first, then API order", () => {
        const list = [
            placeholder("entry.values.title"),
            placeholder("language"),
            placeholder("entry.firstPublishedOn", { kind: "date" }),
            placeholder("entry.entryId", { uniquePerEntry: true }),
            placeholder("entry.values.slug"),
            placeholder("model.modelId"),
            placeholder("entry.values.code")
        ];
        expect(keys(list)).toEqual([
            "entry.values.slug",
            "entry.entryId",
            "entry.firstPublishedOn",
            "entry.values.title",
            "language"
        ]);
    });

    it("counts a unique text placeholder with the slugs", () => {
        const list = [
            placeholder("entry.values.title"),
            placeholder("entry.values.code", { uniquePerEntry: true }),
            placeholder("entry.entryId", { uniquePerEntry: true })
        ];
        expect(keys(list)).toEqual(["entry.values.code", "entry.entryId", "entry.values.title"]);
    });

    it("keeps unique system keys like entry.id in the API-order tail", () => {
        const list = [
            placeholder("entry.id", { uniquePerEntry: true }),
            placeholder("entry.values.slug"),
            placeholder("entry.entryId", { uniquePerEntry: true }),
            placeholder("entry.firstPublishedOn", { kind: "date" }),
            placeholder("modelId")
        ];
        expect(keys(list)).toEqual([
            "entry.values.slug",
            "entry.entryId",
            "entry.firstPublishedOn",
            "entry.id",
            "modelId"
        ]);
    });

    it("puts the .slug entry values before other unique entry values", () => {
        const list = [
            placeholder("entry.values.code", { uniquePerEntry: true }),
            placeholder("entry.values.slug")
        ];
        expect(keys(list)).toEqual(["entry.values.slug", "entry.values.code"]);
    });

    it("offers no first published date that is not in the list", () => {
        const list = [placeholder("entry.values.slug"), placeholder("entry.values.title")];
        expect(keys(list)).toEqual(["entry.values.slug", "entry.values.title"]);
    });

    it("keeps the API order without known keys, five at most", () => {
        const list = ["a", "b", "c", "d", "e", "f"].map(key => placeholder(key));
        expect(keys(list)).toEqual(["a", "b", "c", "d", "e"]);
    });
});
