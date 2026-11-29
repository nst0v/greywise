import * as migration_20261129_104530_foundation from './20261129_104530_foundation';
import * as migration_20261129_111009_localization from './20261129_111009_localization';

export const migrations = [
  {
    up: migration_20261129_104530_foundation.up,
    down: migration_20261129_104530_foundation.down,
    name: '20261129_104530_foundation',
  },
  {
    up: migration_20261129_111009_localization.up,
    down: migration_20261129_111009_localization.down,
    name: '20261129_111009_localization',
  },
];
