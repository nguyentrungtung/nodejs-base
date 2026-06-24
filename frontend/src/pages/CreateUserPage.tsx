import { useTranslation } from 'react-i18next';
import { PageHeader } from '@shared/ui/page-header';
import { BreadcrumbNav } from '@shared/ui/BreadcrumbNav';
import { CreateUserForm } from '@features/user-management/CreateUserForm';

export function CreateUserPage() {
  const { t } = useTranslation();
  return (
    <div className="space-y-6">
      <BreadcrumbNav
        items={[
          { label: t('ui.users.title'), href: '/users' },
          { label: t('ui.common.addNew') },
        ]}
      />
      <PageHeader title={t('ui.users.createTitle')} description={t('ui.users.createDesc')} />
      <CreateUserForm />
    </div>
  );
}
