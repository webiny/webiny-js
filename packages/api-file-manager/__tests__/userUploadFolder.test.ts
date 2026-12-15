import { describe, expect, it } from "vitest";
import { UserUploadFolder } from "~/domain/userUpload/UserUploadFolder.js";
import { UserUploadOwner } from "~/domain/userUpload/UserUploadOwner.js";
import { Container } from "@webiny/di";
import { ObjectKey } from "~/features/assetDelivery/ObjectKey/abstractions.js";
import { ObjectKey as ObjectKeyImplementation } from "~/features/assetDelivery/ObjectKey/ObjectKey.js";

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

// Asset delivery finds a file's metadata by the id in its key.
describe("The file id in a delivery key", () => {
    const container = new Container();
    container.register(ObjectKeyImplementation);
    const objectKey = container.resolve(ObjectKey);

    it("is the first segment of a File Manager key", () => {
        const key = objectKey.from("tenants/root/files/65a1b2c3d4e5f6a7/me.png");

        expect(key.id()).toBe("65a1b2c3d4e5f6a7");
    });

    it("is the fourth segment of a permanent upload's key", () => {
        const key = objectKey.from(
            "tenants/root/files/uploads/0123456789abcdef/avatar/abc123/me.png"
        );

        expect(key.id()).toBe("abc123");
    });

    it("is read the same from a key relative to the tenant's files", () => {
        expect(
            UserUploadFolder.permanentFileId("uploads/0123456789abcdef/avatar/abc123/me.png")
        ).toBe("abc123");
        expect(
            UserUploadFolder.permanentFileId("tmp/2026-12-09/0123456789abcdef/abc123/a.txt")
        ).toBe(null);
        expect(UserUploadFolder.permanentFileId("65a1b2c3d4e5f6a7/me.png")).toBe(null);
    });
});
