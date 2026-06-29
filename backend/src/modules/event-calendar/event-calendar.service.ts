import * as lUeventUcalendarRepo from './event-calendar.repository';

export async function getUeventUcalendarById(id: string) {
  return lUeventUcalendarRepo.findById(id);
}
