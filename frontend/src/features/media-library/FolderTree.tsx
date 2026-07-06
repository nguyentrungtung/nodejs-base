import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Folder,
  FolderOpen,
  FolderPlus,
  FolderPen,
  FolderInput,
  ChevronRight,
  ChevronDown,
  MoreVertical,
  Pencil,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@shared/ui/dropdown-menu';
import { Button } from '@shared/ui/button';
import { ConfirmDialog } from '@shared/ui/ConfirmDialog';
import { useFolders, useDeleteFolder, useUpdateFolder } from '@entities/folder/folder.api';
import { FolderCreateModal } from './FolderCreateModal';
import { FolderMoveModal } from './FolderMoveModal';
import type { Folder as FolderType } from '@entities/folder/folder.types';

const FOLDER_MAX_DEPTH = 10;

interface RecursiveFolderItemProps {
  folder: FolderType;
  depth: number;
  maxDepth: number;
  selectedFolderId: string | null;
  onSelect: (id: string) => void;
  onCreateChild: (parentId: string, parentName: string) => void;
}

function RecursiveFolderItem({
  folder,
  depth,
  maxDepth,
  selectedFolderId,
  onSelect,
  onCreateChild,
}: RecursiveFolderItemProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [nameVal, setNameVal] = useState(folder.name);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [movingFolder, setMovingFolder] = useState(false);

  const updateFolder = useUpdateFolder(folder.id);
  const deleteFolder = useDeleteFolder(folder.id);

  const { data: children = [], isLoading: loadingChildren } = useFolders(
    isExpanded ? folder.id : undefined
  );

  const isSelected = selectedFolderId === folder.id;
  const atMaxDepth = depth + 1 >= maxDepth;
  const indent = depth * 16;
  const showExpander = folder.hasChildren || (isExpanded && children.length > 0);

  async function handleRename() {
    const trimmed = nameVal.trim();
    if (!trimmed || trimmed === folder.name) {
      setRenaming(false);
      return;
    }
    try {
      await updateFolder.mutateAsync({ name: trimmed });
      toast.success('Đổi tên thư mục thành công');
    } catch {
      toast.error('Đổi tên thất bại');
      setNameVal(folder.name);
    }
    setRenaming(false);
  }

  async function handleDeleteConfirmed() {
    try {
      await deleteFolder.mutateAsync();
      toast.success('Đã xóa thư mục');
      setConfirmDelete(false);
    } catch {
      toast.error('Xóa thư mục thất bại');
    }
  }

  function handleToggleExpand(e: React.MouseEvent) {
    e.stopPropagation();
    setIsExpanded((v) => !v);
  }

  return (
    <>
      <div
          className={`group flex items-center gap-1 pr-1 py-1 rounded cursor-pointer text-sm transition-colors ${
          isSelected ? 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400 font-medium' : 'hover:bg-muted text-foreground'
        }`}
        style={{ paddingLeft: `${indent + 8}px` }}
        onClick={() => onSelect(folder.id)}
      >
        {/* Expand/collapse chevron */}
        <span
          className="shrink-0 w-4 h-4 flex items-center justify-center"
          onClick={showExpander ? handleToggleExpand : undefined}
        >
          {showExpander ? (
            isExpanded ? (
              <ChevronDown size={12} className="text-gray-400" />
            ) : (
              <ChevronRight size={12} className="text-gray-400" />
            )
          ) : null}
        </span>

        {/* Folder icon */}
        {isSelected ? (
          <FolderOpen size={15} className="shrink-0 text-blue-500" />
        ) : (
          <Folder size={15} className="shrink-0 text-gray-400" />
        )}

        {/* Name or rename input */}
        {renaming ? (
          <input
            autoFocus
            value={nameVal}
            onClick={(e) => e.stopPropagation()}
            onChange={(e) => setNameVal(e.target.value)}
            onBlur={handleRename}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleRename();
              if (e.key === 'Escape') {
                setNameVal(folder.name);
                setRenaming(false);
              }
            }}
            className="flex-1 min-w-0 text-sm border rounded px-1 py-0.5 outline-none ring-1 ring-blue-400"
          />
        ) : (
          <>
            <span className="flex-1 min-w-0 truncate">{folder.name}</span>
            {folder.fileCount !== undefined && (
              <span className="text-xs text-muted-foreground px-1.5 py-0.5 rounded-full bg-muted/80 mr-1">{folder.fileCount}</span>
            )}
          </>
        )}

        {/* 3-dot context menu */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
            <button className="opacity-0 group-hover:opacity-100 rounded p-0.5 hover:bg-muted transition-opacity">
              <MoreVertical size={13} />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-52">
            {atMaxDepth ? (
              <div
                className="flex items-center rounded-sm px-2 py-1.5 text-sm select-none text-muted-foreground cursor-not-allowed"
                title={`Đã đạt giới hạn ${maxDepth} cấp thư mục`}
              >
                <FolderPen size={14} className="mr-2" />
                Tạo thư mục con
                <span className="ml-auto text-xs">Tối đa {maxDepth}</span>
              </div>
            ) : (
              <DropdownMenuItem onClick={() => onCreateChild(folder.id, folder.name)}>
                <FolderPen size={14} className="mr-2" />
                Tạo thư mục con
              </DropdownMenuItem>
            )}
            <DropdownMenuItem onClick={() => setRenaming(true)}>
              <Pencil size={14} className="mr-2" />
              Đổi tên
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setMovingFolder(true)}>
              <FolderInput size={14} className="mr-2" />
              Di chuyển thư mục
            </DropdownMenuItem>
            <DropdownMenuItem
              className="text-red-600"
              onClick={() => setConfirmDelete(true)}
            >
              <Trash2 size={14} className="mr-2" />
              Xóa
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Lazy-loaded children */}
      {isExpanded && (
        <div>
          {loadingChildren && (
            <div
              className="py-1 text-xs text-gray-400"
              style={{ paddingLeft: `${indent + 28}px` }}
            >
              Đang tải...
            </div>
          )}
          {children.map((child) => (
            <RecursiveFolderItem
              key={child.id}
              folder={child}
              depth={depth + 1}
              maxDepth={maxDepth}
              selectedFolderId={selectedFolderId}
              onSelect={onSelect}
              onCreateChild={onCreateChild}
            />
          ))}
        </div>
      )}

      {movingFolder && (
        <FolderMoveModal
          folder={folder}
          onClose={() => setMovingFolder(false)}
        />
      )}

      <ConfirmDialog
        open={confirmDelete}
        title={`Xóa thư mục "${folder.name}"?`}
        description={
          folder.hasChildren
            ? 'Tất cả thư mục con sẽ bị xóa. File bên trong sẽ được chuyển về thư mục gốc. Hành động này không thể hoàn tác.'
            : 'File bên trong sẽ được chuyển về thư mục gốc. Hành động này không thể hoàn tác.'
        }
        confirmLabel="Xóa thư mục"
        cancelLabel="Hủy"
        destructive
        loading={deleteFolder.isPending}
        onConfirm={handleDeleteConfirmed}
        onCancel={() => setConfirmDelete(false)}
      />
    </>
  );
}

