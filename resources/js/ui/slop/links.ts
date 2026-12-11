const REPOSITORY = 'https://github.com/jonaspauleta/dont-text-them';

/** The address of a file in the public repository. */
export const onGitHub = (path: string): string => `${REPOSITORY}/blob/main/${path}`;

/** The build facts this build was compiled with. The repository's copy is committed after the revision it describes. */
export const BUILD_FACTS = '/slop/build.json';
