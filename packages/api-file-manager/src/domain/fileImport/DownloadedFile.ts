import { FileMimeType } from "~/domain/file/FileMimeType.js";
import { StoreFileInput } from "~/domain/file/StoreFileInput.js";

export interface DownloadedFileData {
    contents: Buffer;
    // The response's `Content-Type`, as sent.
    contentType: string | null;
    // The last path segment of the URL the file came from, after redirects.
    fileName: string | null;
    finalUrl: string;
}

export interface DownloadedFileStoreOptions {
    name?: string;
    folderId?: string;
}

/** A file downloaded for an import, before it's stored in File Manager. */
export class DownloadedFile {
    static readonly DEFAULT_NAME = "imported-file";

    private constructor(private readonly data: DownloadedFileData) {}

    static from(data: DownloadedFileData): DownloadedFile {
        return new DownloadedFile(data);
    }

    get contents(): Buffer {
        return this.data.contents;
    }

    get finalUrl(): string {
        return this.data.finalUrl;
    }

    /** The name asked for, else the one in the URL, else a default. */
    resolveName(requested: string | undefined): string {
        const name = requested?.trim();
        if (name) {
            return name;
        }
        if (this.data.fileName) {
            return this.data.fileName;
        }
        return DownloadedFile.DEFAULT_NAME;
    }

    /**
     * The server's `Content-Type` without its parameters, unless it's missing or only says "bytes"
     * (`application/octet-stream`): then the name's extension decides.
     */
    resolveType(name: string): string {
        const declared = this.data.contentType?.split(";")[0].trim().toLowerCase();
        if (declared && declared !== FileMimeType.DEFAULT) {
            return declared;
        }
        return FileMimeType.fromName(name).toString();
    }

    toStoreFileInput(options: DownloadedFileStoreOptions): StoreFileInput {
        const name = this.resolveName(options.name);
        const type = this.resolveType(name);
        return StoreFileInput.fromBuffer(this.data.contents, {
            name,
            type,
            folderId: options.folderId
        });
    }
}
