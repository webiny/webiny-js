/**
 * Where a client sends a file's bytes: a URL and the form fields that go with them, as a
 * `multipart/form-data` POST with the file last, in a field named `file`. On AWS it is a presigned
 * S3 POST, on standalone the upload route with its token; both look the same to the client.
 */
export class UploadForm {
    static readonly FILE_FIELD = "file";

    private constructor(
        public readonly url: string,
        private readonly fields: Record<string, string>
    ) {}

    // What `GetUploadPayloadUseCase` hands out: `{ url, fields }`.
    static fromPayload(data: Record<string, unknown>): UploadForm {
        const url = typeof data.url === "string" ? data.url : "";
        const fields: Record<string, string> = {};
        const rawFields = data.fields;
        if (rawFields && typeof rawFields === "object") {
            for (const [name, value] of Object.entries(rawFields)) {
                fields[name] = String(value);
            }
        }
        return new UploadForm(url, fields);
    }

    getFields(): Record<string, string> {
        return { ...this.fields };
    }

    /** A ready-to-run `curl` command; `<path-to-file>` is the only part left to fill in. */
    toCurl(contentType: string): string {
        const parts = ["curl -sS -f -X POST", UploadForm.quote(this.url)];
        for (const [name, value] of Object.entries(this.fields)) {
            const field = UploadForm.quote(`${name}=${value}`);
            parts.push(`-F ${field}`);
        }
        const file = UploadForm.quote(
            `${UploadForm.FILE_FIELD}=@<path-to-file>;type=${contentType}`
        );
        parts.push(`-F ${file}`);
        return parts.join(" ");
    }

    // Single-quoted for a POSIX shell.
    private static quote(value: string): string {
        const escaped = value.replaceAll("'", `'"'"'`);
        return `'${escaped}'`;
    }
}
