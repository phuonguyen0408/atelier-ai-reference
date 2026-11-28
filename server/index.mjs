import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {recommend} from './stylist.mjs';
import {geminiConfig} from './gemini.mjs';
import {openStore} from './store.mjs';
import {localAdminKey, authenticated} from './admin-key.mjs';
import {rateLimit} from './limits.mjs';
import {imageBytes} from './photo.mjs';
import {getProduct} from '../public/js/catalog.mjs';
const root=fileURLToPath(new URL('../public/',import.meta.url));
const mime={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.js':'text/javascript; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.glb':'model/gltf-binary'};
function json(res,status,obj){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(obj));}
async function body(req,max=20000){let n=0;const chunks=[];for await(const c of req){n+=c.length;if(n>max)throw Object.assign(new Error('Dữ liệu quá lớn.'),{status:413});chunks.push(c);}try{return JSON.parse(Buffer.concat(chunks).toString());}catch{throw Object.assign(new Error('JSON không hợp lệ.'),{status:400});}}

function browserRequestError(req) {
  const host = req.headers.host;
  if (typeof host !== 'string' || !/^(localhost|127\.0\.0\.1|\[::1\])(?::\d{1,5})?$/i.test(host)) {
    return [403, 'Demo chỉ phục vụ qua localhost.'];
  }
  if (req.method !== 'POST') return null;
  const origin = req.headers.origin;
  if (origin && origin !== 'http://' + host && origin !== 'https://' + host) {
    return [403, 'Nguồn gửi yêu cầu không thuộc ứng dụng Atelier.'];
  }
  if (req.headers['content-type']?.split(';', 1)[0].trim().toLowerCase() !== 'application/json') {
    return [415, 'Dữ liệu gửi phải có Content-Type application/json.'];
  }
  return null;
}

