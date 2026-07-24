export interface Author {
    id: string;
    name: string;
    github: string;
    avatar?: string;
    bio?: string;
    website?: string;
    twitter?: string;
    bluesky?: string;
    linkedin?: string;
    dribbble?: string;
}

export interface Plugin {
    id: string;
    name: string;
    authorId: string;
    description: string;
    githubRepo: string;
    previewImage?: string | null;
    previewImageDark?: string | null;
    tags?: string[];
    createdAt?: string;
    isFeatured?: boolean;
    supportedVersions?: number[];
    stars?: number;
    readmeUrl?: string | null;
    error?: string;
    updatedAt?: string;
}

export interface PluginWithAuthor extends Plugin {
    author: Author;
}
