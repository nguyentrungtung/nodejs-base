export interface FolderNode {
  id: string;
  name: string;
  parentId: string | null;
  fileCount: number;
  hasChildren: boolean;
  depth: number;
  createdAt: Date;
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

export interface MoveFolderDto {
  targetParentId: string | null;
}
