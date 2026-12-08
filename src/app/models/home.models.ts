export interface HeroFeature {
  icon:
    | 'layers'
    | 'diamond'
    | 'truck'
    | 'thermometer'
    | 'flask'
    | 'bolt'
    | 'box'
    | 'pin'
    | 'shield';
  text: string;
}

export interface HeroSlide {
  material: string;
  title: string;
  description: string;
  cta: string;
  ctaLink: string;
  image: string;
  variant?: 'brand';
  titleAccent?: string;
  ctaIcon?: 'cart' | 'truck';
  watermark?: string;
  features?: readonly HeroFeature[];
}
