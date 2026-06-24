import { useState, useRef, useEffect } from 'react';
import { toast } from 'sonner';
import { useUpdateFile } from '@entities/file/file.api';
import type { FileMeta } from '@entities/file/file.types';
import { useTranslation } from 'react-i18next';

interface Props {
  file: FileMeta;
  onDone: () => void;
}

export function FileRenameInline({ file, onDone }: Props) {
  const [value, setValue] = useState(file.originalName);
  const inputRef = useRef<HTMLInputElement>(null);
  const updateFile = useUpdateFile(file.id);
  const { t } = useTranslation();

  useEffect(() => {
    inputRef.current?.select();
  }, []);

  async function commit() {
    const trimmed = value.trim();
    if (!trimmed) { onDone(); return; }
    if (trimmed === file.originalName) { onDone(); return; }
    if (trimmed.length > 255) {
      toast.error(t('ui.media.fileNameMax', 'Tên file tối đa 255 ký tự'));
      return;
    }
    try {
      await updateFile.mutateAsync({ originalName: trimmed });
      toast.success(t('ui.media.renameSuccess', 'Đã đổi tên file'));
      onDone();
    } catch {
      toast.error(t('ui.media.renameFailed', 'Đổi tên thất bại'));
      onDone();
    }
  }

  return (
    <input
      ref={inputRef}
      value={value}
      onChange={(e) => setValue(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') commit();
        if (e.key === 'Escape') onDone();
      }}
      onClick={(e) => e.stopPropagation()}
      className="w-full text-xs border border-blue-400 rounded px-1 py-0.5 outline-none"
    />
  );
}
