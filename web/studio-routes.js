const pages=new Set(['home','lessons','practice','settings','help','teacher']);
const modes=new Set(['text','voice','live']);

export function lessonPath(bookId,mode='') {
  return 'lesson/'+encodeURIComponent(bookId)+(modes.has(mode)?'/'+mode:'');
}

export function studioRoute(hash) {
  const path=(hash||'home').replace(/^#/,'')||'home';
  if(path==='voice-settings')return {path:'settings',screen:'settings'};
  if(pages.has(path))return {path,screen:path};
  const parts=path.split('/');
  if(parts[0]!=='lesson')return {path:'home',screen:'home'};
  if(parts.length>3 || !parts[1] || parts.length===3&&!modes.has(parts[2]))return {path:'lessons',screen:'lessons'};
  try{
    const bookId=decodeURIComponent(parts[1]), mode=parts[2]||null;
    return {path:lessonPath(bookId,mode),screen:mode?'practice':'lesson',mode,bookId};
  }catch{return {path:'lessons',screen:'lessons'};}
}
