import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PageHeader } from '@shared/ui/page-header';
import { Button } from '@shared/ui/button';
import { Can } from '@shared/ui/Can';
import { UserTable } from '@features/user-management/UserTable';

export function UsersPage() {
  const navigate = useNavigate();
  const { t } = useTranslation();

  return (
    <div className="space-y-6">
      <PageHeader title={t('ui.users.title')} description={t('ui.users.description')}>
        <Can permission="user.create">
          <Button size="sm" onClick={() => navigate('/users/new')}>
            + {t('ui.users.addUser')}
          </Button>
        </Can>
      </PageHeader>
      <UserTable />
    </div>
  );
}
