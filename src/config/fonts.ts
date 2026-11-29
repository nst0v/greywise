import localFont from 'next/font/local';

const bodyFont = localFont({
  src: [
    { path: '../../public/fonts/DejaVuSerif.woff2', weight: '400', style: 'normal' },
    { path: '../../public/fonts/DejaVuSerif-Bold.woff2', weight: '700', style: 'normal' },
  ],
  variable: '--font-greywiese-body',
  display: 'swap',
  preload: true,
  adjustFontFallback: 'Times New Roman',
});
const interfaceFont = localFont({
  src: [
    { path: '../../public/fonts/DejaVuSans.woff2', weight: '400', style: 'normal' },
    { path: '../../public/fonts/DejaVuSans-Bold.woff2', weight: '700', style: 'normal' },
  ],
  variable: '--font-greywiese-ui',
  display: 'swap',
  preload: true,
  adjustFontFallback: 'Arial',
});

export const portalFonts = `${bodyFont.variable} ${interfaceFont.variable}`;
