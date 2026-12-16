import type { LibraryPublicationIssue } from "./publication";

export interface LibraryComplementaryMaterial {
  id: number;
  title: string;
  fileName: string;
  mime: string;
  bytes: number;
  versionId: string;
  cover: boolean;
}

export type LibraryPrivacy = "public" | "private" | "unlisted";
export interface LibraryFolder {
  id: number;
  name: string;
  count: number;
  bytes?: number;
  modifiedAt?: string | null;
  active?: boolean;
  subcategories: {
    id: number;
    name: string;
    count: number;
    bytes?: number;
    modifiedAt?: string | null;
    active?: boolean;
  }[];
}
export interface LibraryFile {
  fileName?: string | null;
  mime?: string | null;
  publicationIssues?: LibraryPublicationIssue[];
  privacy?: LibraryPrivacy;
  id: number;
  title: string;
  description: string;
  tags: string;
  active: boolean;
  archived: boolean;
  updatedAt: string | null;
  createdAt?: string | null;
  modifiedAt?: string | null;
  publishedAt: string | null;
  subcategoryId: number | null;
  subcategoryIds?: number[];
  categoryIds?: number[];
  categoryId: number | null;
  categoryName: string;
  subcategoryName: string;
  cover: boolean;
  versionId: string | null;
  version: number | null;
  bytes: number;
}
export interface LibraryVersion {
  id: string;
  number: number;
  name: string;
  bytes: number;
  createdAt: string;
  active: boolean;
}
export interface LibraryCatalog {
  folders: LibraryFolder[];
  files: LibraryFile[];
  total: number;
  page: number;
}
export interface LibraryComment {
  id: number;
  parentId: number | null;
  author: string;
  text: string;
  hidden: boolean;
  pinned: boolean;
  createdAt: string;
  likes: number;
  dislikes: number;
  reaction: string | null;
}
export type LibraryCommand =
  | {
      action: "visibility";
      id: number;
      privacy: LibraryPrivacy;
      requestId: string;
    }
  | { action: "create"; title: string }
  | { action: "select-cover"; id: number; uploadId: string }
  | { action: "remove-cover"; id: number; uploadId: string }
  | {
      action: "save";
      id: number;
      title: string;
      description: string;
      tags: string;
      subcategoryId?: number | null;
      subcategoryIds?: number[];
    }
  | {
      action: "publish" | "unpublish" | "archive" | "unarchive" | "delete";
      id: number;
      requestId: string;
    }
  | {
      action: "restore" | "remove-version";
      id: number;
      versionId: string;
      requestId: string;
    }
  | {
      action: "upload";
      id: number;
      requestId: string;
      kind: "pdf" | "cover";
      name: string;
      mime: string;
      bytes: number;
    }
  | { action: "complete"; id: number; uploadId: string };
export type CommentCommand =
  | { action: "comment"; text: string; parentId: number | null }
  | { action: "react"; commentId: number; reaction: "like" | "dislike" | null }
  | { action: "hide" | "pin"; commentId: number; value: boolean };

export interface LibraryCommentsPage {
  comments: LibraryComment[];
  more: boolean;
  total: number;
  totalPages: number;
  page: number;
}
