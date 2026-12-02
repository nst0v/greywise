import * as migration_20261129_104530_foundation from './20261129_104530_foundation';
import * as migration_20261129_111009_localization from './20261129_111009_localization';
import * as migration_20261202_223536_site_settings from './20261202_223536_site_settings';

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
  {
    up: migration_20261202_223536_site_settings.up,
    down: migration_20261202_223536_site_settings.down,
    name: '20261202_223536_site_settings',
  },
];
