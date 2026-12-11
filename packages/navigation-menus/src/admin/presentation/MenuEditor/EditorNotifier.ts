/** A toast's button, such as "Change mode" on the sync mode toast. */
export interface EditorNotifierAction {
    text: string;
    onClick(): void;
}

/** What the editor tells the user; the view supplies it once through `setNotifier`. */
export interface EditorNotifier {
    success(message: string): void;
    error(message: string): void;
    errorWithAction(message: string, action: EditorNotifierAction): void;
    info(title: string, message: string): void;
    infoWithAction(title: string, message: string, action: EditorNotifierAction): void;
    copyText(text: string): Promise<void>;
}
