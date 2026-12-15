import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { DeterministicSummary } from "~/api/domain/DeterministicSummary.js";
import { SummaryValues } from "~/api/domain/SummaryValues.js";
import type { SummaryValueEntry } from "~/api/domain/types.js";
import { DEFAULT_ACTIVITY_SUMMARY_CONFIG } from "~/api/features/summariseActivity/DefaultActivitySummaryConfig.js";

/*
 * The mechanical summary, which most saves get. Whatever it says is stored verbatim and kept as
 * long as the record, so it has to be exactly right.
 */

const options = DEFAULT_ACTIVITY_SUMMARY_CONFIG;

const entry = (
    label: string,
    before: unknown,
    after: unknown,
    path?: string
): SummaryValueEntry => {
    return { path: path ?? label.toLowerCase().replace(/\s/g, ""), label, before, after };
};

const render = (...entries: SummaryValueEntry[]): string => {
    const values = SummaryValues.from(entries);
    return DeterministicSummary.of(values, options).toString();
};

const long = (marker: string, times: number) => `${marker} `.repeat(times);

describe("quoting short values", () => {
    it("says what a field was and what it became", () => {
        expect(render(entry("Tier", "Starter", "Essential"))).toBe(
            "Changed Tier from “Starter” to “Essential”."
        );
    });

    it("reads a boolean as an editor would say it", () => {
        expect(render(entry("On sale", true, false))).toBe("Changed On sale from Yes to No.");
    });

    it("quotes a number bare", () => {
        expect(render(entry("Price", 19, 24))).toBe("Changed Price from 19 to 24.");
    });

    it("flattens a value that spans lines, so it does not break the row", () => {
        expect(render(entry("Strapline", "one\n  two", "three\nfour"))).toBe(
            "Changed Strapline from “one two” to “three four”."
        );
    });

    it("names a nested field the way the rest of the feature does", () => {
        expect(render(entry("Heading", "Old", "New", "hero.heading"))).toBe(
            "Changed Hero › Heading from “Old” to “New”."
        );
    });
});

describe("values too long to quote", () => {
    it("characterises rather than reproducing", () => {
        const summary = render(entry("Body", long("old", 40), long("new", 40)));

        expect(summary).toBe("Rewrote Body.");
        expect(summary).not.toContain("old");
    });

    it("says a value grew", () => {
        expect(render(entry("Body", long("short", 20), long("longer", 60)))).toBe("Expanded Body.");
    });

    it("says a value shrank", () => {
        expect(render(entry("Body", long("long", 60), long("cut", 20)))).toBe("Shortened Body.");
    });

    it("quotes at the threshold and characterises one character past it", () => {
        const at = "x".repeat(options.quotedValueMaxLength);
        const over = "x".repeat(options.quotedValueMaxLength + 1);

        expect(render(entry("Note", "y", at))).toContain(at);
        expect(render(entry("Note", "y", over))).not.toContain(over);
    });

    it("never quotes an object, however small", () => {
        const summary = render(entry("Link", { url: "a" }, { url: "b" }));

        expect(summary).not.toContain("url");
        expect(summary).toContain("Link");
    });
});

describe("appearing and disappearing", () => {
    it("says a field was set, with its value when it is short", () => {
        expect(render(entry("Subtitle", "", "A new subtitle"))).toBe(
            "Set Subtitle to “A new subtitle”."
        );
    });

    it("says a field was filled in without quoting a long one", () => {
        expect(render(entry("Body", "", "x".repeat(500)))).toBe("Filled in Body.");
    });

    it("says a field was cleared", () => {
        expect(render(entry("Subtitle", "Was here", ""))).toBe("Cleared Subtitle.");
    });

    it("treats an absent value as absent, not as the string undefined", () => {
        expect(render(entry("Subtitle", undefined, "Now set"))).toBe("Set Subtitle to “Now set”.");
        expect(render(entry("Subtitle", "Was set", undefined))).toBe("Cleared Subtitle.");
    });
});

describe("several fields at once", () => {
    it("says a repeated verb once", () => {
        expect(render(entry("Name", "Widget", "Gadget"), entry("On sale", true, false))).toBe(
            "Changed Name from “Widget” to “Gadget” and On sale from Yes to No."
        );
    });

    it("keeps distinct verbs", () => {
        expect(render(entry("Name", "Widget", "Gadget"), entry("Body", "", "x".repeat(500)))).toBe(
            "Changed Name from “Widget” to “Gadget” and filled in Body."
        );
    });

    it("counts the fields it does not name", () => {
        const many = Array.from({ length: 6 }, (_, i) => entry(`Field ${i}`, `a${i}`, `b${i}`));

        expect(render(...many)).toBe(
            "Changed Field 0 from “a0” to “b0”, Field 1 from “a1” to “b1”, " +
                "Field 2 from “a2” to “b2” and touched 3 other fields."
        );
    });

    it("names the count in the singular when only one is left over", () => {
        const four = Array.from({ length: 4 }, (_, i) => entry(`Field ${i}`, `a${i}`, `b${i}`));

        expect(render(...four)).toContain("touched 1 other field.");
    });

    it("does not let the count merge into the run above it", () => {
        const many = Array.from({ length: 6 }, (_, i) => entry(`Field ${i}`, `a${i}`, `b${i}`));

        expect(render(...many)).not.toMatch(/and 3 other fields/);
    });
});

describe("nothing to say", () => {
    it("says nothing when no value actually moved", () => {
        const values = SummaryValues.from([entry("Title", "Same", "Same")]);

        const settled = DeterministicSummary.of(values, options).settling("too-few-text-fields");

        expect(settled).toEqual({ reason: "too-few-text-fields" });
    });

    it("says nothing for an empty bundle", () => {
        expect(render()).toBe("");
    });
});

describe("what a record stores", () => {
    it("stores the sentence as a deterministic summary, with the reason no model wrote it", () => {
        const values = SummaryValues.from([entry("Title", "Spring", "Summer")]);
        const summary = DeterministicSummary.of(values, options);

        expect(summary.settling("too-few-text-fields")).toEqual({
            summary: summary.toString(),
            kind: "deterministic",
            reason: "too-few-text-fields"
        });
    });
});

describe("where a value ends", () => {
    it("marks the boundary of a value that reads like a sentence", () => {
        const before = "Now I like the new description";
        const after = "Now I like the new description, it is really great.";

        expect(render(entry("Description", before, after))).toBe(
            `Changed Description from “${before}” to “${after}”.`
        );
    });

    it("straightens a delimiter inside a value rather than dropping it", () => {
        expect(render(entry("Title", "plain", "the “best” one"))).toBe(
            'Changed Title from “plain” to “the "best" one”.'
        );
    });
});
