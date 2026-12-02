'use client';

import {
  Checkbox,
  Dialog,
  Input,
  Select,
  Sheet,
  Switch,
  Tabs,
  Textarea,
  Toast,
  Tooltip,
} from '@/components/ui/overlays';
import { PillButton } from '@/components/ui/primitives';

export function DesignControls({ copy: c }: { copy: Record<string, string> }) {
  const t = (key: string) => c[key] ?? key;
  const none = 'none';
  const all = 'all';
  const vip = 'vip';
  return (
    <div className="design-controls">
      <div className="design-form">
        <h3>{t('forms')}</h3>
        <Input label={t('name')} hint={t('nameHint')} placeholder={t('name')} />
        <Textarea label={t('message')} placeholder={t('messagePlaceholder')} />
        <Input label={t('invalid')} error={t('validation')} defaultValue="" />
        <Select
          label={t('city')}
          placeholder={t('cityPlaceholder')}
          items={[{ value: none, label: t('cityOption') }]}
        />
        <Switch label={t('notifications')} />
        <Switch label={t('notificationsOn')} defaultChecked />
        <Switch label={t('notificationsDisabled')} disabled />
        <Checkbox label={t('consent')} />
        <Checkbox label={t('consentChecked')} defaultChecked />
        <Checkbox label={t('consentDisabled')} disabled />
        <Input label={t('name')} disabled />
      </div>
      <div className="design-actions">
        <Tooltip label={t('focus')}>
          <PillButton variant="outline">{t('help')}</PillButton>
        </Tooltip>
        <Dialog
          trigger={<PillButton>{t('openDialog')}</PillButton>}
          title={t('dialog')}
          description={t('dialogDescription')}
          closeLabel={t('close')}
        >
          <p>{t('script')}</p>
        </Dialog>
        <Sheet
          trigger={<PillButton variant="outline">{t('openSheet')}</PillButton>}
          title={t('sheet')}
          description={t('sheetDescription')}
          closeLabel={t('close')}
        >
          <p>{t('script')}</p>
        </Sheet>
        <Toast
          trigger={<PillButton variant="olive">{t('showToast')}</PillButton>}
          title={t('saved')}
          description={t('savedDescription')}
          closeLabel={t('close')}
        />
      </div>
      <Tabs
        label={t('components')}
        items={[
          { value: all, label: t('all'), content: <p>{t('unavailableDescription')}</p> },
          { value: vip, label: t('vip'), content: <p>{t('vipDescription')}</p> },
        ]}
      />
    </div>
  );
}