const standalone = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
const store = openStore(process.env.ATELIER_DB || (standalone ? fileURLToPath(new URL('../data/atelier.sqlite', import.meta.url)) : ':memory:'));
const adminKey = process.env.ATELIER_ADMIN_TOKEN || (standalone ? localAdminKey() : '');
const limit = rateLimit();
function refreshStock() {
  const current = store.catalog();
  for (const p of current) getProduct(p.id).variants = p.variants;
  return current;
}
export const server=http.createServer(async(req,res)=>{
  res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');
  try{
    const accessError = browserRequestError(req);
    if(accessError)return json(res,accessError[0],{error:accessError[1]});
    const path=new URL(req.url,'http://localhost').pathname;
    if(path==='/api/health'&&req.method==='GET')return json(res,200,{ok:true,stylist:geminiConfig()?'gemini':'demo',vton:!!process.env.VTON_URL});
    if(path==='/api/products'&&req.method==='GET')return json(res,200,refreshStock());
    if(path.startsWith('/api/admin/')) {
      if (!authenticated(req.headers.authorization,adminKey)) {
        const retry=limit(req.socket.remoteAddress,'admin');
        if(retry)res.setHeader('Retry-After',retry);
        return json(res,retry?429:401,{error:retry?'Thử lại sau một phút.':'Cần khóa quản trị của máy này.'});
      }
      if(path==='/api/admin/dashboard' && req.method==='GET') return json(res,200,{orders:store.orders(),products:store.catalog()});
      if(req.method==='POST' && ['/api/admin/stock','/api/admin/status'].includes(path)) {
        const input=await body(req);
        if(!input || typeof input!=='object')return json(res,400,{error:'Dữ liệu không hợp lệ.'});
        if(path.endsWith('/stock'))store.setStock(input);else store.setStatus(input);
        refreshStock();
        return json(res,200,{ok:true});
      }
    }
    if(req.method==='POST' && ['/api/checkout','/api/stylist','/api/vton'].includes(path)) {
      const retry=limit(req.socket.remoteAddress,path.slice(5));
      if(retry){res.setHeader('Retry-After',retry);return json(res,429,{error:'Quá nhiều yêu cầu. Vui lòng thử lại sau một phút.'});}
    }
    if(path==='/api/checkout'&&req.method==='POST'){
      const input=await body(req);
      const order=store.place(input?.items,input?.requestId);
      refreshStock();
      return json(res,200,order);
    }
    if(path==='/api/stylist'&&req.method==='POST'){const input=await body(req);refreshStock();try{return json(res,200,await recommend(input));}catch(e){return json(res,e.status??400,{error:e.message});}}
    if(path==='/api/vton'&&req.method==='POST'){
      if(!process.env.VTON_URL)return json(res,503,{error:'Chưa kết nối dịch vụ thử đồ bằng ảnh. Xem services/vton/README.md.'});
      const input=await body(req,15_000_000);
      if(input?.consent!==true)return json(res,400,{error:'Cần xác nhận quyền sử dụng và đồng ý gửi ảnh.'});
      const p=getProduct(input.productId);
      const person=imageBytes(input.person),garment=imageBytes(input.garment);
      if(!p?.vtonCategory||!person||!garment)return json(res,400,{error:'Cần sản phẩm quần áo và hai ảnh PNG/JPEG/WebP hợp lệ.'});
      let upstream;
      try {upstream=await fetch(new URL('/try-on',process.env.VTON_URL),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({person:input.person,garment:input.garment,category:p.vtonCategory}),signal:AbortSignal.timeout(Number(process.env.VTON_TIMEOUT_MS)||600000)});} catch {
        return json(res,503,{error:'Chưa kết nối được dịch vụ ảnh hoặc đã quá thời gian xử lý.'});
      }
      if(upstream.status===503)return json(res,503,{error:'Dịch vụ ảnh chưa sẵn sàng. Kiểm tra checkpoint, runtime và bộ nhớ.'});
      if(upstream.status===429)return json(res,429,{error:'Dịch vụ đang xử lý một ảnh. Vui lòng thử lại.'});
      if(upstream.status===400||upstream.status===422){
        let detail='';
        try{detail=(await upstream.json())?.detail??'';}catch{}
        return json(res,400,{error:detail||'Hãy chọn ảnh rõ một người đứng giữa khung và ảnh quần áo trên nền trống.'});
      }
      if(upstream.status===501)return json(res,501,{error:'Pipeline thử ảnh chưa được triển khai.'});
      if(!upstream.ok){
        let detail='';
        try{detail=(await upstream.json())?.detail??'';}catch{}
        return json(res,502,{error:detail||'Xử lý ảnh thất bại. Kiểm tra dịch vụ ảnh.'});
      }
      const result=await upstream.json();
      const generated=imageBytes(result?.image);
      if(!generated||generated.equals(person)||generated.equals(garment))return json(res,502,{error:'Dịch vụ chưa trả ảnh thử mới hợp lệ.'});
      return json(res,200,{image:result.image});
    }
    if(path.startsWith('/api/'))return json(res,404,{error:'Không tìm thấy API.'});
    if(req.method!=='GET'&&req.method!=='HEAD')return json(res,405,{error:'Method not allowed'});
    const file=resolve(root,'.'+(path==='/'?'/index.html':decodeURIComponent(path)));
    if(!file.startsWith(resolve(root)+sep))return json(res,403,{error:'Forbidden'});
    try{const content=await readFile(file);res.writeHead(200,{'Content-Type':mime[extname(file)]??'application/octet-stream'});res.end(req.method==='HEAD'?undefined:content);}catch{return json(res,404,{error:'Not found'});}
  }catch(e){if(!res.headersSent)json(res,e.status??500,{error:e.status?e.message:'Lỗi xử lý. Kiểm tra cấu hình dịch vụ.'});else res.end();}
});
if(standalone){const port=Number(process.env.PORT||3000);server.listen(port,'127.0.0.1',()=>console.log(`Atelier AI: http://localhost:${port}`));}
