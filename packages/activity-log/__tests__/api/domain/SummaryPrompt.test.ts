import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { GeneratedSummary } from "~/api/domain/GeneratedSummary.js";
import { SummaryPrompt } from "~/api/domain/SummaryPrompt.js";
import { SummaryValues } from "~/api/domain/SummaryValues.js";

describe("the prompt", () => {
    const prompt = (before: unknown, after: unknown, path = "hero.heading") => {
        const values = SummaryValues.from([{ path, label: "Heading", before, after }]);
        return SummaryPrompt.for(values).toString();
    };

    it("names a field the way the timeline does, not by its path", () => {
        // A model handed `hero.heading` writes about `hero.heading`.
        expect(prompt("Old", "New")).toBe(
            "CHANGED FIELDS\n\nField: Hero › Heading\nBefore: Old\nAfter: New"
        );
    });

    it("says an absent value is empty", () => {
        expect(prompt(undefined, "New")).toContain("Before: (empty)");
    });

    it("serialises a structured value", () => {
        expect(prompt({ a: 1 }, "x")).toContain('Before: {"a":1}');
    });

    it("cuts a long value, and says it did", () => {
        // A model handed a fragment without a marker describes it as the whole change.
        const text = prompt("a".repeat(SummaryPrompt.MAX_VALUE_CHARS + 500), "b");

        expect(text).toContain("(truncated, 2500 characters in total)");
        expect(text).not.toContain("a".repeat(SummaryPrompt.MAX_VALUE_CHARS + 1));
    });

    it("sends a value at the limit whole", () => {
        const text = prompt("a".repeat(SummaryPrompt.MAX_VALUE_CHARS), "b");

        expect(text).not.toContain("truncated");
    });
});

describe("what a model returned", () => {
    // 600 written out, so the limit is pinned by a test and not free to drift with the constant.
    const MAX = 600;

    it("accepts a response of exactly the maximum length", () => {
        expect(GeneratedSummary.from("x".repeat(MAX)).isUsable()).toBe(true);
    });

    it("refuses one character more, rather than cutting it", () => {
        expect(GeneratedSummary.from("x".repeat(MAX + 1)).isUsable()).toBe(false);
    });

    it("measures the trimmed text, so padding does not cost a summary", () => {
        const generated = GeneratedSummary.from(`\n\n${"x".repeat(MAX)}  \n`);

        expect(generated.isUsable()).toBe(true);
        expect(generated.toString()).toBe("x".repeat(MAX));
    });

    it("refuses an empty or missing response", () => {
        expect(GeneratedSummary.from("   ").isUsable()).toBe(false);
        expect(GeneratedSummary.from(undefined).isUsable()).toBe(false);
    });
});
