import { useTranslation } from 'react-i18next';
import { usePublicSettings } from '@entities/settings/settings.api';
import { Wrench } from 'lucide-react';
import { Button } from '@shared/ui/button';
import { useNavigate } from 'react-router-dom';

export function MaintenancePage() {
  const { t } = useTranslation();
  const { data: publicSettings } = usePublicSettings();
  const navigate = useNavigate();

  const maintenanceMessage =
    publicSettings?.['system.maintenance_message'] ||
    'Hệ thống đang được bảo trì. Vui lòng quay lại sau.';

  const isMaintenanceMode = publicSettings?.['system.maintenance_mode'] === true;

  return (
    <div className="flex h-screen w-full flex-col items-center justify-center bg-gray-50 px-4 text-center">
      <div className="mb-8 rounded-full bg-blue-100 p-6">
        <Wrench className="h-16 w-16 text-blue-600" />
      </div>
      <h1 className="mb-4 text-4xl font-extrabold tracking-tight text-gray-900 sm:text-5xl">
        Bảo trì hệ thống
      </h1>
      <p className="mb-8 max-w-lg text-lg text-gray-600">
        {String(maintenanceMessage)}
      </p>
      <div className="flex gap-4">
        <Button
          variant="outline"
          onClick={() => window.location.reload()}
        >
          Thử lại
        </Button>
        {!isMaintenanceMode && (
          <Button onClick={() => navigate('/login')}>
            Đăng nhập
          </Button>
        )}
        <Button variant="ghost" onClick={() => navigate('/login')}>
          Quản trị viên
        </Button>
      </div>
    </div>
  );
}
