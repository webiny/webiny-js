import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Container } from "@webiny/di";
import type { CmsModel } from "~/types";
import type { CmsModelField } from "~/types";
import type { CmsModelFieldValidation } from "~/types";
import { ValidationFeature } from "~/features/validation/index.js";
import { CmsModelFieldValidatorRegistry } from "~/features/validation/index.js";

const createValidator = (args: Record<string, any>): CmsModelFieldValidation => {
    return {
        name: "test-validator",
        message: "test validation message",
        settings: {
            ...args
        }
    };
};

describe("time validators", () => {
    const context: any = {};
    const container = new Container();
    ValidationFeature.register(container);
    const registry = container.resolve(CmsModelFieldValidatorRegistry);
    const gteImpl = registry.get("timeGte")!;
    const lteImpl = registry.get("timeLte")!;

    const gteValidationCorrectValues = [
        ["11:22:33", "11:22:33"],
        ["11:22:34", "11:22:33"],
        ["11:23:33", "11:22:33"],
        ["12:22:33", "11:22:33"],
        ["11:22", "11:21:59"],
        ["11:22:33", "11:22"],
        ["11:23", "11:22"]
    ];

    it.each(gteValidationCorrectValues)(
        "should pass gte validation - %s - %s",
        async (value, gteValue) => {
            const validator = createValidator({
                value: gteValue
            });

            const result = await gteImpl.validate({
                value,
                validator,
                context,
                field: {} as CmsModelField,
                model: {} as CmsModel
            });
            expect(result).toEqual(true);
        }
    );

    const gteValidationIncorrectValues = [
        ["11:22:33", "11:22:34"],
        ["11:22:33", "11:23:33"],
        ["11:22:33", "12:22:33"],
        ["11:22", "11:22:33"],
        ["11:22", "11:22:01"]
    ];

    it.each(gteValidationIncorrectValues)(
        "should not pass gte validation - %s - %s",
        async (value, gteValue) => {
            const validator = createValidator({
                value: gteValue
            });

            const result = await gteImpl.validate({
                value,
                validator,
                context,
                field: {} as CmsModelField,
                model: {} as CmsModel
            });
            expect(result).toEqual(false);
        }
    );

    const lteValidationCorrectValues = [
        ["11:22:33", "11:22:33"],
        ["11:22:33", "11:22:34"],
        ["11:22:33", "11:23:33"],
        ["11:22:33", "12:22:33"],
        ["11:21:59", "12:22"],
        ["11:22:33", "12:23"]
    ];

    it.each(lteValidationCorrectValues)(
        "name should pass lte validation - %s - %s",
        async (value, lteValue) => {
            const validator = createValidator({
                value: lteValue
            });

            const result = await lteImpl.validate({
                value,
                validator,
                context,
                field: {} as CmsModelField,
                model: {} as CmsModel
            });
            expect(result).toEqual(true);
        }
    );

    const lteValidationIncorrectValues = [
        ["11:22:33", "11:22:32"],
        ["11:22:33", "11:21:33"],
        ["11:22:33", "11:22"],
        ["11:23", "11:22:33"]
    ];

    it.each(lteValidationIncorrectValues)(
        "name should not pass lte validation - %s - %s",
        async (value, lteValue) => {
            const validator = createValidator({
                value: lteValue
            });

            const result = await lteImpl.validate({
                value,
                validator,
                context,
                field: {} as CmsModelField,
                model: {} as CmsModel
            });
            expect(result).toEqual(false);
        }
    );

    const rangeValidationCorrectValues = [
        ["11:22:33", "10:00:00", "22:00:00"],
        ["10:00:00", "10:00:00", "22:00:00"],
        ["22:00:00", "10:00:00", "22:00:00"]
    ];

    const validate = async ({ value, lteValidator, gteValidator }: any) => {
        const lteValid = await lteImpl.validate({
            value,
            validator: lteValidator,
            context,
            field: {} as CmsModelField,
            model: {} as CmsModel
        });
        const gteValid = await gteImpl.validate({
            value,
            validator: gteValidator,
            context,
            field: {} as CmsModelField,
            model: {} as CmsModel
        });
        return lteValid && gteValid;
    };

    it.each(rangeValidationCorrectValues)(
        "time should pass validation for being in given range - %s - %s - %s",
        async (value, gte, lte) => {
            const lteValidator = createValidator({
                value: lte
            });
            const gteValidator = createValidator({
                value: gte
            });

            const result = await validate({
                value,
                lteValidator,
                gteValidator
            });

            expect(result).toEqual(true);
        }
    );
    const rangeValidationIncorrectValues = [
        ["11:22:33", "12:00:00", "22:00:00"],
        ["22:00:00", "10:00:00", "21:00:00"]
    ];

    it.each(rangeValidationIncorrectValues)(
        "time should not pass validation because it is not in range - %s - %s - %s",
        async (value, gte, lte) => {
            const lteValidator = createValidator({
                value: lte
            });
            const gteValidator = createValidator({
                value: gte
            });

            const result = await validate({
                value,
                lteValidator,
                gteValidator
            });

            expect(result).toEqual(false);
        }
    );
});
