import manifest from '../package.json' with { type: 'json' };

/** Version of this installation, independent of the game release and database schema. */
export const sdkVersion: string = manifest.version;
