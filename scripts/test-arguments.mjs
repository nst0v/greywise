export function testArguments(args) {
  const filter = args.indexOf('--filter');
  if (filter < 0) return ['run', '--coverage', ...args];
  const pattern = args[filter + 1];
  if (!pattern || pattern.startsWith('-')) throw new Error('--filter requires a test name.');
  return ['run', ...args.slice(0, filter), pattern, ...args.slice(filter + 2)];
}
