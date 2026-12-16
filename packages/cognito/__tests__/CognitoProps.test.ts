import { describe, it, expectTypeOf } from "vitest";
import type React from "react";
import type { Cognito } from "~/Cognito.js";

// The props a project passes to `<Cognito/>` in its `webiny.config.tsx`.
type CognitoProps = React.ComponentProps<typeof Cognito>;

// These are checked by the type-checker, not at runtime.
describe("<Cognito/> props", () => {
    it("should accept no props at all", () => {
        expectTypeOf({}).toExtend<CognitoProps>();
    });

    it("should accept mfa", () => {
        expectTypeOf<{ mfa: true }>().toExtend<CognitoProps>();
        expectTypeOf<{ mfa: false }>().toExtend<CognitoProps>();
    });

    it("should keep mfa optional and boolean", () => {
        expectTypeOf<CognitoProps["mfa"]>().toEqualTypeOf<boolean | undefined>();
    });
});
