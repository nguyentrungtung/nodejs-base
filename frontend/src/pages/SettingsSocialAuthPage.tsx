import { PageHeader } from '@shared/ui/page-header';
import { SettingsSubNav } from '@features/settings/SettingsSubNav';
import { SocialAuthConfigForm } from '@features/settings/SocialAuthConfigForm';

export function SettingsSocialAuthPage() {
  return (
    <div className="space-y-2">
      <PageHeader title="Cài đặt" description="Quản lý cấu hình hệ thống" />
      <SettingsSubNav />
      <SocialAuthConfigForm />
    </div>
  );
}
