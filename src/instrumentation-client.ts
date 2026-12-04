import { config } from 'zod/v4/core';

// Even the caught eval capability probe emits a strict-CSP violation.
config({ jitless: true });
