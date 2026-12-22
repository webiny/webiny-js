import React from "react";
import { describe, expect, expectTypeOf, it } from "vitest";
import { Cognito } from "~/Cognito.js";

/*
 * Checked by `tsc` through the package's tsconfig, which includes `__tests__`. At runtime,
 * `expectTypeOf` checks nothing.
 */
describe("<Cognito /> props", () => {
    it("needs no props: mfa has a default, so it's optional", () => {
        expectTypeOf<React.ComponentProps<typeof Cognito>["mfa"]>().toEqualTypeOf<
            boolean | undefined
        >();

        const element = <Cognito />;

        expect(element.type).toBe(Cognito);
    });
});
