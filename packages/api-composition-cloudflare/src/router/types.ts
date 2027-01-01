export interface RouterTarget {
    fetch(request: Request): Promise<Response>;
}

export interface RouterEnv {
    API_OBJECTS: {
        getByName(name: string): RouterTarget;
    };
    // The names the setup Worker picked, separated by commas.
    WEBINY_API_OBJECTS: string;
}
