import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Html,
  Link,
  Preview,
  Text,
} from '@react-email/components';
import * as React from 'react';

import type { Locale } from '@/i18n/config';

export function NotificationEmail({
  locale,
  subject,
  body,
  code,
  action,
  href,
  unsubscribe,
}: {
  locale: Locale;
  subject: string;
  body: string;
  unsubscribe?: { href: string; label: string };
} & (
  { code: string; action?: never; href?: never } | { code?: never; action: string; href: string }
)) {
  return (
    <Html lang={locale}>
      <Head>
        <meta name="color-scheme" content="light dark" />
        <meta name="supported-color-schemes" content="light dark" />
        <style>{`body,.mail-body{background:#e9e4dc;color:#1f1d18}.mail-content{background:#ffffff;color:#1f1d18}.mail-action{background:#4d4d24;color:#ffffff}.mail-footer{color:#5f5951}@media(prefers-color-scheme:dark){body,.mail-body,.mail-body>table>tbody>tr>td{background:#1f1d18!important;color:#e9e4dc!important}.mail-content{background:#1f1d18!important;color:#e9e4dc!important}.mail-action{background:#ede7d8!important;color:#1f1d18!important}.mail-footer{color:#ede7d8!important}}`}</style>
      </Head>
      <Preview>{subject}</Preview>
      <Body
        className="mail-body"
        style={{
          margin: 0,
          padding: '24px 12px',
          fontFamily: 'Arial, sans-serif',
          backgroundColor: '#e9e4dc',
          color: '#1f1d18',
        }}
      >
        <Container
          className="mail-content"
          style={{ maxWidth: 560, padding: 24, backgroundColor: '#ffffff', color: '#1f1d18' }}
        >
          <Heading style={{ fontSize: 24, lineHeight: '32px' }}>{subject}</Heading>
          <Text style={{ fontSize: 16, lineHeight: '26px', whiteSpace: 'pre-line' }}>{body}</Text>
          {code ? (
            <Text style={{ fontSize: 32, lineHeight: '40px', fontWeight: 700 }}>{code}</Text>
          ) : (
            <Button
              className="mail-action"
              href={href}
              style={{
                padding: '14px 20px',
                fontSize: 16,
                minHeight: 44,
                backgroundColor: '#4d4d24',
                color: '#ffffff',
              }}
            >
              {action}
            </Button>
          )}
          {unsubscribe && (
            <Text style={{ marginTop: 32, fontSize: 14, lineHeight: '22px' }}>
              <Link
                className="mail-footer"
                href={unsubscribe.href}
                style={{
                  color: '#5f5951',
                  display: 'inline-block',
                  padding: '11px 0',
                  lineHeight: '22px',
                }}
              >
                {unsubscribe.label}
              </Link>
            </Text>
          )}
        </Container>
      </Body>
    </Html>
  );
}
