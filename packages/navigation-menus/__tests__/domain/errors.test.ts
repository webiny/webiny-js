import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { z } from "zod";
import { NavigationMenuNotFoundError } from "~/api/domain/errors.js";
import { NavigationMenuNotAuthorizedError } from "~/api/domain/errors.js";
import { NavigationMenuValidationError } from "~/api/domain/errors.js";
import { NavigationMenuPersistenceError } from "~/api/domain/errors.js";
import { NavigationMenuSlugTakenError } from "~/api/domain/errors.js";
import { NavigationMenuStaleError } from "~/api/domain/errors.js";
import { NavigationMenuPublishedRevisionDeleteError } from "~/api/domain/errors.js";
import { NavigationMenuHasCopiesError } from "~/api/domain/errors.js";
import { NavigationMenuSlugLockedError } from "~/api/domain/errors.js";

describe("navigation menu errors", () => {
    it("exposes the exact error codes", () => {
        expect(new NavigationMenuNotFoundError("a").code).toBe("NavigationMenus/Menu/NotFound");
        expect(new NavigationMenuNotAuthorizedError().code).toBe(
            "NavigationMenus/Menu/NotAuthorized"
        );
        expect(new NavigationMenuValidationError("x").code).toBe(
            "NavigationMenus/Menu/ValidationError"
        );
        expect(NavigationMenuPersistenceError.from(new Error("x")).code).toBe(
            "NavigationMenus/Menu/PersistenceError"
        );
        expect(new NavigationMenuSlugTakenError("s").code).toBe(
            "NavigationMenus/MenuGroup/SlugTaken"
        );
        expect(new NavigationMenuStaleError("sync").code).toBe("NavigationMenus/Menu/Stale");
        expect(new NavigationMenuPublishedRevisionDeleteError("a").code).toBe(
            "NavigationMenus/MenuRevision/PublishedDelete"
        );
        expect(new NavigationMenuHasCopiesError("a", ["b"]).code).toBe(
            "NavigationMenus/Menu/HasCopies"
        );
        expect(new NavigationMenuSlugLockedError("g").code).toBe(
            "NavigationMenus/MenuGroup/SlugLocked"
        );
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
