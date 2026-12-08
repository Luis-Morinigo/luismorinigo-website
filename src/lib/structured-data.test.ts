import { describe, expect, it } from 'vitest';
import { homeGraph, jsonLd, type HomeGraphInput } from './structured-data';

const input: HomeGraphInput = {
  locale: 'en',
  url: 'https://luismorinigo.com/en/',
  site: 'https://luismorinigo.com/',
  name: 'Luis Morinigo',
  jobTitle: 'Finance consultant and software developer',
  description: 'Custom systems for SMEs.',
  email: 'consultas@luismorinigo.com',
  sameAs: ['https://github.com/Luis-Morinigo', null, 'https://www.linkedin.com/in/x'],
  image: 'https://luismorinigo.com/_astro/luis.webp',
  services: [
    { title: 'Custom SaaS', text: 'Your own system.' },
    { title: 'Automation', text: 'Tasks that run by themselves.' },
  ],
};

describe('homeGraph', () => {
  const graph = homeGraph(input);
  const [person, service] = graph['@graph'];

  it('uses schema.org with a Person and a ProfessionalService', () => {
    expect(graph['@context']).toBe('https://schema.org');
    expect(graph['@graph']).toHaveLength(2);
  });

  it('describes the person, with only the networks that have a URL', () => {
    expect(person).toEqual({
      '@type': 'Person',
      '@id': 'https://luismorinigo.com/#person',
      name: 'Luis Morinigo',
      jobTitle: 'Finance consultant and software developer',
      url: 'https://luismorinigo.com/en/',
      email: 'mailto:consultas@luismorinigo.com',
      sameAs: ['https://github.com/Luis-Morinigo', 'https://www.linkedin.com/in/x'],
      image: 'https://luismorinigo.com/_astro/luis.webp',
    });
  });

  it('leaves out sameAs and image when there are none', () => {
    const [bare] = homeGraph({ ...input, sameAs: [null, null], image: undefined })['@graph'];
    expect(bare).not.toHaveProperty('sameAs');
    expect(bare).not.toHaveProperty('image');
  });

  it('describes the service, its area and offers, founded by the person', () => {
    expect(service).toEqual({
      '@type': 'ProfessionalService',
      '@id': 'https://luismorinigo.com/#service',
      name: 'Luis Morinigo',
      description: 'Custom systems for SMEs.',
      url: 'https://luismorinigo.com/en/',
      inLanguage: 'en',
      areaServed: [{ '@type': 'Country', name: 'Argentina' }, 'Worldwide'],
      founder: { '@id': 'https://luismorinigo.com/#person' },
      hasOfferCatalog: {
        '@type': 'OfferCatalog',
        name: 'Finance consultant and software developer',
        itemListElement: [
          {
            '@type': 'Offer',
            itemOffered: {
              '@type': 'Service',
              name: 'Custom SaaS',
              description: 'Your own system.',
            },
          },
          {
            '@type': 'Offer',
            itemOffered: {
              '@type': 'Service',
              name: 'Automation',
              description: 'Tasks that run by themselves.',
            },
          },
        ],
      },
    });
  });
});

describe('jsonLd', () => {
  it('serializes to JSON that parses back', () => {
    expect(JSON.parse(jsonLd({ a: 'x' }))).toEqual({ a: 'x' });
  });

  it('escapes every < so a text cannot close the script tag', () => {
    const out = jsonLd({ a: '</script><script>alert(1)</script>', b: '<' });
    expect(out).not.toContain('<');
    expect(JSON.parse(out)).toEqual({ a: '</script><script>alert(1)</script>', b: '<' });
  });
});
