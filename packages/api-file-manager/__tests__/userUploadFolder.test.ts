import { describe, expect, it } from "vitest";
import { UserUploadFolder } from "~/domain/userUpload/UserUploadFolder.js";
import { UserUploadOwner } from "~/domain/userUpload/UserUploadOwner.js";

const me = UserUploadOwner.fromIdentityId("auth0|me");
const someoneElse = UserUploadOwner.fromIdentityId("auth0|someone-else");
const now = new Date("2026-12-09T10:00:00.000Z");

describe("UserUploadFolder", () => {
    it("names the owner folder after a path-safe hash of the identity id", () => {
        expect(me.toString()).toMatch(/^[0-9a-f]{16}$/);
        expect(me.toString()).not.toBe(someoneElse.toString());
    });

    it("builds a permanent and a temporary folder", () => {
        const avatar = UserUploadFolder.for({
            owner: me,
            purpose: { name: "avatar", temporary: false },
            now
        });
        const notes = UserUploadFolder.for({
            owner: me,
            purpose: { name: "notes", temporary: true },
            now
        });

        expect(avatar.toString()).toBe(`uploads/${me}/avatar`);
        expect(notes.toString()).toBe(`tmp/2026-12-09/${me}`);
    });

    it.each([
        [`uploads/${me}/avatar/abc/me.png`, true],
        [`tmp/2026-12-09/${me}/abc/notes.txt`, true],
        [`uploads/${someoneElse}/avatar/abc/me.png`, false],
        [`tmp/2026-12-09/${someoneElse}/abc/notes.txt`, false],
        [`uploads/${me}/avatar/../../${someoneElse}/avatar/abc/me.png`, false],
        [`uploads/${me}/me.png`, false],
        [`abc/me.png`, false]
    ])("tells whether %s is the caller's: %s", (key, owned) => {
        expect(UserUploadFolder.isOwnedBy(key, me)).toBe(owned);
    });

    it.each([
        ["tmp/2026-12-09/x/abc/notes.txt", true],
        ["/tmp/2026-12-09/x/abc/notes.txt", true],
        ["./tmp/2026-12-09/x/abc/notes.txt", true],
        ["uploads/x/avatar/abc/me.png", false],
        ["abc/tmp.png", false]
    ])("tells whether %s is temporary: %s", (key, temporary) => {
        expect(UserUploadFolder.isTemporaryKey(key)).toBe(temporary);
    });

    it("names the expired temporary days: from 2 to 31 days ago, in UTC", () => {
        // 00:30 in UTC+1 is still the previous day in UTC.
        const prefixes = UserUploadFolder.expiredTemporaryDays(
            new Date("2026-12-10T00:30:00.000+01:00")
        );
        const folders = prefixes.map(prefix => prefix.toString());

        expect(folders).toHaveLength(30);
        expect(folders[0]).toBe("tmp/2026-12-07/");
        expect(folders[29]).toBe("tmp/2026-11-08/");
    });
});
