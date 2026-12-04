import { HeroSlide } from '@app/models/home.models';

export const HERO_SLIDE_INTERVAL_MS = 10000;

export const HERO_SWIPE_THRESHOLD_PX = 40;

export const HERO_VISIBILITY_THRESHOLD = 0.15;

export const HOME_SLIDER_LIMIT = 12;

export const HOME_SEO = {
  title: 'Преміум філамент для 3D друку',
  description:
    'Купити філамент для 3D друку в Україні. PLA, PETG, ABS та інші матеріали. Стабільний діаметр, швидка доставка по всій Україні.',
  canonical: 'https://filamentstore.com.ua',
} as const;

export const HERO_SLIDES: readonly HeroSlide[] = [
  {
    material: 'JABO',
    variant: 'brand',
    title: 'Філамент, що\nвтілює ',
    titleAccent: 'ваші ідеї',
    description:
      'Якісний, стабільний та яскравий філамент\nдля 3D-друку. Створюйте без обмежень!',
    cta: 'Переглянути каталог',
    ctaLink: '/catalog',
    ctaIcon: 'cart',
    image: 'assets/images/baners/jabo-baner-1.png',
    watermark: 'JABO',
    features: [
      { icon: 'layers', text: 'Стабільний\nдіаметр ±0.02 мм' },
      { icon: 'diamond', text: 'Висока\nякість друку' },
      { icon: 'truck', text: 'Швидка\nдоставка по Україні' },
    ],
  },
  {
    material: 'PETG',
    variant: 'brand',
    title: 'Міцний і прозорий\n',
    titleAccent: 'філамент',
    description:
      'Стійкий до температур та хімії,\nідеальний для функціональних деталей',
    cta: 'Обрати PETG',
    ctaLink: '/catalog',
    image: 'assets/images/baners/banner-2.png',
    features: [
      { icon: 'thermometer', text: 'Термостійкий\nматеріал' },
      { icon: 'flask', text: 'Стійкий\nдо хімії' },
      { icon: 'layers', text: 'Для технічних\nдеталей' },
    ],
  },
  {
    material: 'DELIVERY',
    variant: 'brand',
    title: 'Швидка доставка\n',
    titleAccent: 'по всій Україні',
    description:
      'Відправляємо в день замовлення.\nОтримуйте філамент швидко та безпечно.',
    cta: 'Умови доставки',
    ctaLink: '/shipping',
    ctaIcon: 'truck',
    image: 'assets/images/baners/banner-3.png',
    watermark: 'JABO',
    features: [
      { icon: 'bolt', text: 'Відправка\nв день замовлення' },
      { icon: 'box', text: 'Надійне\nпакування' },
      { icon: 'pin', text: 'Доставка\nпо всій Україні' },
    ],
  },
];
