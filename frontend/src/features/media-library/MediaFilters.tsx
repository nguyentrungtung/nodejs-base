import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Search, Grid2X2, List } from 'lucide-react';
import { Input } from '@shared/ui/input';
import { Button } from '@shared/ui/button';
import { Tabs, TabsList, TabsTrigger } from '@shared/ui/tabs';
import type { FileCategory } from '@entities/file/file.types';

export type ViewMode = 'grid' | 'list';

interface Props {
  search: string;
  onSearchChange: (v: string) => void;
  category: FileCategory;
  onCategoryChange: (c: FileCategory) => void;
  viewMode: ViewMode;
  onViewModeChange: (m: ViewMode) => void;
}

export function MediaFilters({
  search,
  onSearchChange,
  category,
  onCategoryChange,
  viewMode,
  onViewModeChange,
}: Props) {
  const [localSearch, setLocalSearch] = useState(search);
  const { t } = useTranslation();

  useEffect(() => {
    const t = setTimeout(() => onSearchChange(localSearch), 400);
    return () => clearTimeout(t);
  }, [localSearch, onSearchChange]);

  return (
    <div className="flex items-center gap-3 flex-wrap">
      <div className="relative flex-1 min-w-[200px]">
        <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
        <Input
          value={localSearch}
          onChange={(e) => setLocalSearch(e.target.value)}
          placeholder={t('ui.media.searchPlaceholder')}
          className="pl-8 h-8 text-sm"
        />
      </div>

      <Tabs value={category} onValueChange={(v: string) => onCategoryChange(v as FileCategory)}>
        <TabsList className="h-8">
          <TabsTrigger value="all" className="text-xs px-3">{t('ui.media.filterAll', 'Tất cả')}</TabsTrigger>
          <TabsTrigger value="image" className="text-xs px-3">{t('ui.media.filterImages', 'Ảnh')}</TabsTrigger>
          <TabsTrigger value="video" className="text-xs px-3">{t('ui.media.filterVideos', 'Video')}</TabsTrigger>
          <TabsTrigger value="audio" className="text-xs px-3">{t('ui.media.filterAudio', 'Audio')}</TabsTrigger>
          <TabsTrigger value="document" className="text-xs px-3">{t('ui.media.filterDocuments', 'Tài liệu')}</TabsTrigger>
        </TabsList>
      </Tabs>

      <div className="flex gap-1">
        <Button
          variant={viewMode === 'grid' ? 'default' : 'outline'}
          size="icon"
          className="h-8 w-8"
          onClick={() => onViewModeChange('grid')}
          title="Dạng lưới"
        >
          <Grid2X2 size={14} />
        </Button>
        <Button
          variant={viewMode === 'list' ? 'default' : 'outline'}
          size="icon"
          className="h-8 w-8"
          onClick={() => onViewModeChange('list')}
          title="Dạng danh sách"
        >
          <List size={14} />
        </Button>
      </div>
    </div>
  );
}
