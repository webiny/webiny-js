import { describe } from "vitest";
import { test } from "vitest";
import { expect } from "vitest";
import { validation } from "../src";
import { ValidationError } from "../src";

validation.setValidator("gender", value => {
    if (!value) {
        return;
    }
    value = value + "";

    if (["male", "female"].includes(value)) {
        return;
    }
    throw new ValidationError('Value needs to be "male" or "female".');
});

describe("gt test", () => {
    test("should not get triggered if an empty value was set", async () => {
        await expect(validation.validate("", "gender")).resolves.toBe(true);
    });

    test('should return newly registered "gender" validator', () => {
        expect(validation.getValidator("gender")).toBeInstanceOf(Function);
    });

    test("should fail - invalid gender set", async () => {
        await expect(validation.validate("none", "gender")).rejects.toThrow(ValidationError);
    });

    test("should pass - valid gender set", async () => {
        await expect(validation.validate("female", "gender")).resolves.toBe(true);
    });
});
