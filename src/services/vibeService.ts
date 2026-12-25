import { VibeSpaceBackendAdapter } from './repositories/interfaces';
import { localFoundationAdapter } from './repositories/localFoundationRepository';

/**
 * Centralny punkt dostępu do warstwy danych VibeSpace.
 * W kolejnym etapie wystarczy podmienić implementację adaptera na Firebase Firestore/Auth/Storage,
 * bez konieczności modyfikowania komponentów interfejsu użytkownika.
 */
class VibeService {
  private adapter: VibeSpaceBackendAdapter;

  constructor(adapter: VibeSpaceBackendAdapter) {
    this.adapter = adapter;
  }

  get providerName(): string {
    return this.adapter.providerName;
  }

  get vibes() {
    return this.adapter.vibes;
  }

  get activities() {
    return this.adapter.activities;
  }

  get profile() {
    return this.adapter.profile;
  }

  simulateNextError(): void {
    this.adapter.simulateNextFailure();
  }
}

export const vibeService = new VibeService(localFoundationAdapter);
