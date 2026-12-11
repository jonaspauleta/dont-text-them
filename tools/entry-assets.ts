export interface ManifestChunk {
    file: string;
    css?: string[];
    imports?: string[];
}

export type Manifest = Record<string, ManifestChunk>;

export function entryAssets(manifest: Manifest, entries: string[]): string[] {
    const assets = new Set<string>();
    const visited = new Set<string>();

    const visit = (key: string): void => {
        if (visited.has(key)) {
            return;
        }
        visited.add(key);

        const chunk = manifest[key];
        if (chunk === undefined) {
            throw new Error(`The build manifest has no entry for ${key}.`);
        }

        assets.add(chunk.file);
        chunk.css?.forEach((file) => assets.add(file));
        chunk.imports?.forEach(visit);
    };

    entries.forEach(visit);

    return [...assets];
}
