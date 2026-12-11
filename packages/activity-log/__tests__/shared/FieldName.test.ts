import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { FieldName } from "~/shared/FieldName.js";

const name = (fieldId: string): string => FieldName.fromFieldId(fieldId).toString();

describe("FieldName", () => {
    it("splits camel case and capitalises the first word", () => {
        expect(name("heroHeadline")).toBe("Hero headline");
    });

    it("capitalises a single word", () => {
        expect(name("title")).toBe("Title");
    });

    it("splits snake case and kebab case", () => {
        expect(name("hero_headline")).toBe("Hero headline");
        expect(name("hero-headline")).toBe("Hero headline");
    });

    it("leaves an empty id empty", () => {
        expect(name("")).toBe("");
    });
});
