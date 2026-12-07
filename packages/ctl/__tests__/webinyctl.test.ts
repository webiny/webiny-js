import path from "node:path";
import { readFile } from "node:fs/promises";
import { stat } from "node:fs/promises";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { FakeWebinyServer } from "./fixtures/FakeWebinyServer.js";
import { TestCtl } from "./fixtures/TestCtl.js";
import { ExitCode } from "~/domain/ExitCode.js";

const PROFILE = "127.0.0.1-PORT-api";

function profileName(server: FakeWebinyServer): string {
    const port = new URL(server.origin).port;
    return PROFILE.replace("PORT", port);
}

describe("webinyctl", () => {
    let server: FakeWebinyServer;
    let ctl: TestCtl;

    async function start(options: ConstructorParameters<typeof FakeWebinyServer>[0] = {}) {
        server = new FakeWebinyServer(options);
        await server.start();
    }

    beforeEach(async () => {
        ctl = new TestCtl();
        await ctl.setup();
    });

    afterEach(async () => {
        await server?.stop();
        server = undefined as unknown as FakeWebinyServer;
        await ctl.cleanup();
    });

    describe("login", () => {
        it("logs in through the browser and whoami prints the user and tenant", async () => {
            await start();

            const login = await ctl.run("login", server.apiUrl);
            expect(login.error).toBeNull();
            expect(login.exitCode).toBe(ExitCode.Ok);
            expect(login.json).toMatchObject({
                loggedIn: true,
                profile: {
                    name: profileName(server),
                    apiUrl: server.apiUrl,
                    tenant: { id: "root", name: "Root" },
                    identity: { displayName: "Ada Admin" },
                    credentialStore: "keychain"
                }
            });
            // The browser was sent to the server's authorization endpoint with PKCE S256.
            const opened = new URL(ctl.browser.opened[0]);
            expect(opened.pathname).toBe("/api/oauth/authorize");
            expect(opened.searchParams.get("code_challenge_method")).toBe("S256");
            expect(opened.searchParams.get("redirect_uri")).toMatch(
                /^http:\/\/127\.0\.0\.1:\d+\/callback$/
            );
            // Without a TTY, the URL to open is a JSON notice on stderr.
            expect(login.notices[0]).toMatchObject({ event: "open_url", browserOpened: true });

            const whoami = await ctl.run("whoami");
            expect(whoami.exitCode).toBe(ExitCode.Ok);
            expect(whoami.json).toMatchObject({
                profile: profileName(server),
                identity: { id: "user-1", displayName: "Ada Admin", email: "ada@example.com" },
                tenant: { id: "root", name: "Root" },
                client: { id: "webinyctl" }
            });
        });

        it("logs in with a device code, printing the code to enter", async () => {
            await start({ pendingPolls: 2 });

            const login = await ctl.run("login", server.apiUrl, "--device");
            expect(login.exitCode).toBe(ExitCode.Ok);
            expect(login.notices[0]).toMatchObject({
                event: "device_code",
                userCode: "BCDF-GHJK",
                verificationUriComplete: `${server.origin}/device?user_code=BCDF-GHJK`
            });
            expect(ctl.browser.opened).toEqual([]);

            const whoami = await ctl.run("whoami");
            expect(whoami.json.identity.displayName).toBe("Ada Admin");
        });

        it("keeps the grant's tenant in the profile and sends it as x-tenant", async () => {
            await start({ tenant: "acme" });

            const login = await ctl.run("login", server.apiUrl);
            expect(login.json.profile).toMatchObject({
                name: `${profileName(server)}@acme`,
                tenant: { id: "acme" }
            });

            const whoami = await ctl.run("whoami");
            expect(whoami.exitCode).toBe(ExitCode.Ok);
            expect(whoami.json.tenant.id).toBe("acme");
        });

        it("refuses to guess a deployment when no URL is given", async () => {
            await start();

            const login = await ctl.run("login");
            expect(login.exitCode).toBe(ExitCode.Usage);
            expect(login.error?.code).toBe("Ctl/ApiUrl/Missing");
            expect(login.error?.message).toContain("webinyctl login <api-url>");
            expect(ctl.browser.opened).toEqual([]);
        });

        it("explains which URL to pass when the URL isn't a Webiny API", async () => {
            await start();

            const login = await ctl.run("login", `${server.origin}/admin`);
            expect(login.exitCode).toBe(ExitCode.Usage);
            expect(login.error?.code).toBe("Ctl/ApiUrl/NotWebinyApi");
            expect(login.error?.message).toContain("Pass the API URL");
        });

        it("names the API URL when another URL on the same host answers with its metadata", async () => {
            await start();

            // The standalone dev proxy also serves the metadata at the host's root.
            const login = await ctl.run("login", server.origin);
            expect(login.exitCode).toBe(ExitCode.Usage);
            expect(login.error?.data.suggestedApiUrl).toBe(server.apiUrl);
            expect(login.error?.message).toContain(`webinyctl login ${server.apiUrl}`);
        });

        it("rejects something that isn't a URL", async () => {
            await start();

            const login = await ctl.run("login", "not-a-url");
            expect(login.exitCode).toBe(ExitCode.Usage);
            expect(login.error?.code).toBe("Ctl/ApiUrl/Invalid");
        });

        it("reports an unreachable API as a network error", async () => {
            await start();
            const apiUrl = server.apiUrl;
            await server.stop();

            const login = await ctl.run("login", apiUrl);
            expect(login.exitCode).toBe(ExitCode.Network);
            expect(login.error?.code).toBe("Ctl/Network/Unreachable");
            server = new FakeWebinyServer();
            await server.start();
        });

        it("fails with login-denied when the person chooses Deny", async () => {
            await start({ decision: "deny" });

            const login = await ctl.run("login", server.apiUrl);
            expect(login.exitCode).toBe(ExitCode.AuthRequired);
            expect(login.error?.code).toBe("Ctl/Login/Denied");

            const device = await ctl.run("login", server.apiUrl, "--device");
            expect(device.exitCode).toBe(ExitCode.AuthRequired);
            expect(device.error?.code).toBe("Ctl/Login/Denied");
        });

        it("logs in again to a saved profile by name, and revokes the login it replaces", async () => {
            await start();
            const first = await ctl.run("login", server.apiUrl, "--profile", "staging");
            expect(first.json.profile.name).toBe("staging");

            const again = await ctl.run("login", "--profile", "staging");
            expect(again.exitCode).toBe(ExitCode.Ok);
            expect(again.json.profile).toMatchObject({ name: "staging", apiUrl: server.apiUrl });
            expect(server.revocations).toHaveLength(1);
            expect(server.activeGrants()).toHaveLength(1);

            const unknown = await ctl.run("login", "--profile", "nope");
            expect(unknown.exitCode).toBe(ExitCode.Usage);
            expect(unknown.error).toMatchObject({
                code: "Ctl/Profile/NotFound",
                data: { profiles: ["staging"] }
            });
        });
    });

    describe("tokens", () => {
        it("refreshes ahead of expiry and stores the rotated refresh token", async () => {
            // Shorter than the 60 s margin, so every use refreshes.
            await start({ accessTokenLifetime: 30 });
            await ctl.run("login", server.apiUrl);
            const key = `webinyctl/${profileName(server)}`;
            const before = JSON.parse(ctl.keyring.entries.get(key) ?? "{}");

            const whoami = await ctl.run("whoami");
            expect(whoami.exitCode).toBe(ExitCode.Ok);

            const after = JSON.parse(ctl.keyring.entries.get(key) ?? "{}");
            expect(server.refreshCount).toBe(1);
            expect(after.refreshToken).not.toBe(before.refreshToken);
            // The old refresh token was rotated on the server, the new one is the live one.
            expect(server.refreshTokens.get(before.refreshToken)?.rotated).toBe(true);
            expect(server.refreshTokens.get(after.refreshToken)?.rotated).toBe(false);
        });

        it("lets two processes share a login without presenting a rotated token", async () => {
            ctl = new TestCtl({ keychain: false });
            await ctl.setup();
            await start({ accessTokenLifetime: 30, refreshedTokenLifetime: 3600 });
            await ctl.run("login", server.apiUrl);

            // Two SDK scripts at once: each with its own token provider, both due to refresh.
            const first = ctl.tokenProvider();
            const second = ctl.tokenProvider();
            const tokens = await Promise.all([first(), second()]);

            // One refreshed under the lock; the other read the rotated tokens it saved.
            expect(server.refreshCount).toBe(1);
            expect(tokens[1]).toBe(tokens[0]);
            expect(server.reusedRefreshTokens).toBe(0);
            expect(server.activeGrants()).toHaveLength(1);
        });

        it("asks to log in again once the grant has ended, and forgets its tokens", async () => {
            await start({ accessTokenLifetime: 30 });
            await ctl.run("login", server.apiUrl);
            server.revokeAllGrants();

            const whoami = await ctl.run("whoami");
            expect(whoami.exitCode).toBe(ExitCode.AuthRequired);
            expect(whoami.error).toMatchObject({
                code: "Ctl/Session/LoginRequired",
                data: { loginCommand: `webinyctl login ${server.apiUrl}` }
            });

            const status = await ctl.run("status");
            expect(status.json).toMatchObject({ loggedIn: false });
        });

        it("the exported token provider throws with the login command when there's no login", async () => {
            await start();
            const provider = ctl.tokenProvider();
            await expect(provider()).rejects.toMatchObject({
                code: "Ctl/Session/LoginRequired",
                data: { loginCommand: "webinyctl login <api-url>" }
            });
        });
    });

    describe("logout", () => {
        it("revokes the grant on the server and deletes the local tokens", async () => {
            await start();
            await ctl.run("login", server.apiUrl);
            const [refreshToken] = [...server.refreshTokens.keys()];

            const logout = await ctl.run("logout");
            expect(logout.exitCode).toBe(ExitCode.Ok);
            expect(logout.json).toMatchObject({ loggedOut: true, revoked: true });
            expect(server.revocations).toEqual([refreshToken]);
            expect(server.activeGrants()).toHaveLength(0);
            expect(ctl.keyring.entries.size).toBe(0);

            const whoami = await ctl.run("whoami");
            expect(whoami.exitCode).toBe(ExitCode.AuthRequired);
            expect(whoami.error?.data.loginCommand).toBe(`webinyctl login ${server.apiUrl}`);
        });

        it("keeps the tokens when the server can't be reached, so nothing is left un-revoked", async () => {
            await start();
            await ctl.run("login", server.apiUrl);
            await server.stop();

            const logout = await ctl.run("logout");
            expect(logout.exitCode).toBe(ExitCode.Network);
            expect(ctl.keyring.entries.size).toBe(1);
            server = new FakeWebinyServer();
            await server.start();
        });
    });

    describe("credential store", () => {
        it("keeps tokens in the OS keychain and none on disk", async () => {
            await start();
            const login = await ctl.run("login", server.apiUrl);
            expect(login.json.profile.credentialStore).toBe("keychain");
            expect(ctl.keyring.entries.size).toBe(1);

            const config = await readFile(path.join(ctl.ctlHome, "config.json"), "utf8");
            const [refreshToken] = [...server.refreshTokens.keys()];
            expect(config).not.toContain(refreshToken);
        });

        it("falls back to a file only the user can read when there's no keychain", async () => {
            ctl = new TestCtl({ keychain: false });
            await ctl.setup();
            await start();

            const login = await ctl.run("login", server.apiUrl);
            expect(login.json.profile.credentialStore).toBe("file");

            const file = path.join(ctl.ctlHome, "credentials", `${profileName(server)}.json`);
            const fileStat = await stat(file);
            expect(fileStat.mode & 0o777).toBe(0o600);
            const folderStat = await stat(path.join(ctl.ctlHome, "credentials"));
            expect(folderStat.mode & 0o777).toBe(0o700);

            const whoami = await ctl.run("whoami");
            expect(whoami.exitCode).toBe(ExitCode.Ok);
        });

        it("keeps each $WEBINYCTL_HOME's keychain entries apart", async () => {
            await start();
            const customHome = path.join(ctl.home, "custom");
            ctl.env.WEBINYCTL_HOME = customHome;

            // Every home shares the OS keychain, so the same profile name must not share an entry.
            await ctl.run("login", server.apiUrl, "--profile", "same");
            delete ctl.env.WEBINYCTL_HOME;
            await ctl.run("login", server.apiUrl, "--profile", "same");

            expect([...ctl.keyring.entries.keys()].sort()).toEqual([
                "webinyctl/same",
                `webinyctl/same (${customHome})`
            ]);
            expect(server.activeGrants()).toHaveLength(2);
        });

        it("uses the store $WEBINYCTL_CREDENTIAL_STORE names", async () => {
            ctl = new TestCtl({ env: { WEBINYCTL_CREDENTIAL_STORE: "file" } });
            await ctl.setup();
            await start();

            const login = await ctl.run("login", server.apiUrl);
            expect(login.json.profile.credentialStore).toBe("file");
            expect(ctl.keyring.entries.size).toBe(0);
        });
    });

    describe("without a login", () => {
        it("a command that needs one exits with the auth-required code and the login command", async () => {
            await start();

            const whoami = await ctl.run("whoami");
            expect(whoami.exitCode).toBe(ExitCode.AuthRequired);
            expect(whoami.stdout).toBe("");
            expect(whoami.error).toMatchObject({
                code: "Ctl/Session/LoginRequired",
                data: { loginCommand: "webinyctl login <api-url>", profile: null }
            });
        });

        it("status answers rather than fails", async () => {
            await start();

            const status = await ctl.run("status");
            expect(status.exitCode).toBe(ExitCode.Ok);
            expect(status.json).toEqual({
                loggedIn: false,
                profile: null,
                loginCommand: "webinyctl login <api-url>"
            });
        });
    });

    describe("profiles", () => {
        it("lists, switches and removes profiles", async () => {
            await start();
            await ctl.run("login", server.apiUrl, "--profile", "one");
            await ctl.run("login", server.apiUrl, "--profile", "two");

            const list = await ctl.run("profiles", "list");
            expect(list.json.current).toBe("two");
            expect(list.json.profiles.map((profile: any) => profile.name)).toEqual(["one", "two"]);

            const use = await ctl.run("profiles", "use", "one");
            expect(use.json).toEqual({ current: "one" });
            const status = await ctl.run("status");
            expect(status.json.profile.name).toBe("one");

            const byFlag = await ctl.run("whoami", "--profile", "two");
            expect(byFlag.json.profile).toBe("two");

            const remove = await ctl.run("profiles", "remove", "one");
            expect(remove.json).toMatchObject({ removed: "one", revoked: true });
            const after = await ctl.run("profiles");
            expect(after.json).toMatchObject({ current: null });
            expect(after.json.profiles.map((profile: any) => profile.name)).toEqual(["two"]);
        });
    });

    describe("command line", () => {
        it("reports an unknown command as a usage error", async () => {
            const run = await ctl.run("bogus");
            expect(run.exitCode).toBe(ExitCode.Usage);
            expect(run.error?.code).toBe("Ctl/Command/InvalidUsage");
        });

        it("reports a missing command as a usage error", async () => {
            const run = await ctl.run();
            expect(run.exitCode).toBe(ExitCode.Usage);
        });

        it("prints help on stdout", async () => {
            const run = await ctl.run("--help");
            expect(run.exitCode).toBe(ExitCode.Ok);
            expect(run.stdout).toContain("webinyctl login [api-url]");
        });
    });
});
