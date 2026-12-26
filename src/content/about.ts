import { biography, publicProfiles } from './profile.ts';

export const siteOrigin = 'https://luozhe73.cv';
export const shareImage = '/media/graphics/felix-studio-preview.jpg';

export type AboutTimelineEra = {
  startYear: number;
  endYear: number | null;
  years: string;
  name: string;
  role: string;
  active?: boolean;
};

export type AboutFlagshipLink = {
  num: string;
  title: string;
  description: string;
  mobileDescription: string;
  domain: string;
  href: string;
  accent: 'ice' | 'amber';
};

export type AboutIndexLink = {
  num: string;
  title: string;
  note: string;
  domain: string;
  href: string;
};

export const aboutPage = {
  path: '/about',
  title: 'Luo Zhe | Full-Stack Engineer Building with AI',
  description:
    'Luo Zhe is a senior software engineer with over a decade of experience in the tech industry, exploring how AI fits into building apps, making videos, and designing games.',
  heading: 'Luo Zhe',
  subtitle: 'Full-stack engineer building with AI',
  bio: 'I’m a senior software engineer with over a decade of experience in the tech industry. In my own projects, I explore how AI fits into building apps, making videos, and designing games.',
  careerLabel: 'Career timeline',
  timelineStartYear: 2010,
  timeline: [
    {
      startYear: 2010,
      endYear: 2014,
      years: biography.school.years.replace('–', ' — '),
      name: 'Beihang University',
      role: 'Computer Science',
    },
    {
      startYear: 2014,
      endYear: 2021,
      years: biography.first.years.replace('–', ' — '),
      name: 'Streaming video',
      role: 'Engineering Manager',
    },
    {
      startYear: 2021,
      endYear: null,
      years: '2021 — Now',
      name: 'Short-form video',
      role: 'Senior Software Engineer',
      active: true,
    },
  ] satisfies readonly AboutTimelineEra[],
  linksEyebrow: 'Elsewhere',
  linksTitleLine1: 'Selected',
  linksTitleLine2: 'links.',
  linksNote: 'Public profiles, open-source code, and places I share my work.',
  flagshipLinks: [
    {
      num: '01',
      title: 'X',
      description: 'Building in public — sharing apps, videos, and games made with AI.',
      mobileDescription: 'Building in public — apps, videos, and games with AI.',
      domain: 'x.com/rneg2XsMsl23074',
      href: publicProfiles.x,
      accent: 'ice',
    },
    {
      num: '02',
      title: 'GitHub',
      description: 'Public repositories, AI projects, and WebGL experiments.',
      mobileDescription: 'Public repositories, AI projects, and experiments.',
      domain: 'github.com/luozhe73',
      href: publicProfiles.githubProfile,
      accent: 'amber',
    },
  ] satisfies readonly AboutFlagshipLink[],
  additionalLinks: [
    {
      num: '03',
      title: 'Luozhe Studio',
      note: 'Open-source 3D studio in React & Three.js',
      domain: 'github.com/luozhe73/luozhe.com',
      href: publicProfiles.github,
    },
  ] satisfies readonly AboutIndexLink[],
  studioPrefix: 'Step inside',
  studioName: 'Luozhe Studio',
  studioDescription:
    'An interactive 3D studio built with React and Three.js — look around, change the skyline and weather, listen to music, and play Orbital Patrol.',
  explore: 'Explore studio',
  motto: 'Taste Is All You Need',
  footerLinks: [
    { label: 'GitHub', href: publicProfiles.githubProfile },
    { label: 'X', href: publicProfiles.x },
  ],
  imageAlt: 'The interactive 3D workspace in Luozhe Studio',
} as const;

export function formatWorkYears(years: number) {
  return `${years} ${years === 1 ? 'year' : 'years'}`;
}
