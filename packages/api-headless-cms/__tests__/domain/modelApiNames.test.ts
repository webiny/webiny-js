import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { ModelApiNames } from "~/domain/contentModel/ModelApiNames.js";
import { validatePluralApiName } from "~/domain/contentModel/validation/pluralApiName.js";
import { validateSingularApiName } from "~/domain/contentModel/validation/singularApiName.js";

const names = (singularApiName: string, pluralApiName: string) => {
    return ModelApiNames.from({ singularApiName, pluralApiName });
};

describe("ModelApiNames", () => {
    it.each([
        ["the same singular name", names("Zebra", "Herd"), ["singularApiName"]],
        ["the same plural name", names("Horse", "Zebras"), ["pluralApiName"]],
        ["its plural name as the singular one", names("Zebras", "Herd"), ["pluralApiName"]],
        ["both names", names("Zebra", "Zebras"), ["singularApiName", "pluralApiName"]],
        ["other names", names("Horse", "Horses"), []]
    ])("finds the names that another model has: %s", (_, other, taken) => {
        const others = [names("Yak", "Yaks"), other];
        expect(names("Zebra", "Zebras").listTaken(others)).toEqual(taken);
    });

    it("doesn't take a missing name for a shared one", () => {
        expect(names("", "").toList()).toEqual([]);
        expect(names("", "Zebras").listTaken([names("", "Yaks")])).toEqual([]);
    });

    it("finds the field that has a name", () => {
        const zebra = names("Zebra", "Zebras");
        expect(zebra.findField("Zebra")).toBe("singularApiName");
        expect(zebra.findField("Zebras")).toBe("pluralApiName");
        expect(zebra.findField("Yak")).toBeNull();
        expect(names("", "").findField("")).toBeNull();
    });

    it.each([
        ["Zebra", "MODEL_SINGULAR_API_NAME_EXISTS", "singularApiName"],
        ["Zebras", "MODEL_PLURAL_API_NAME_EXISTS", "pluralApiName"]
    ])("refuses to save a model with a name that another one has: %s", (name, code, field) => {
        const existingModel = { singularApiName: "Zebra", pluralApiName: "Zebras" };
        const error = expect.objectContaining({
            code,
            message: `Content model with ${field} "${name}" already exists.`,
            data: { input: name }
        });
        const singular = { singularApiName: name, pluralApiName: "Herd" };
        const plural = { singularApiName: "Horse", pluralApiName: name };
        expect(() => validateSingularApiName({ existingModel, model: singular })).toThrow(error);
        expect(() => validatePluralApiName({ existingModel, model: singular })).not.toThrow();
        expect(() => validatePluralApiName({ existingModel, model: plural })).toThrow(error);
        expect(() => validateSingularApiName({ existingModel, model: plural })).not.toThrow();
    });
});
