export interface Folder {
  id: string;
  name: string;
  parentId: string | null;
  fileCount: number;
  hasChildren: boolean;
  depth: number;
  createdAt: string;
}

export interface FolderAncestor {
  id: string;
  name: string;
}

export interface CreateFolderDto {
  name: string;
  parentId?: string | null;
}

export interface UpdateFolderDto {
  name: string;
}
