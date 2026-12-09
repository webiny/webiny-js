/** What the editor tells the user; the view supplies it once through `setNotifier`. */
export interface EditorNotifier {
    success(message: string): void;
    error(message: string): void;
    info(title: string, message: string): void;
    copyText(text: string): Promise<void>;
}
