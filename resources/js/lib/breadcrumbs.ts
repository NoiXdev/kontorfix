import type { BreadcrumbItemType } from '@/types';
import type { BreadcrumbItem } from '@noix-dev/brix-vue';

/**
 * The pages' breadcrumbs (`{ title, href }`) as brix `Breadcrumbs` items. The last one is the
 * page you are on, so it carries no link.
 */
export function toBreadcrumbs(items: readonly BreadcrumbItemType[]): BreadcrumbItem[] {
    return items.map((item, index) => (index === items.length - 1 ? { label: item.title } : { label: item.title, to: item.href }));
}
