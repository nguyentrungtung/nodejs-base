import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PageHeader } from '@shared/ui/page-header';
import { Button } from '@shared/ui/button';
import { Can } from '@shared/ui/Can';
import { RoleTable } from '@features/role-management/RoleTable';

export function RolesPage() {
  const navigate = useNavigate();
  const { t } = useTranslation();

  return (
    <div className="space-y-6">
      <PageHeader title={t('ui.roles.title')} description={t('ui.roles.description')}>
        <Can permission="role.create">
          <Button size="sm" onClick={() => navigate('/roles/new')}>
            + {t('ui.roles.addRole')}
          </Button>
        </Can>
      </PageHeader>
      <RoleTable />
    </div>
  );
}
