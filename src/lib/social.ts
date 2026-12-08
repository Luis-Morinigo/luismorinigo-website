export const socialNetworks = ['linkedin', 'github', 'x', 'instagram'] as const;
export type SocialNetwork = (typeof socialNetworks)[number];

export interface SocialLink {
  network: SocialNetwork;
  /** Profile URL, or null while it is not configured: the icon then renders without a link. */
  href: string | null;
}

/**
 * Every network in a fixed order, each with its profile URL or null. The footer
 * always shows the four icons; the production build requires every URL
 * (`assertProductionEnv` in `src/config/site.ts`), so an icon without a link
 * never gets published. A value that is not an https URL throws to fail the build.
 */
export function socialLinks(
  urls: Partial<Record<SocialNetwork, string | undefined>>,
): SocialLink[] {
  return socialNetworks.map((network) => {
    const href = urls[network]?.trim() ?? '';
    if (href === '') return { network, href: null };
    if (!URL.canParse(href) || new URL(href).protocol !== 'https:') {
      throw new Error(`Social URL for "${network}" must be an https URL, got "${href}"`);
    }
    return { network, href };
  });
}
