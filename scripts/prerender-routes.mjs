// After `vite build`, write dist/<route>.html for every public route so
// GitHub Pages answers deep links (/about, /shop, /blog/<slug>) with HTTP 200
// instead of the 404.html fallback. Each copy gets that page's own title,
// description, canonical and Open Graph tags, read from the page's useSeo()
// call, so Google sees the right tags even before JavaScript runs.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { blogPosts } from '../src/data/blog.js'

const BASE = 'https://sapna.space'
const dist = 'dist'
const shell = readFileSync(join(dist, 'index.html'), 'utf8')

const unq = (s) => s.slice(1, -1).replace(/\\'/g, "'").replace(/\\"/g, '"')
function seoFrom(file) {
  const src = readFileSync(join('src/pages', file), 'utf8')
  const block = src.match(/useSeo\(\{([\s\S]*?)\}\)/)
  if (!block) return null
  const get = (k) => {
    const m = block[1].match(new RegExp(k + `:\\s*('(?:[^'\\\\]|\\\\.)*'|"(?:[^"\\\\]|\\\\.)*")`))
    return m ? unq(m[1]) : null
  }
  return { title: get('title'), description: get('description'), path: get('path') }
}

const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')
function page({ title, description, path, image }) {
  const url = BASE + path
  let h = shell
  const swapMeta = (attr, key, val) => {
    const re = new RegExp(`(<meta ${attr}="${key}" content=")[^"]*(")`)
    if (val && re.test(h)) h = h.replace(re, `$1${esc(val)}$2`)
  }
  if (title) h = h.replace(/<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`)
  swapMeta('name', 'description', description)
  swapMeta('property', 'og:title', title)
  swapMeta('property', 'og:description', description)
  swapMeta('property', 'og:url', url)
  swapMeta('name', 'twitter:title', title)
  swapMeta('name', 'twitter:description', description)
  if (image) { swapMeta('property', 'og:image', image); swapMeta('name', 'twitter:image', image) }
  h = h.replace(/(<link rel="canonical" href=")[^"]*(")/, `$1${url}$2`)
  return h
}

// GitHub Pages serves /about from about.html with a 200 and no redirect
// (a folder with index.html would 301 to /about/ instead).
function write(path, html) {
  const file = join(dist, path + '.html')
  mkdirSync(join(file, '..'), { recursive: true })
  writeFileSync(file, html)
  console.log('prerender', path)
}

const pages = ['About.jsx', 'Shop.jsx', 'Workshops.jsx', 'Recycle.jsx', 'Projects.jsx', 'CustomOrders.jsx', 'Blog.jsx']
for (const f of pages) {
  const seo = seoFrom(f)
  if (!seo || !seo.path) throw new Error('No useSeo path in ' + f)
  write(seo.path, page(seo))
}
// Gallery has no useSeo of its own: give it a 200 with the shell's tags and its own canonical.
write('/gallery', page({ path: '/gallery' }))
for (const p of blogPosts) {
  const image = p.image && !p.image.startsWith('data:') ? p.image : undefined
  write(`/blog/${p.slug}`, page({ title: `${p.title} | Sapna's Art Studio Journal`, description: p.excerpt, path: `/blog/${p.slug}`, image }))
}
