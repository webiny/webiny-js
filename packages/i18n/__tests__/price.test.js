import { describe } from "vitest";
import { test } from "vitest";
import { expect } from "vitest";
import i18n from "~/index";

describe("price test", () => {
    test("should output price with no formatting set", () => {
        expect(i18n.price(12)).toEqual("12.00");
    });

    test("should output price with formatting set", () => {
        i18n.defaultFormats.price.symbol = "$";
        expect(i18n.price(12)).toEqual("$12.00");
    });

    test("should output price with inline custom formatting set", () => {
        i18n.defaultFormats.price.symbol = "$";
        expect(i18n.price(12, { format: "{amount}{symbol}" })).toEqual("12.00$");
    });
});
