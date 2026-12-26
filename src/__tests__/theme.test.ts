/* eslint-env node */
declare const __dirname: string;
const fs = require('fs');
const path = require('path');

const files = (dir: string): string[] =>
  fs.readdirSync(dir, {withFileTypes: true}).flatMap((e: any) => (e.isDirectory() ? files(path.join(dir, e.name)) : [path.join(dir, e.name)]));

it('colour values are written only in theme/colors.ts', () => {
  const src = path.join(__dirname, '..');
  const bad = files(src).filter(f => /\.tsx?$/.test(f) && !f.endsWith('colors.ts') && !f.includes('__tests__') && /['"]#[0-9a-fA-F]{3,8}['"]|rgba?\(/.test(fs.readFileSync(f, 'utf8')));
  expect(bad).toEqual([]);
});
