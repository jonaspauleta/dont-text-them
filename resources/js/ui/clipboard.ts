/**
 * Writes `text` to the clipboard, and says whether it got there. In-app browsers often have no clipboard at all, and a
 * missing one is a no like a refusal, so the caller has one fallback for both.
 */
export async function writeToClipboard(text: string, clipboard: Clipboard | undefined): Promise<boolean> {
    if (clipboard === undefined) return false;
    try {
        await clipboard.writeText(text);

        return true;
    } catch {
        return false;
    }
}
