'use client';

import { FieldLabel, useField } from '@payloadcms/ui';

import styles from './JobJsonField.module.css';

import type { JSONFieldClientProps } from 'payload';

const labelElement = 'span';

export function JobJsonField({ field, path }: JSONFieldClientProps) {
  const { value } = useField<unknown>({ path });
  const id = `field-${path.replace(/\./gu, '__')}`;
  const labelId = `${id}-label`;
  return (
    <div
      className={`field-type json-field read-only ${styles.field}`}
      role="group"
      aria-labelledby={labelId}
    >
      <div id={labelId}>
        <FieldLabel as={labelElement} label={field.label} path={path} localized={field.localized} />
      </div>
      <pre id={id} className={styles.value}>
        {JSON.stringify(value ?? null, null, 2)}
      </pre>
    </div>
  );
}
