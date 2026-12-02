import { HeroSlide } from '@app/models/home.models';

/** Autoplay interval of the hero slider. */
export const HERO_SLIDE_INTERVAL_MS = 7000;

/** Minimum horizontal swipe distance that switches a hero slide. */
export const HERO_SWIPE_THRESHOLD_PX = 40;

/** Share of the hero that must be visible for autoplay to keep running. */
export const HERO_VISIBILITY_THRESHOLD = 0.15;

/** How many products the home page sliders request. */
export const HOME_SLIDER_LIMIT = 12;

export const HOME_SEO = {
  title: 'Преміум філамент для 3D друку',
  description:
    'Купити філамент для 3D друку в Україні. PLA, PETG, ABS та інші матеріали. Стабільний діаметр, швидка доставка по всій Україні.',
  canonical: 'https://filamentstore.com.ua',
} as const;

export const HERO_SLIDES: readonly HeroSlide[] = [
  {
    material: 'PLA',
    title: 'Преміум філамент\nдля 3D друку',
    description:
      'Стабільний діаметр ±0.02 мм для ідеального друку.\nРівна, щільна намотка без перехлестів і вузлів.',
    cta: 'Переглянути асортимент',
    ctaLink: '/catalog',
    image: 'assets/images/baners/bn-1.png',
  },
  {
    material: 'PETG',
    title: 'Міцний і прозорий\nфіламент',
    description:
      'Стійкий до температур та хімії,\nідеальний для функціональних деталей',
    cta: 'Обрати PETG',
    ctaLink: '/catalog',
    image: 'assets/images/baners/2.png',
  },
  {
    material: 'WOOD',
    title: 'Швидка доставка\nпо всій Україні',
    description:
      'Відправляємо в день замовлення.\nДізнайтесь більше про нас і умови доставки',
    cta: 'Умови доставки',
    ctaLink: '/shipping',
    image: 'assets/images/baners/3.png',
  },
];
