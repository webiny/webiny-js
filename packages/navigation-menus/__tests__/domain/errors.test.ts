import { describe, it, expect } from "vitest";
import { z } from "zod";
import {
    NavigationMenuNotFoundError,
    NavigationMenuNotAuthorizedError,
    NavigationMenuValidationError,
    NavigationMenuPersistenceError,
    NavigationMenuSlugTakenError,
    NavigationMenuStaleError,
    NavigationMenuPublishedRevisionDeleteError,
    NavigationMenuHasCopiesError,
    NavigationMenuSlugLockedError
} from "~/api/domain/errors.js";

describe("navigation menu errors", () => {
    it("exposes the exact error codes", () => {
        expect(new NavigationMenuNotFoundError("a").code).toBe("NAVIGATION_MENU_NOT_FOUND");
        expect(new NavigationMenuNotAuthorizedError().code).toBe("NAVIGATION_MENU_NOT_AUTHORIZED");
        expect(new NavigationMenuValidationError("x").code).toBe(
            "NAVIGATION_MENU_VALIDATION_ERROR"
        );
        expect(NavigationMenuPersistenceError.from(new Error("x")).code).toBe(
            "NAVIGATION_MENU_PERSISTENCE_ERROR"
        );
        expect(new NavigationMenuSlugTakenError("s").code).toBe("NAVIGATION_MENU_SLUG_TAKEN");
        expect(new NavigationMenuStaleError("sync").code).toBe("NAVIGATION_MENU_STALE");
        expect(new NavigationMenuPublishedRevisionDeleteError("a").code).toBe(
            "NAVIGATION_MENU_PUBLISHED_REVISION_DELETE"
        );
        expect(new NavigationMenuHasCopiesError("a", ["b"]).code).toBe(
            "NAVIGATION_MENU_HAS_COPIES"
        );
        expect(new NavigationMenuSlugLockedError("g").code).toBe("NAVIGATION_MENU_SLUG_LOCKED");
    });

    it("builds validation issues from a ZodError", () => {
        const result = z.object({ a: z.object({ b: z.string() }) }).safeParse({ a: { b: 1 } });
        if (result.success) {
            throw new Error("Expected failure");
        }
        const error = new NavigationMenuValidationError(result.error);
        expect(error.data.issues[0].path).toBe("a.b");
    });

    it("builds validation issues from a string and an array", () => {
        expect(new NavigationMenuValidationError("bad").data.issues).toEqual([
            { path: "", code: "invalid", message: "bad" }
        ]);
        const issues = [{ path: "x", nodeId: "n", code: "c", message: "m" }];
        expect(new NavigationMenuValidationError(issues).data.issues).toEqual(issues);
    });

    it("carries data on stale and has-copies errors", () => {
        expect(new NavigationMenuStaleError("sync").data.cause).toBe("sync");
        expect(new NavigationMenuHasCopiesError("a", ["b", "c"]).data.copyIds).toEqual(["b", "c"]);
    });
});
