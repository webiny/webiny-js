import React from "react";
import { describe, expect, expectTypeOf, it } from "vitest";
import { Cognito } from "~/Cognito.js";

/*
 * Type test: `yarn check:test:types -p cognito` type-checks it. `mfa` has a `.default(false)`, so
 * the JSX prop is optional.
 */
describe("Cognito props", () => {
    it("can be used without props", () => {
        const element = <Cognito />;
        expect(element.type).toBe(Cognito);

        expectTypeOf<React.ComponentProps<typeof Cognito>["mfa"]>().toEqualTypeOf<
            boolean | undefined
        >();
    });
});
