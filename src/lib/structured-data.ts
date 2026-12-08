/** Data the home's JSON-LD needs; all texts already in the page language. */
export interface HomeGraphInput {
  locale: 'es' | 'en';
  /** Absolute URL of the home in this language. */
  url: string;
  /** Absolute URL of the site root (stable @id across languages). */
  site: string;
  name: string;
  jobTitle: string;
  description: string;
  email: string;
  /** Profile URLs; networks without one are left out. */
  sameAs: readonly (string | null)[];
  /** Absolute URL of the profile photo, when there is one. */
  image?: string;
  services: readonly { title: string; text: string }[];
}

/**
 * schema.org graph for the home: Luis as a Person and his ProfessionalService,
 * linked by @id. Pure, so tests can check it without a build.
 */
export function homeGraph(input: HomeGraphInput) {
  const personId = `${input.site}#person`;
  const serviceId = `${input.site}#service`;
  const sameAs = input.sameAs.filter((url): url is string => Boolean(url));
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Person',
        '@id': personId,
        name: input.name,
        jobTitle: input.jobTitle,
        url: input.url,
        email: `mailto:${input.email}`,
        ...(sameAs.length > 0 && { sameAs }),
        ...(input.image && { image: input.image }),
      },
      {
        '@type': 'ProfessionalService',
        '@id': serviceId,
        name: input.name,
        description: input.description,
        url: input.url,
        inLanguage: input.locale,
        areaServed: [{ '@type': 'Country', name: 'Argentina' }, 'Worldwide'],
        founder: { '@id': personId },
        hasOfferCatalog: {
          '@type': 'OfferCatalog',
          name: input.jobTitle,
          itemListElement: input.services.map((service) => ({
            '@type': 'Offer',
            itemOffered: { '@type': 'Service', name: service.title, description: service.text },
          })),
        },
      },
    ],
  };
}

/** JSON for a <script type="application/ld+json">: `<` is escaped so no text can close the tag. */
export function jsonLd(data: unknown): string {
  return JSON.stringify(data).replaceAll('<', '\\u003c');
}
