import { spawn } from "node:child_process";
import path from "node:path";
import { type IServerProcessSpec } from "@webiny/project/features/Watch/watchers/ServersWatcher.js";
import { stopWithParent } from "./stopWithParent.js";
import { findFreePort } from "./findFreePort.js";
import { PGLITE_DEFAULT_PORT } from "@webiny/project-extensions-standalone/extensions/index.js";
import { type ResolvedPglite } from "@webiny/project-extensions-standalone/extensions/index.js";

/**
 * The port the database listens on: the configured one as is (a busy one fails at startup, with a
 * message saying so), else the first free one from the default that isn't `taken` by another
 * database of the session. Checked on 127.0.0.1, where the database binds, as well as on the
 * wildcard address.
 */
export const pickPglitePort = async (
    pglite: ResolvedPglite,
    taken: ReadonlySet<number> = new Set()
): Promise<number> => {
    if (pglite.port !== null) {
        return pglite.port;
    }
    let start = PGLITE_DEFAULT_PORT;
    for (;;) {
        const port = await findFreePort(start, ["127.0.0.1", "0.0.0.0"]);
        if (!taken.has(port)) {
            return port;
        }
        start = port + 1;
    }
};

/**
 * The ports of one session's PGlite databases (the default storage's and each extra one's). They
 * start at the same time, and a port is free until its database binds it, so ports are picked one
 * at a time, each skipping those picked before it. The ports the session's databases are configured
 * with are set aside from the start, so an automatic pick never takes one a database started later
 * is configured to bind.
 */
export class PglitePorts {
    private readonly taken: Set<number>;
    private queue: Promise<unknown> = Promise.resolve();

    public constructor(configured: readonly ResolvedPglite[] = []) {
        this.taken = new Set(
            configured.map(pglite => pglite.port).filter((port): port is number => port !== null)
        );
    }

    public pick(pglite: ResolvedPglite): Promise<number> {
        const next = this.queue.then(async () => {
            const port = await pickPglitePort(pglite, this.taken);
            this.taken.add(port);
            return port;
        });
        this.queue = next.catch(() => undefined);
        return next;
    }
}

export interface PgliteProcess {
    /** The database process, named after its storage in the server output (`db`, `db:local-pg`). */
    spec: IServerProcessSpec;
    /** Resolves once the database accepts connections; the api waits for it before it starts. */
    ready: Promise<void>;
}

export interface CreatePgliteProcessOptions {
    /** The process's name in the server output. */
    name: string;
    /** The session's ports, shared by all its databases. */
    ports: PglitePorts;
    /** Told the port once it is picked, before the database starts, so the api can connect. */
    onPort: (port: number) => void;
}

/**
 * A PGlite database `<Infra.Pglite>` or `<Infra.TenantStorage.Pglite>` configures, as one more
 * server process next to the api (and the proxy). It is a process of its own, so rebuilding the api,
 * which restarts the api process, leaves the database running.
 *
 * The port is picked when the process starts and handed to the runner in its environment, and to
 * `onPort`, which puts it where the api reads it: the api is spawned after every database is ready,
 * with the environment as it is then. Once picked, it stays for the session, so `node --watch`
 * restarts of the api keep connecting to the same database.
 */
export const createPgliteProcess = (
    pglite: ResolvedPglite,
    options: CreatePgliteProcessOptions
): PgliteProcess => {
    let markReady: () => void = () => undefined;
    let markFailed: (error: Error) => void = () => undefined;
    const ready = new Promise<void>((resolve, reject) => {
        markReady = resolve;
        markFailed = reject;
    });
    // Nothing may be waiting (e.g. the api is not served); the exit is reported by the process run.
    ready.catch(() => undefined);

    const spec: IServerProcessSpec = {
        name: options.name,
        spawn: async () => {
            const port = await options.ports.pick(pglite);
            options.onPort(port);

            const runnerPath = path.join(import.meta.dirname, "runners", "pgliteRunner.mjs");
            const child = spawn(process.execPath, [runnerPath], {
                // Piped so the caller can prefix + render the output; IPC carries the ready signal.
                stdio: ["ignore", "pipe", "pipe", "ipc"],
                env: {
                    ...process.env,
                    WEBINY_PG_PORT: String(port),
                    WEBINY_PGLITE_DATA_DIR: pglite.dataDir
                }
            });

            child.on("message", message => {
                if (message === "ready") {
                    markReady();
                }
            });
            child.on("exit", code => {
                markFailed(new Error(`PGlite (${options.name}) stopped (exit code ${code}).`));
            });

            stopWithParent(child);

            return child;
        }
    };

    return { spec, ready };
};
