export interface LinkFormProps {
    linkData: LinkData;
    onSave: (linkData: LinkData) => void;
    /** Removes the link. A new link isn't in the content yet, so for that one it closes the form. */
    removeLink: () => void;
    /** The form is open for a link that is added to the content only on save. */
    isNewLink?: boolean;
}

export interface LinkData {
    url: string;
    target: string | null;
    alt: string | null;
}
