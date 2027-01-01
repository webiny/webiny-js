import { afterEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/feature/api";
import { Hasher } from "@webiny/api-core/features/hashing/index.js";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import type { AdminUser } from "@webiny/api-core/types/users.js";
import { ExistingLoginsIndexer } from "~/api/features/LoginDirectory/index.js";
import { LoginDirectory } from "~/api/features/LoginDirectory/index.js";
import { SetPasswordFeature } from "~/api/features/SetPassword/index.js";
import { SetPasswordUseCase } from "~/api/features/SetPassword/index.js";
import { CredentialsRepositoryFeature } from "~/api/repositories/CredentialsRepository.js";
import type { StorageCredential } from "~/api/storage/credentials/index.js";
import { createInMemoryCredentials } from "./helpers/inMemoryCredentials.js";
import { CURRENT_TENANT } from "./helpers/inMemoryLoginDirectory.js";
import { OTHER_TENANT } from "./helpers/inMemoryLoginDirectory.js";
import { registerInMemoryLoginDirectory } from "./helpers/inMemoryLoginDirectory.js";

const EXISTS = "SelfHostedAuth/Account/AlreadyExists";
const NOT_REACHED = "SelfHostedAuth/Credentials/PersistenceError";

const credentialOf = (userId: string): StorageCredential => ({
    userId,
    email: `${userId}@example.com`,
    passwordHash: `hashed:${userId}`,
    createdOn: "2026-01-01T00:00:00.000Z",
    updatedOn: "2026-01-01T00:00:00.000Z"
});

/* Jane is a user of the current tenant, and Otto is one of another tenant. */
const setup = () => {
    const container = new Container();
    const credentials = createInMemoryCredentials(["jane", "otto"].map(credentialOf));
    credentials.register(container);
    CredentialsRepositoryFeature.register(container);
    container.registerInstance(Hasher, {
        hash: async (value: string) => `hashed:${value}`,
        verify: async () => true
    });
    const users = [{ id: "jane" } as AdminUser];
    const down = { map: false, storage: false };
    const { map } = registerInMemoryLoginDirectory(container, {
        credentials: credentials.rows,
        users,
        isMapDown: () => down.map,
        isStorageDown: () => down.storage
    });
    const warn = vi.fn();
    container.registerInstance(Logger, { warn, error: vi.fn() } as unknown as Logger.Interface);
    SetPasswordFeature.register(container);

    return {
        directory: container.resolve(LoginDirectory),
        addExistingLogins: () => {
            return container.resolve(ExistingLoginsIndexer).index({ shouldPause: () => false });
        },
        setPassword: container.resolve(SetPasswordUseCase),
        credentials: credentials.rows,
        users,
        map,
        down,
        warn
    };
};

describe("LoginDirectory", () => {
    afterEach(() => {
        vi.useRealTimers();
    });

    it("finds a login by its email in any capitals, with its tenant", async () => {
        const { directory } = setup();

        const found = await directory.find(" Otto@Example.com");

        expect(found.value).toMatchObject({
            tenant: { id: OTHER_TENANT },
            credential: { userId: "otto" }
        });
    });

    it("keeps no readable email in root's map", async () => {
        const { directory, map } = setup();
        await directory.find("otto@example.com");

        const stored = JSON.stringify([...map]);
        expect(stored).toContain(OTHER_TENANT);
        expect(stored).not.toMatch(/otto@|example\.com/);
    });

    it("looks for no login outside the map once the existing ones were added", async () => {
        const { directory, credentials, addExistingLogins } = setup();
        await addExistingLogins();

        credentials.push(credentialOf("late"));

        expect((await directory.find("late@example.com")).value).toBeNull();
    });

    it("reserves an email once, for the same tenant too, until it's released", async () => {
        const { directory } = setup();
        expect((await directory.reserve("new@example.com")).isOk()).toBe(true);

        expect((await directory.reserve("NEW@example.com")).error?.code).toBe(EXISTS);

        await directory.release("new@example.com");
        expect((await directory.reserve("new@example.com")).isOk()).toBe(true);
    });

    it("frees a reserved email that was never claimed, and keeps a claimed one", async () => {
        vi.useFakeTimers({ toFake: ["Date"] });
        const { directory } = setup();
        await directory.reserve("crashed@example.com");
        await directory.reserve("created@example.com");
        await directory.claim("created@example.com");

        vi.setSystemTime(Date.now() + 60 * 60_000);

        expect((await directory.reserve("crashed@example.com")).isOk()).toBe(true);
        expect((await directory.reserve("created@example.com")).error?.code).toBe(EXISTS);
    });

    it("frees an email held for a login that was never saved, but not one it already had", async () => {
        vi.useFakeTimers({ toFake: ["Date"] });
        const { directory } = setup();
        expect((await directory.hold("unsaved@example.com")).isOk()).toBe(true);
        expect((await directory.hold("unsaved@example.com")).isOk()).toBe(true);
        expect((await directory.hold("jane@example.com")).isOk()).toBe(true);
        expect((await directory.hold("otto@example.com")).error?.code).toBe(EXISTS);

        vi.setSystemTime(Date.now() + 60 * 60_000);

        expect((await directory.reserve("unsaved@example.com")).isOk()).toBe(true);
        expect((await directory.reserve("jane@example.com")).error?.code).toBe(EXISTS);
    });

    it("never claims or releases another tenant's email", async () => {
        const { directory } = setup();

        expect((await directory.claim("otto@example.com")).error?.code).toBe(EXISTS);
        expect((await directory.release("otto@example.com")).isOk()).toBe(true);

        expect((await directory.find("otto@example.com")).value?.tenant.id).toBe(OTHER_TENANT);
    });

    it("logs a user that shares an email with another tenant's user, without the email", async () => {
        const { addExistingLogins, credentials, users, warn } = setup();
        users.push({ id: "twin" } as AdminUser);
        credentials.push({ ...credentialOf("twin"), email: "otto@example.com" });

        await addExistingLogins();

        expect(warn).toHaveBeenCalledTimes(1);
        const [context, message] = warn.mock.calls[0];
        expect(context).toEqual({ tenant: CURRENT_TENANT, userId: "twin" });
        expect(message).toContain("can't sign in");
    });

    it("takes no email while the existing logins can't be read, and adds them later", async () => {
        const { directory, down } = setup();
        down.storage = true;
        expect((await directory.reserve("otto@example.com")).error?.code).toBe(NOT_REACHED);
        expect((await directory.find("otto@example.com")).error?.code).toBe(NOT_REACHED);

        down.storage = false;
        expect((await directory.reserve("otto@example.com")).error?.code).toBe(EXISTS);
    });

    it("keeps an email its tenant already has while another storage's logins can't be read", async () => {
        const { directory, down } = setup();
        await directory.find("jane@example.com");
        down.storage = true;

        expect((await directory.hold("jane@example.com")).isOk()).toBe(true);
        expect((await directory.claim("jane@example.com")).isOk()).toBe(true);

        for (const email of ["otto@example.com", "new@example.com"]) {
            expect((await directory.hold(email)).error?.code).toBe(NOT_REACHED);
            expect((await directory.claim(email)).error?.code).toBe(NOT_REACHED);
        }
        expect((await directory.reserve("jane@example.com")).error?.code).toBe(NOT_REACHED);
    });

    it("reports a map it can't reach", async () => {
        const { directory, down } = setup();
        down.map = true;

        for (const result of [
            await directory.find("jane@example.com"),
            await directory.reserve("new@example.com"),
            await directory.claim("jane@example.com"),
            await directory.release("jane@example.com")
        ]) {
            expect(result.error?.code).toBe(NOT_REACHED);
        }
    });
});

describe("SetPasswordUseCase", () => {
    const password = "a-new-password";

    it("gives a user without a login one, and takes the email for it", async () => {
        const { setPassword, directory, users } = setup();
        users.push({ id: "new" } as AdminUser);

        await setPassword.execute({ userId: "new", email: "new@example.com", password });

        const found = await directory.find("new@example.com");
        expect(found.value).toMatchObject({
            tenant: { id: CURRENT_TENANT },
            credential: { passwordHash: `hashed:${password}` }
        });
    });

    it("refuses an email that another tenant's user signs in with", async () => {
        const { setPassword, credentials } = setup();
        const before = [...credentials];

        const input = { userId: "new", email: "otto@example.com", password };
        expect((await setPassword.execute(input)).error?.code).toBe(EXISTS);

        expect(credentials).toEqual(before);
    });

    it("refuses an email that another user of the tenant signs in with", async () => {
        const { setPassword, credentials } = setup();
        const before = [...credentials];

        const input = { userId: "new", email: "Jane@example.com", password };
        expect((await setPassword.execute(input)).error?.code).toBe(EXISTS);

        expect(credentials).toEqual(before);
    });

    it("replaces a login that a moved tenant left in the storage", async () => {
        const { setPassword, addExistingLogins, credentials } = setup();
        await addExistingLogins();
        // Its tenant runs on another storage now, and has freed the email there.
        credentials.push(credentialOf("left"));

        const input = { userId: "new", email: "left@example.com", password };
        expect((await setPassword.execute(input)).isOk()).toBe(true);

        const stored = credentials.filter(({ email }) => email === input.email);
        expect(stored.map(({ userId }) => userId)).toEqual(["new"]);
    });
});
