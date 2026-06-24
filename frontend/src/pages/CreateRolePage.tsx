import { useTranslation } from 'react-i18next';
import { PageHeader } from '@shared/ui/page-header';
import { BreadcrumbNav } from '@shared/ui/BreadcrumbNav';
import { RoleForm } from '@features/role-management/RoleForm';

export function CreateRolePage() {
  const { t } = useTranslation();
  return (
    <div className="space-y-6">
      <BreadcrumbNav
        items={[
          { label: t('ui.roles.title'), href: '/roles' },
          { label: t('ui.common.addNew') },
        ]}
      />
      <PageHeader title={t('ui.roles.createTitle')} description={t('ui.roles.createDesc')} />
      <RoleForm mode="create" />
    </div>
  );
}
