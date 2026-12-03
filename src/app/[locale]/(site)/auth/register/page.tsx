import { AuthPage } from '@/components/features/auth/auth-page';

export const metadata = { robots: { index: false, follow: false } };

export default function Page(props: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ token?: string; telegramChallenge?: string; error?: string }>;
}) {
  return <AuthPage {...props} mode="register" />;
}
