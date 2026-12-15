import * as migration_20261129_104530_foundation from './20261129_104530_foundation';
import * as migration_20261129_111009_localization from './20261129_111009_localization';
import * as migration_20261202_223536_site_settings from './20261202_223536_site_settings';
import * as migration_20261203_001029_complete_portal_model from './20261203_001029_complete_portal_model';
import * as migration_20261203_001030_portal_indexes from './20261203_001030_portal_indexes';
import * as migration_20261203_001031_editorial_trash_compat from './20261203_001031_editorial_trash_compat';
import * as migration_20261203_001032_demo_marker_compat from './20261203_001032_demo_marker_compat';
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
import * as migration_20261203_221239_rewards_fan_hub from './20261203_221239_rewards_fan_hub';
import * as migration_20261203_221240_rewards_catalog from './20261203_221240_rewards_catalog';
import * as migration_20261203_223551_xp_event_subject_keys from './20261203_223551_xp_event_subject_keys';
import * as migration_20261204_000001_reward_purchase_sequence from './20261204_000001_reward_purchase_sequence';
import * as migration_20261204_000002_ticket_claim_unique from './20261204_000002_ticket_claim_unique';
import * as migration_20261204_064452_community_safety from './20261204_064452_community_safety';
import * as migration_20261204_064453_legal_drafts from './20261204_064453_legal_drafts';
import * as migration_20261204_064454_safety_catalog from './20261204_064454_safety_catalog';
import * as migration_20261204_065125_safety_appeal_delivery from './20261204_065125_safety_appeal_delivery';
import * as migration_20261204_081422_shop_merch from './20261204_081422_shop_merch';
import * as migration_20261204_090717_notifications from './20261204_090717_notifications';
import * as migration_20261204_100217_artist_control_center from './20261204_100217_artist_control_center';
import * as migration_20261204_123913_presentation_demo from './20261204_123913_presentation_demo';
import * as migration_20261204_170000_legal_text_publication from './20261204_170000_legal_text_publication';
import * as migration_20261212_105827_fan_blog_community from './20261212_105827_fan_blog_community';
import * as migration_20261214_085956_fan_map_pins from './20261214_085956_fan_map_pins';
import * as migration_20261214_095342_fan_map_pin_color from './20261214_095342_fan_map_pin_color';
import * as migration_20261214_111522_fashion_awards from './20261214_111522_fashion_awards';
import * as migration_20261214_111709_fan_pin_stories from './20261214_111709_fan_pin_stories';
import * as migration_20261214_134700_fan_map_medal from './20261214_134700_fan_map_medal';
import * as migration_20261214_155456_private_registration_profile from './20261214_155456_private_registration_profile';
import * as migration_20261214_160631_private_telegram_handle from './20261214_160631_private_telegram_handle';
import * as migration_20261214_160850_profile_social_awards from './20261214_160850_profile_social_awards';
import * as migration_20261215_082323_profile_visibility from './20261215_082323_profile_visibility';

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
    up: migration_20261203_001031_editorial_trash_compat.up,
    down: migration_20261203_001031_editorial_trash_compat.down,
    name: '20261203_001031_editorial_trash_compat',
  },
  {
    up: migration_20261203_001032_demo_marker_compat.up,
    down: migration_20261203_001032_demo_marker_compat.down,
    name: '20261203_001032_demo_marker_compat',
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
  {
    up: migration_20261203_221239_rewards_fan_hub.up,
    down: migration_20261203_221239_rewards_fan_hub.down,
    name: '20261203_221239_rewards_fan_hub',
  },
  {
    up: migration_20261203_221240_rewards_catalog.up,
    down: migration_20261203_221240_rewards_catalog.down,
    name: '20261203_221240_rewards_catalog',
  },
  {
    up: migration_20261203_223551_xp_event_subject_keys.up,
    down: migration_20261203_223551_xp_event_subject_keys.down,
    name: '20261203_223551_xp_event_subject_keys',
  },
  {
    up: migration_20261204_000001_reward_purchase_sequence.up,
    down: migration_20261204_000001_reward_purchase_sequence.down,
    name: '20261204_000001_reward_purchase_sequence',
  },
  {
    up: migration_20261204_000002_ticket_claim_unique.up,
    down: migration_20261204_000002_ticket_claim_unique.down,
    name: '20261204_000002_ticket_claim_unique',
  },
  {
    up: migration_20261204_064452_community_safety.up,
    down: migration_20261204_064452_community_safety.down,
    name: '20261204_064452_community_safety',
  },
  {
    up: migration_20261204_064453_legal_drafts.up,
    down: migration_20261204_064453_legal_drafts.down,
    name: '20261204_064453_legal_drafts',
  },
  {
    up: migration_20261204_064454_safety_catalog.up,
    down: migration_20261204_064454_safety_catalog.down,
    name: '20261204_064454_safety_catalog',
  },
  {
    up: migration_20261204_065125_safety_appeal_delivery.up,
    down: migration_20261204_065125_safety_appeal_delivery.down,
    name: '20261204_065125_safety_appeal_delivery',
  },
  {
    up: migration_20261204_081422_shop_merch.up,
    down: migration_20261204_081422_shop_merch.down,
    name: '20261204_081422_shop_merch',
  },
  {
    up: migration_20261204_090717_notifications.up,
    down: migration_20261204_090717_notifications.down,
    name: '20261204_090717_notifications',
  },
  {
    up: migration_20261204_100217_artist_control_center.up,
    down: migration_20261204_100217_artist_control_center.down,
    name: '20261204_100217_artist_control_center',
  },
  {
    up: migration_20261204_123913_presentation_demo.up,
    down: migration_20261204_123913_presentation_demo.down,
    name: '20261204_123913_presentation_demo',
  },
  {
    up: migration_20261204_170000_legal_text_publication.up,
    down: migration_20261204_170000_legal_text_publication.down,
    name: '20261204_170000_legal_text_publication',
  },
  {
    up: migration_20261212_105827_fan_blog_community.up,
    down: migration_20261212_105827_fan_blog_community.down,
    name: '20261212_105827_fan_blog_community',
  },
  {
    up: migration_20261214_085956_fan_map_pins.up,
    down: migration_20261214_085956_fan_map_pins.down,
    name: '20261214_085956_fan_map_pins',
  },
  {
    up: migration_20261214_095342_fan_map_pin_color.up,
    down: migration_20261214_095342_fan_map_pin_color.down,
    name: '20261214_095342_fan_map_pin_color',
  },
  {
    up: migration_20261214_111522_fashion_awards.up,
    down: migration_20261214_111522_fashion_awards.down,
    name: '20261214_111522_fashion_awards',
  },
  {
    up: migration_20261214_111709_fan_pin_stories.up,
    down: migration_20261214_111709_fan_pin_stories.down,
    name: '20261214_111709_fan_pin_stories',
  },
  {
    up: migration_20261214_134700_fan_map_medal.up,
    down: migration_20261214_134700_fan_map_medal.down,
    name: '20261214_134700_fan_map_medal',
  },
  {
    up: migration_20261214_155456_private_registration_profile.up,
    down: migration_20261214_155456_private_registration_profile.down,
    name: '20261214_155456_private_registration_profile',
  },
  {
    up: migration_20261214_160631_private_telegram_handle.up,
    down: migration_20261214_160631_private_telegram_handle.down,
    name: '20261214_160631_private_telegram_handle',
  },
  {
    up: migration_20261214_160850_profile_social_awards.up,
    down: migration_20261214_160850_profile_social_awards.down,
    name: '20261214_160850_profile_social_awards',
  },
  {
    up: migration_20261215_082323_profile_visibility.up,
    down: migration_20261215_082323_profile_visibility.down,
    name: '20261215_082323_profile_visibility',
  },
];
