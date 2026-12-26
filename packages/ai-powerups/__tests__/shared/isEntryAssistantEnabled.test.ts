import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { isEntryAssistantEnabled } from "~/shared/isEntryAssistantEnabled.js";

describe("isEntryAssistantEnabled", () => {
    it("is enabled for a model without tags", () => {
        expect(isEntryAssistantEnabled({ tags: [] })).toBe(true);
    });

    it("is disabled for a model tagged $aiAssistant:false", () => {
        expect(isEntryAssistantEnabled({ tags: ["$hidden:true", "$aiAssistant:false"] })).toBe(
            false
        );
    });
});
