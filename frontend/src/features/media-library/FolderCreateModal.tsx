import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@shared/ui/dialog';
import { Input } from '@shared/ui/input';
import { Button } from '@shared/ui/button';
import { Label } from '@shared/ui/label';
import { useCreateFolder } from '@entities/folder/folder.api';

interface Props {
  parentId: string | null;
  parentFolderName?: string;
  onClose: () => void;
}

export function FolderCreateModal({ parentId, parentFolderName, onClose }: Props) {
  const createFolder = useCreateFolder();
  const { t } = useTranslation();

  const createFolderSchema = z.object({
    name: z
      .string()
      .min(1, t('ui.media.folderNameRequired', 'Tên thư mục không được để trống'))
      .max(100, t('ui.media.folderNameMax', 'Tên thư mục tối đa 100 ký tự'))
      .regex(/^[^/\\:*?"<>|]+$/, t('ui.media.folderNameInvalid', 'Tên thư mục chứa ký tự không hợp lệ')),
  });
  
  type FormData = z.infer<typeof createFolderSchema>;

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({ resolver: zodResolver(createFolderSchema) });

  async function onSubmit(data: FormData) {
    try {
      await createFolder.mutateAsync({ name: data.name, parentId: parentId ?? undefined });
      toast.success(t('ui.media.createFolderSuccess', 'Đã tạo thư mục "{{name}}"', { name: data.name }));
      onClose();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      if (msg?.includes('đã tồn tại') || msg?.includes('already exists')) {
        toast.error(t('ui.media.folderExists', 'Thư mục với tên này đã tồn tại'));
      } else if (msg?.includes('giới hạn') || msg?.includes('FOLDER_DEPTH_EXCEEDED')) {
        toast.error(msg ?? t('ui.media.folderDepthExceeded', 'Đã đạt giới hạn độ sâu thư mục'));
      } else {
        toast.error(t('ui.media.createFolderFailed', 'Tạo thư mục thất bại'));
      }
    }
  }

  return (
    <Dialog open onOpenChange={(isOpen: boolean) => !isOpen && onClose()}>
      <DialogContent className="sm:max-w-[400px]">
        <DialogHeader>
          <DialogTitle>
            {parentFolderName ? t('ui.media.createSubFolder', 'Tạo thư mục con trong "{{name}}"', { name: parentFolderName }) : t('ui.media.createFolderNew', 'Tạo thư mục mới')}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4 py-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="folder-name">{t('ui.media.folderName', 'Tên thư mục')}</Label>
            <Input
              id="folder-name"
              autoFocus
              placeholder={t('ui.media.folderNamePlaceholder', 'VD: Ảnh sản phẩm')}
              {...register('name')}
            />
            {errors.name && (
              <p className="text-xs text-red-500">{errors.name.message}</p>
            )}
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>
              {t('ui.common.cancel', 'Hủy')}
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? t('ui.media.creating', 'Đang tạo...') : t('ui.media.createFolderBtn', 'Tạo thư mục')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
