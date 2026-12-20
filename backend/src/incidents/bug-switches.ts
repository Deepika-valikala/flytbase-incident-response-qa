export type BugName =
  | 'duplicate-join'
  | 'observation-sync'
  | 'close-incident';

export type BugSwitches = Record<BugName, boolean>;

export class BugController {
  private switches: BugSwitches = {
    'duplicate-join': false,
    'observation-sync': false,
    'close-incident': false,
  };

  getAll(): BugSwitches {
    return { ...this.switches };
  }

  set(name: BugName, enabled: boolean): BugSwitches {
    this.switches[name] = enabled;
    return this.getAll();
  }

  isEnabled(name: BugName): boolean {
    return this.switches[name];
  }

  reset(): BugSwitches {
    this.switches = {
      'duplicate-join': false,
      'observation-sync': false,
      'close-incident': false,
    };

    return this.getAll();
  }
}