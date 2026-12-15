import { describe, it, expect } from "vitest";
import {
    DEFAULT_TEMPORARY_PASSWORD_VALIDITY_DAYS,
    getTemporaryPasswordValidityDays
} from "~/pulumi/apps/core/cognitoTemporaryPasswordValidityDays.js";

describe("getTemporaryPasswordValidityDays", () => {
    it("should keep 7 days when <Cognito/> doesn't set a value", () => {
        expect(DEFAULT_TEMPORARY_PASSWORD_VALIDITY_DAYS).toBe(7);
        expect(getTemporaryPasswordValidityDays(undefined)).toBe(7);
        expect(getTemporaryPasswordValidityDays("")).toBe(7);
    });

    it("should use the value set on <Cognito/>", () => {
        expect(getTemporaryPasswordValidityDays("30")).toBe(30);
    });

    it("should accept the bounds Cognito allows", () => {
        expect(getTemporaryPasswordValidityDays("0")).toBe(0);
        expect(getTemporaryPasswordValidityDays("365")).toBe(365);
    });

    it.each(["-1", "366", "7.5", "thirty"])("should refuse %s instead of deploying it", value => {
        expect(() => getTemporaryPasswordValidityDays(value)).toThrow(/from 0 to 365/);
    });
});
