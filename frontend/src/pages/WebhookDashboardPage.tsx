import { useState } from 'react';
import { PageHeader } from '@shared/ui/page-header';
import { Button } from '@shared/ui/button';
import { Can } from '@shared/ui/Can';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@shared/ui/dialog';
import { WebhookList } from '@features/webhook-management/ui/WebhookList';
import { WebhookForm } from '@features/webhook-management/ui/WebhookForm';

export function WebhookDashboardPage() {
  const [showCreate, setShowCreate] = useState(false);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Webhooks"
        description="Manage outbound webhook endpoints and delivery logs"
      >
        <Can permission="webhook.create">
          <Button size="sm" onClick={() => setShowCreate(true)}>+ New Webhook</Button>
        </Can>
      </PageHeader>

      <WebhookList />

      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent>
          <DialogHeader><DialogTitle>New Webhook Endpoint</DialogTitle></DialogHeader>
          <WebhookForm onClose={() => setShowCreate(false)} />
        </DialogContent>
      </Dialog>
    </div>
  );
}
