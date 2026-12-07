import { Output as Abstraction } from "./abstractions.js";
import { CtlRuntime } from "~/features/runtime/abstractions.js";
import type { CtlError } from "~/domain/errors.js";

class JsonOutput implements Abstraction.Interface {
    constructor(private runtime: CtlRuntime.Interface) {}

    result(data: unknown): void {
        const json = JSON.stringify(data, null, 2);
        this.runtime.stdout.write(`${json}\n`);
    }

    error(error: CtlError<any>): void {
        const body: Record<string, unknown> = { code: error.code, message: error.message };
        if (error.data !== undefined) {
            body.data = error.data;
        }
        const json = JSON.stringify({ error: body });
        this.runtime.stderr.write(`${json}\n`);
    }

    notice(message: string, data: Record<string, unknown> = {}): void {
        if (this.runtime.stderr.isTTY) {
            this.runtime.stderr.write(`${message}\n`);
            return;
        }
        const json = JSON.stringify({ notice: { message, ...data } });
        this.runtime.stderr.write(`${json}\n`);
    }
}

export const Output = Abstraction.createImplementation({
    implementation: JsonOutput,
    dependencies: [CtlRuntime]
});
