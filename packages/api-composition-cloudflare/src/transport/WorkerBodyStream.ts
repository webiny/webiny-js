import type { HttpStreamBody } from "@webiny/api-kernel-core";

export class WorkerBodyStream {
    static from(body: HttpStreamBody): ReadableStream<Uint8Array> {
        const chunks = body.source[Symbol.asyncIterator]();
        const encoder = new TextEncoder();

        return new ReadableStream<Uint8Array>({
            async pull(controller) {
                const { done, value } = await chunks.next();
                if (done) {
                    controller.close();
                    return;
                }
                const bytes = typeof value === "string" ? encoder.encode(value) : value;
                controller.enqueue(bytes);
            },
            // The client left: let the producer clean up.
            async cancel() {
                await chunks.return?.();
            }
        });
    }
}
