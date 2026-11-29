const base = process.env.NEXT_PUBLIC_BASE_PATH || '';
module.exports = { reactStrictMode: true, output: 'export', trailingSlash: true, images: { unoptimized: true }, ...(base && { basePath: base }) };
