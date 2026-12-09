import { describe, it, expect } from "vitest";
import { z } from "zod";
import { temporaryPasswordValidityDaysSchema } from "~/temporaryPasswordValidityDaysSchema.js";

// The shape `<Cognito/>` uses for this prop.
const schema = z.object({ temporaryPasswordValidityDays: temporaryPasswordValidityDaysSchema });

describe("<Cognito/> temporaryPasswordValidityDays", () => {
    it("should leave the value unset when the prop isn't given", () => {
        const result = schema.safeParse({});
        expect(result.success).toBe(true);
        expect(result.data?.temporaryPasswordValidityDays).toBeUndefined();
    });

    it.each([0, 30, 365])("should accept %s days", days => {
        const result = schema.safeParse({ temporaryPasswordValidityDays: days });
        expect(result.success).toBe(true);
        expect(result.data?.temporaryPasswordValidityDays).toBe(days);
    });

    it.each([-1, 366, 7.5, "30"])("should refuse %s", days => {
        const result = schema.safeParse({ temporaryPasswordValidityDays: days });
        expect(result.success).toBe(false);
    });
});
