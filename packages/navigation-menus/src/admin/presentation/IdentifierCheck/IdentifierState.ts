export interface IdentifierMissing {
    kind: "missing";
}

export interface IdentifierInvalid {
    kind: "invalid";
}

export interface IdentifierChecking {
    kind: "checking";
}

export interface IdentifierAvailable {
    kind: "available";
}

/** The value is the group's own identifier. */
export interface IdentifierCurrent {
    kind: "current";
}

export interface IdentifierTaken {
    kind: "taken";
    takenByTitle: string;
}

export interface IdentifierError {
    kind: "error";
    message: string;
}

export type IdentifierState =
    | IdentifierMissing
    | IdentifierInvalid
    | IdentifierChecking
    | IdentifierAvailable
    | IdentifierCurrent
    | IdentifierTaken
    | IdentifierError;
