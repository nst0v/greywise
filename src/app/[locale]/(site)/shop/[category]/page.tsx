import { ShopPage, shopMetadata } from '@/components/features/shop/page';

import type { ShopPageProps } from '@/components/features/shop/page';

export function generateMetadata(props: ShopPageProps) {
  return shopMetadata(props, 'catalog');
}
export default function Page(props: ShopPageProps) {
  return <ShopPage {...props} mode="catalog" />;
}
