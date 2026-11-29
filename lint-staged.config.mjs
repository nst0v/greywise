const config = {
  '*.{js,mjs,ts,tsx}': ['eslint --fix --max-warnings 0 --no-warn-ignored', 'prettier --write'],
  '*.{json,css,scss,md,yml,yaml}': 'prettier --write',
};

export default config;
