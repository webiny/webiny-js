import { FieldPath } from "~/shared/FieldPath.js";
import { SummaryValue } from "./SummaryValue.js";
import type { SummaryValues } from "./SummaryValues.js";

/**
 * The user half of a summary request: the changed fields, named the way the timeline names them,
 * with their before and after values.
 *
 * A model handed `pageBody.testimonials#a1b2c3.heading` writes about path expressions, so fields
 * are named `Page body › Testimonials › Heading`.
 */
export class SummaryPrompt {
    /**
     * How much of one value reaches the model. The model is told to characterise long values, not
     * quote them, so there's no reason to pay to send all of one. It also bounds one enormous
     * field's share of the request, which the bundle ceiling doesn't.
     */
    static readonly MAX_VALUE_CHARS = 2000;

    private constructor(private readonly text: string) {}

    static for(values: SummaryValues): SummaryPrompt {
        const fields = values.entries.map(entry => {
            const path = FieldPath.parse(entry.path);
            const before = SummaryPrompt.render(entry.before);
            const after = SummaryPrompt.render(entry.after);

            return [
                `Field: ${path.toReadable(entry.label)}`,
                `Before: ${before}`,
                `After: ${after}`
            ].join("\n");
        });

        return new SummaryPrompt(`CHANGED FIELDS\n\n${fields.join("\n\n")}`);
    }

    toString(): string {
        return this.text;
    }

    /**
     * One value, cut at the limit with the cut stated. A model handed a value cut off mid-sentence
     * without a marker would describe the fragment as though it were the whole change.
     */
    private static render(value: unknown): string {
        const text = SummaryValue.from(value).toText();

        if (text.length <= SummaryPrompt.MAX_VALUE_CHARS) {
            return text;
        }

        const kept = text.slice(0, SummaryPrompt.MAX_VALUE_CHARS);
        return `${kept}… (truncated, ${text.length} characters in total)`;
    }
}
