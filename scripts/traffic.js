/* global hexo */
'use strict';

const path = require('node:path');
const fs = require('node:fs');
const { publicPosts } = require('../tools/public-posts');
const routes = {
  '/':'$home', '/archives/':'$archives', '/about/':'$about', '/about/en/':'$about-en',
  '/search/':'$search', '/guestbook/':'$guestbook', '/tags/':'$tags', '/categories/':'$categories'
};
let pages = {};
// Only public IDs, never requests or counter values, go into the Functions bundle.
hexo.extend.generator.register('traffic_catalog', function(locals) {
  pages = { ...routes };
  pages['/timeline/'] = '$timeline';
  for (const p of publicPosts(locals, this.config.timezone)) {
    if (!p.id.startsWith('$')) pages[decodeURI(p.path)] = p.id;
  }
  for (const [key,t] of Object.entries(locals.data.topics || {})) {
    const id=t.id || key;
    pages['/start-here/'+id+'/']='$topic:'+id;
  }
  const folder = path.join(this.base_dir, 'years');
  for (const name of fs.readdirSync(folder).filter(file=>/^\d{4}\.yml$/.test(file))) {
    const year = this.render.renderSync({path:path.join(folder,name)});
    if (year.status !== 'published') continue;
    pages['/year/']='$year';
    pages['/year/'+year.year+'/']='$year:'+year.year;
  }
  if (!this.config.year_preview && path.resolve(this.public_dir) === path.resolve(this.base_dir,'public')) {
    const file=path.join(this.base_dir,'traffic-ids.json');
    const ids=JSON.stringify([...new Set([...Object.values(pages),'$archive-list','$tag-list','$category-list'])].sort(),null,2)+'\n';
    if (!fs.existsSync(file) || fs.readFileSync(file,'utf8').replace(/\r\n/g,'\n')!==ids) fs.writeFileSync(file,ids);
  }
  return [];
});
hexo.extend.helper.register('traffic_pages', function() {
  if (hexo.config.year_preview) return '';
  // The menu can switch without a full page load. Include its destinations
  // alongside just the current article or section, not the whole post index.
  const current = '/'+decodeURI(this.page.path || '').replace(/index\.html$/,'').replace(/^\/+/,'');
  const list = this.is_archive()?'$archive-list':this.is_category()?'$category-list':this.is_tag()?'$tag-list':null;
  const id = pages[current] || list || (/^\/page\/\d+\/$/.test(current) ? '$home' : null);
  if(!id) return '';
  return JSON.stringify({...routes,[current]:id}).replace(/</g,'\\u003c');
});
