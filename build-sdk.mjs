import * as esbuild from 'esbuild';

async function build() {
  await esbuild.build({
    entryPoints: ['src/sdk/index.ts'],
    bundle: true,
    minify: true,
    outfile: 'public/sdk/v1/widget.js',
    format: 'iife',
    target: 'es2020',
  });
  console.log('SDK built successfully');
}

build().catch(() => process.exit(1));
