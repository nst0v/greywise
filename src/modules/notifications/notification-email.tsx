import { Body, Button, Head, Heading, Html, Preview, Text } from '@react-email/components';

import type { Locale } from '@/i18n/config';

export function NotificationEmail({
  locale,
  subject,
  body,
  action,
  href,
}: {
  locale: Locale;
  subject: string;
  body: string;
  action: string;
  href: string;
}) {
  return (
    <Html lang={locale}>
      <Head />
      <Preview>{subject}</Preview>
      <Body>
        <Heading>{subject}</Heading>
        <Text>{body}</Text>
        <Button href={href}>{action}</Button>
      </Body>
    </Html>
  );
}
