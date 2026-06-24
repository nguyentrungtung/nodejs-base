import { PageHeader } from '@shared/ui/page-header';
import { SettingsSubNav } from '@features/settings/SettingsSubNav';
import { EmailConfigForm } from '@features/settings/EmailConfigForm';

export function SettingsEmailPage() {
  return (
    <div className="space-y-2">
      <PageHeader title="Cài đặt" description="Quản lý cấu hình hệ thống" />
      <SettingsSubNav />
      <EmailConfigForm />
    </div>
  );
}
