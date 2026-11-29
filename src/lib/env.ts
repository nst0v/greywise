// Also used by Node configuration/CLI tools before React server conditions exist.
import * as nextEnvironment from '@next/env';

import { parseEnvironment } from './env.schema';

// @next/env is CommonJS: native Node ESM and Next's bundler expose its default differently.
const environmentModule = nextEnvironment as typeof nextEnvironment & {
  default?: typeof nextEnvironment;
};
(environmentModule.default ?? environmentModule).loadEnvConfig(process.cwd());

export const env = parseEnvironment(process.env);
export { parseEnvironment } from './env.schema';
