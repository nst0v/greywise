import * as migration_20261129_104530_foundation from './20261129_104530_foundation';
import * as migration_20261129_111009_localization from './20261129_111009_localization';
import * as migration_20261202_223536_site_settings from './20261202_223536_site_settings';
import * as migration_20261203_001029_complete_portal_model from './20261203_001029_complete_portal_model';
import * as migration_20261203_001030_portal_indexes from './20261203_001030_portal_indexes';
import * as migration_20261203_154345_fan_identity from './20261203_154345_fan_identity';
import * as migration_20261203_154451_avatar_ownership from './20261203_154451_avatar_ownership';
import * as migration_20261203_154500_auth_setup from './20261203_154500_auth_setup';
import * as migration_20261203_163038_public_content from './20261203_163038_public_content';
import * as migration_20261203_163900_editorial_autosave from './20261203_163900_editorial_autosave';
import * as migration_20261203_182915_payments_engine from './20261203_182915_payments_engine';
import * as migration_20261203_184627_payment_reconciliation from './20261203_184627_payment_reconciliation';
import * as migration_20261203_191955_forum from './20261203_191955_forum';
import * as migration_20261203_191956_forum_data from './20261203_191956_forum_data';
import * as migration_20261203_202022_fan_creations from './20261203_202022_fan_creations';
import * as migration_20261203_202106_fan_upload_deletion from './20261203_202106_fan_upload_deletion';
import * as migration_20261203_202427_fan_jobs from './20261203_202427_fan_jobs';
import * as migration_20261203_202659_fan_month_job from './20261203_202659_fan_month_job';
import * as migration_20261203_205440_fractional_fan_video_duration from './20261203_205440_fractional_fan_video_duration';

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
  {
    up: migration_20261203_001029_complete_portal_model.up,
    down: migration_20261203_001029_complete_portal_model.down,
    name: '20261203_001029_complete_portal_model',
  },
  {
    up: migration_20261203_001030_portal_indexes.up,
    down: migration_20261203_001030_portal_indexes.down,
    name: '20261203_001030_portal_indexes',
  },
  {
    up: migration_20261203_154345_fan_identity.up,
    down: migration_20261203_154345_fan_identity.down,
    name: '20261203_154345_fan_identity',
  },
  {
    up: migration_20261203_154451_avatar_ownership.up,
    down: migration_20261203_154451_avatar_ownership.down,
    name: '20261203_154451_avatar_ownership',
  },
  {
    up: migration_20261203_154500_auth_setup.up,
    down: migration_20261203_154500_auth_setup.down,
    name: '20261203_154500_auth_setup',
  },
  {
    up: migration_20261203_163038_public_content.up,
    down: migration_20261203_163038_public_content.down,
    name: '20261203_163038_public_content',
  },
  {
    up: migration_20261203_163900_editorial_autosave.up,
    down: migration_20261203_163900_editorial_autosave.down,
    name: '20261203_163900_editorial_autosave',
  },
  {
    up: migration_20261203_182915_payments_engine.up,
    down: migration_20261203_182915_payments_engine.down,
    name: '20261203_182915_payments_engine',
  },
  {
    up: migration_20261203_184627_payment_reconciliation.up,
    down: migration_20261203_184627_payment_reconciliation.down,
    name: '20261203_184627_payment_reconciliation',
  },
  {
    up: migration_20261203_191955_forum.up,
    down: migration_20261203_191955_forum.down,
    name: '20261203_191955_forum',
  },
  {
    up: migration_20261203_191956_forum_data.up,
    down: migration_20261203_191956_forum_data.down,
    name: '20261203_191956_forum_data',
  },
  {
    up: migration_20261203_202022_fan_creations.up,
    down: migration_20261203_202022_fan_creations.down,
    name: '20261203_202022_fan_creations',
  },
  {
    up: migration_20261203_202106_fan_upload_deletion.up,
    down: migration_20261203_202106_fan_upload_deletion.down,
    name: '20261203_202106_fan_upload_deletion',
  },
  {
    up: migration_20261203_202427_fan_jobs.up,
    down: migration_20261203_202427_fan_jobs.down,
    name: '20261203_202427_fan_jobs',
  },
  {
    up: migration_20261203_202659_fan_month_job.up,
    down: migration_20261203_202659_fan_month_job.down,
    name: '20261203_202659_fan_month_job',
  },
  {
    up: migration_20261203_205440_fractional_fan_video_duration.up,
    down: migration_20261203_205440_fractional_fan_video_duration.down,
    name: '20261203_205440_fractional_fan_video_duration',
  },
];
