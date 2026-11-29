import * as migration_20261129_104530_foundation from './20261129_104530_foundation';

export const migrations = [
  {
    up: migration_20261129_104530_foundation.up,
    down: migration_20261129_104530_foundation.down,
    name: '20261129_104530_foundation',
  },
];
