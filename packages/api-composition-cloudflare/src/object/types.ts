// What the router and the setup Worker call on an API object.
export interface ApiObjectStub {
    fetch(request: Request): Promise<Response>;
    measureDatabaseDistance(): Promise<number>;
    keepLoaded(): Promise<void>;
}

// A Durable Object namespace binding, as far as this package uses one.
export interface ApiObjects {
    getByName(name: string): ApiObjectStub;
}
