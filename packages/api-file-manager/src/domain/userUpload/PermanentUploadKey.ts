interface PermanentUploadKeyParams {
    key: string;
    id: string;
    name: string;
}

// A permanent upload's key, `uploads/<owner>/<purpose>/<id>/<name>`, with the parts read from it.
export class PermanentUploadKey {
    private constructor(
        readonly key: string,
        readonly id: string,
        readonly name: string
    ) {}

    static from(params: PermanentUploadKeyParams): PermanentUploadKey {
        return new PermanentUploadKey(params.key, params.id, params.name);
    }
}
