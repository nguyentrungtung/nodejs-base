import * as lUwebhookRepo from './webhook.repository';

export async function getUwebhookById(id: string) {
  return lUwebhookRepo.findById(id);
}
