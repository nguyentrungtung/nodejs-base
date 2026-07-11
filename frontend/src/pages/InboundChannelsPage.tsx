import { useState } from 'react';
import { PageHeader } from '@shared/ui/page-header';
import { Button } from '@shared/ui/button';
import { Can } from '@shared/ui/Can';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@shared/ui/dialog';
import { ChannelList } from '@features/inbound-channels/ui/ChannelList';
import { ChannelForm } from '@features/inbound-channels/ui/ChannelForm';

export function InboundChannelsPage() {
  const [showCreate, setShowCreate] = useState(false);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Inbound Channels"
        description="Receive events from external partners via signed webhook endpoints"
      >
        <Can permission="webhook.channel.create">
          <Button size="sm" onClick={() => setShowCreate(true)}>+ New Channel</Button>
        </Can>
      </PageHeader>

      <ChannelList />

      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent>
          <DialogHeader><DialogTitle>New Inbound Channel</DialogTitle></DialogHeader>
          <ChannelForm onClose={() => setShowCreate(false)} />
        </DialogContent>
      </Dialog>
    </div>
  );
}
