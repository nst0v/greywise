import localFont from 'next/font/local';

const displayFont = localFont({
  src: [
    { path: '../../public/fonts/Cormorant-Light.woff2', weight: '300', style: 'normal' },
    { path: '../../public/fonts/Cormorant-Medium.woff2', weight: '500', style: 'normal' },
  ],
  variable: '--font-greywiese-display',
  display: 'swap',
  preload: true,
  adjustFontFallback: 'Times New Roman',
});
const interfaceFont = localFont({
  src: [
    { path: '../../public/fonts/GolosText-Regular.woff2', weight: '400', style: 'normal' },
    { path: '../../public/fonts/GolosText-Medium.woff2', weight: '500', style: 'normal' },
  ],
  variable: '--font-greywiese-ui',
  display: 'swap',
  preload: true,
  adjustFontFallback: 'Arial',
});
const scriptFont = localFont({
  src: '../../public/fonts/BadScript-Regular.woff2',
  variable: '--font-greywiese-script',
  weight: '400',
  display: 'swap',
  preload: false,
  adjustFontFallback: 'Arial',
});

export const portalFonts = `${displayFont.variable} ${interfaceFont.variable} ${scriptFont.variable}`;
