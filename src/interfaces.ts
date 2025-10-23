export interface Author {
    id: string;
    name: string;
    avatar?: string;
    bio?: string;
    website?: string;
    github?: string;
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
    previewImage?: string;
    githubRepo: string;
    tags?: string[];
    createdAt?: string;
    isFeatured?: boolean;
    supportedVersions?: number[];
    stars?: number;
    readmeUrl?: string;
    updatedAt?: string;
}

export interface PluginWithAuthor extends Plugin {
    author: Author;
}
