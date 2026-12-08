const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'}});

export default {
  async fetch(request, env) {
    if (request.method !== 'POST') return json({error:'Метод не підтримується.'},405);
    const expected=String(env.BACKGROUND_REMOVER_SECRET||'');
    const supplied=String(request.headers.get('X-AMAZONSAN-SECRET')||'');
    if (!expected || supplied.length!==expected.length || supplied!==expected) return json({error:'Запит не авторизовано.'},401);
    if (!env.IMAGES || typeof env.IMAGES.input!=='function') return json({error:'У Worker не підключено Images binding IMAGES. Додай його в Settings → Bindings → Images.'},503);
    const contentType=String(request.headers.get('X-IMAGE-CONTENT-TYPE')||'').toLowerCase();
    if (!['image/png','image/jpeg','image/webp'].includes(contentType)) return json({error:'Формат фото не підтримується.'},415);
    const declared=Number(request.headers.get('Content-Length')||0);
    if (declared>20*1024*1024) return json({error:'Фото перевищує ліміт 20 МБ.'},413);
    try {
      const bytes=new Uint8Array(await request.arrayBuffer());
      if (!bytes.length || bytes.byteLength>20*1024*1024) return json({error:'Фото порожнє або перевищує ліміт 20 МБ.'},413);
      const result=await env.IMAGES.input(bytes).transform({segment:'foreground'}).output({format:'image/png'});
      return result.response({headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
    } catch (error) {
      return json({error:'Cloudflare Images не зміг видалити фон. Спробуй інше фото або повтори спробу.',details:String(error?.message||'').slice(0,240)},502);
    }
  }
};
