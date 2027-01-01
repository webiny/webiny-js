import { RequestBody } from "@webiny/api-kernel-core";
import { RequestBodyTooLargeError } from "@webiny/api-kernel-core";
import type { RequestBodyLimit } from "@webiny/api-kernel-core";

export class WorkerRequestBody {
    constructor(
        private readonly request: Request,
        private readonly limit: RequestBodyLimit
    ) {}

    async read(): Promise<unknown> {
        const declaredLength = Number(this.request.headers.get("content-length"));
        if (this.limit.isExceededBy(declaredLength)) {
            throw new RequestBodyTooLargeError(this.limit.maxBytes);
        }
        if (!this.request.body) {
            return undefined;
        }

        const bytes = await this.readBytes(this.request.body);
        if (bytes.length === 0) {
            return undefined;
        }
        const contentType = this.request.headers.get("content-type");
        return RequestBody.decode(contentType, bytes);
    }

    // A chunked body declares no length, so it can only be refused while it's read.
    private async readBytes(body: ReadableStream<Uint8Array>): Promise<Buffer> {
        const reader = body.getReader();
        const chunks: Uint8Array[] = [];
        let receivedBytes = 0;

        while (true) {
            const { done, value } = await reader.read();
            if (done) {
                return Buffer.concat(chunks);
            }
            receivedBytes += value.byteLength;
            if (this.limit.isExceededBy(receivedBytes)) {
                await reader.cancel();
                throw new RequestBodyTooLargeError(this.limit.maxBytes);
            }
            chunks.push(value);
        }
    }
}
