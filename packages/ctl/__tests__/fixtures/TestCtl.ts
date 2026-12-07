import os from "node:os";
import path from "node:path";
import { mkdtemp } from "node:fs/promises";
import { rm } from "node:fs/promises";
import type { Container } from "@webiny/di";
import { runWebinyCtl } from "~/runWebinyCtl.js";
import { createWebinyCtlTokenProvider } from "~/createWebinyCtlTokenProvider.js";
import { BrowserOpener } from "~/features/browser/abstractions.js";
import { KeyringModule } from "~/features/credentials/abstractions.js";
import type { CtlRuntime } from "~/features/runtime/abstractions.js";

export interface CtlRun {
    exitCode: number;
    stdout: string;
    stderr: string;
    // stdout parsed as JSON, or `null`.
    json: any;
    // The JSON error on stderr, or `null`.
    error: { code: string; message: string; data?: any } | null;
    // The JSON notices on stderr.
    notices: Array<Record<string, any>>;
}

/** An in-memory OS keychain: `service/account` → secret. */
export class MemoryKeyring {
    readonly entries = new Map<string, string>();

    module(): KeyringModule.Interface {
        return {
            load: async () => {
                return (service: string, account: string) => {
                    const key = `${service}/${account}`;
                    return {
                        getPassword: async () => this.entries.get(key) ?? null,
                        setPassword: async (value: string) => {
                            this.entries.set(key, value);
                        },
                        deletePassword: async () => this.entries.delete(key)
                    };
                };
            }
        };
    }
}

/*
 * The person's browser: it follows the authorization endpoint's redirect (Admin answering the
 * consent screen) to the CLI's loopback listener.
 */
class FollowRedirectBrowser implements BrowserOpener.Interface {
    readonly opened: string[] = [];

    async open(url: string): Promise<boolean> {
        this.opened.push(url);
        setTimeout(async () => {
            const response = await fetch(url, { redirect: "manual" });
            const location = response.headers.get("location");
            if (location) {
                await fetch(location);
            }
        }, 10);
        return true;
    }
}

interface TestCtlOptions {
    // `false`: the keychain library can't load, as on a machine without one.
    keychain?: boolean;
    env?: Record<string, string>;
}

/** Runs `webinyctl` in-process against a fresh home folder, with no TTY. */
export class TestCtl {
    readonly keyring = new MemoryKeyring();
    readonly browser = new FollowRedirectBrowser();
    readonly env: Record<string, string | undefined>;
    home = "";

    constructor(private options: TestCtlOptions = {}) {
        this.env = { ...options.env };
    }

    async setup(): Promise<void> {
        this.home = await mkdtemp(path.join(os.tmpdir(), "webinyctl-test-"));
    }

    async cleanup(): Promise<void> {
        await rm(this.home, { recursive: true, force: true });
    }

    get ctlHome(): string {
        return path.join(this.home, ".webinyctl");
    }

    runtime(stdout: string[] = [], stderr: string[] = []): CtlRuntime.Interface {
        return {
            env: { ...this.env },
            homeDir: this.home,
            stdout: { write: text => stdout.push(text), isTTY: false },
            stderr: { write: text => stderr.push(text), isTTY: false },
            fetch: globalThis.fetch.bind(globalThis),
            now: () => Date.now(),
            sleep: async () => {}
        };
    }

    register(container: Container): void {
        container.registerInstance(BrowserOpener, this.browser);
        if (this.options.keychain === false) {
            container.registerInstance(KeyringModule, { load: async () => null });
            return;
        }
        container.registerInstance(KeyringModule, this.keyring.module());
    }

    async run(...argv: string[]): Promise<CtlRun> {
        const stdout: string[] = [];
        const stderr: string[] = [];
        const exitCode = await runWebinyCtl({
            argv,
            runtime: this.runtime(stdout, stderr),
            register: container => this.register(container)
        });

        const out = stdout.join("");
        const lines = stderr
            .join("")
            .split("\n")
            .filter(line => line.trim() !== "")
            .map(line => JSON.parse(line));

        let json: any = null;
        try {
            json = JSON.parse(out);
        } catch {
            json = null;
        }
        const error = lines.find(line => line.error)?.error ?? null;
        const notices = lines.filter(line => line.notice).map(line => line.notice);
        return { exitCode, stdout: out, stderr: stderr.join(""), json, error, notices };
    }

    tokenProvider(profile?: string): () => Promise<string> {
        return createWebinyCtlTokenProvider({ profile, runtime: this.runtime() });
    }
}