interface Props {
  selectedFolderId: string | null;
  onSelectFolder: (id: string | null) => void;
  maxDepth?: number;
}

export function FolderTree({ selectedFolderId, onSelectFolder, maxDepth = FOLDER_MAX_DEPTH }: Props) {
  const { data: rootFolders = [], isLoading } = useFolders(null);
  const { t } = useTranslation();
  const [createModal, setCreateModal] = useState<{
    parentId: string | null;
    parentName?: string;
  } | null>(null);

  if (isLoading) {
    return <div className="p-3 text-sm text-gray-400">Đang tải...</div>;
  }

  return (
    <div className="flex flex-col gap-0.5">
      {/* Root "All files" */}
      <div
          className={`flex items-center gap-2 px-2 py-1.5 rounded cursor-pointer text-sm transition-colors ${
          selectedFolderId === null
            ? 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400 font-medium'
            : 'hover:bg-muted text-foreground'
        }`}
        onClick={() => onSelectFolder(null)}
      >
        <span className="w-4 shrink-0" />
        <Folder size={15} className="shrink-0 text-gray-500" />
        <span className="flex-1">{t('ui.media.allFiles')}</span>
      </div>

      {rootFolders.map((folder) => (
        <RecursiveFolderItem
          key={folder.id}
          folder={folder}
          depth={0}
          maxDepth={maxDepth}
          selectedFolderId={selectedFolderId}
          onSelect={(id) => onSelectFolder(id)}
          onCreateChild={(parentId, parentName) => setCreateModal({ parentId, parentName })}
        />
      ))}

      <Button
        variant="ghost"
        size="sm"
        className="mt-1 justify-start text-gray-500 hover:text-gray-700"
        onClick={() => setCreateModal({ parentId: null })}
      >
        <FolderPlus size={14} className="mr-1.5" />
        {t('ui.media.createFolder')}
      </Button>

      {createModal !== null && (
        <FolderCreateModal
          parentId={createModal.parentId}
          parentFolderName={createModal.parentName}
          onClose={() => setCreateModal(null)}
        />
      )}
    </div>
  );
}
