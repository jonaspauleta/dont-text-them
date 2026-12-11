const REPOSITORY = 'https://github.com/jonaspauleta/dont-text-them';

/** The address of a file in the public repository. */
export const onGitHub = (path: string): string => `${REPOSITORY}/blob/main/${path}`;

export const REPOSITORY_URL = REPOSITORY;
