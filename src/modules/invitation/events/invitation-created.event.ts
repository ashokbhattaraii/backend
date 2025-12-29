import type { InvitationWithRelations } from '../invitation.interface';

export class InvitationCreatedEvent {
  constructor(public invitation: InvitationWithRelations) {}
}
