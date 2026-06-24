import { useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PageHeader } from '@shared/ui/page-header';
import { BreadcrumbNav } from '@shared/ui/BreadcrumbNav';
import { EditUserForm } from '@features/user-management/EditUserForm';

export function EditUserPage() {
  const { id } = useParams<{ id: string }>();
  const { t } = useTranslation();

  if (!id) return <p className="text-muted-foreground">Invalid user ID.</p>;

  return (
    <div className="space-y-6">
      <BreadcrumbNav
        items={[
          { label: t('ui.users.title'), href: '/users' },
          { label: t('ui.common.edit') },
        ]}
      />
      <PageHeader title={t('ui.users.editTitle')} description={t('ui.users.editDesc')} />
      <EditUserForm userId={id} />
    </div>
  );
}
