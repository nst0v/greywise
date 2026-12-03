import { ForumPage, type ForumPageProps } from '@/components/features/forum/page';

export const dynamic = 'force-dynamic';

export default function Page(props: ForumPageProps) {
  return <ForumPage {...props} mode="search" />;
}
