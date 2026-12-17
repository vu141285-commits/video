/** CineGit server: repaired standalone replacement.
 * Requires existing project dependencies: express, cookie-parser, vite, dotenv.
 * For private GitHub releases, set GITHUB_TOKEN in server environment.
 */
import 'dotenv/config';
import crypto from 'node:crypto';
import { execFile, execFileSync, spawn } from 'node:child_process';
import express from 'express';
import type { Request, Response } from 'express';
import cookieParser from 'cookie-parser';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import type { ReadableStream as WebReadableStream } from 'node:stream/web';
import { createServer as createViteServer } from 'vite';
import { buildFfmpegAudioFilterChain, dspFromQuery } from './src/utils/dsp.ts';

const PORT = Number(process.env.PORT) || 3000;
const ROOT_DIR = path.resolve(process.env.MOVIES_DIR || process.cwd());
const DEFAULT_GITHUB_SOURCE = process.env.DEFAULT_GITHUB_SOURCE || 'https://github.com/vu141285-commits/nghe-nhac/releases';
const VIDEO = new Set('.mp4 .m4v .webm .mkv .mov .avi .flv .wmv .ts .m2ts .mts .vob .3gp .3g2 .mpg .mpeg .rmvb .rm .asf .divx .f4v .ogv .ogg .mxf'.split(' '));
const SUBS = new Set(['.vtt', '.srt', '.ass', '.ssa']);
const IMAGES = new Set(['.jpg', '.jpeg', '.png', '.webp']);
const NATIVE = new Set(['.mp4', '.m4v', '.webm', '.ogv', '.ogg']);
const IGNORE = new Set(['.git', 'node_modules', 'dist', 'src', 'server', 'public', '.aistudio', 'build', 'coverage']);
const MIME: Record<string, string> = { '.mp4':'video/mp4', '.m4v':'video/mp4', '.f4v':'video/mp4', '.webm':'video/webm', '.ogv':'video/ogg', '.ogg':'video/ogg', '.mkv':'video/x-matroska', '.mov':'video/quicktime', '.ts':'video/mp2t', '.avi':'video/x-msvideo', '.jpg':'image/jpeg', '.jpeg':'image/jpeg', '.png':'image/png', '.webp':'image/webp' };
const hasBin = (name: string) => { try { execFileSync(name, ['-version'], { timeout: 3000, stdio: 'ignore' }); return true; } catch { return false; } };
const HAS_FFMPEG = hasBin('ffmpeg'), HAS_FFPROBE = hasBin('ffprobe');
const extension = (s: string) => path.extname(s).toLowerCase();
const title = (s: string) => path.basename(s, extension(s)).replace(/[._]+/g, ' ').trim();
const safeName = (s: string) => path.basename(s).replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').trim();
function safePath(rel: string): string | null {
  if (!rel || typeof rel !== 'string') return null;
  const p = path.resolve(ROOT_DIR, rel.replace(/^[/\\]+/, ''));
  if (p !== ROOT_DIR && !p.startsWith(ROOT_DIR + path.sep)) return null;
  const first = path.relative(ROOT_DIR, p).split(path.sep)[0];
  return first.startsWith('.') || IGNORE.has(first) ? null : p;
}
function vtt(text: string, ext: string) {
  if (ext === '.vtt') return text;
  if (ext === '.srt') return 'WEBVTT\n\n' + text.replace(/^\uFEFF/, '').replace(/\r/g, '').replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g, '$1.$2').replace(/^\d+\n(?=\d{2}:)/gm, '');
  const cues = text.split(/\r?\n/).filter(x => x.startsWith('Dialogue:')).map(x => {
    const parts = x.slice(9).trim().split(',');
    if (parts.length < 10) return '';
    const time = (t:string) => t.replace(/^(\d+):/, (_m,h) => h.padStart(2,'0') + ':').replace(/\.(\d{1,2})$/, (_m,ms) => '.' + ms.padEnd(3,'0'));
    return `${time(parts[1])} --> ${time(parts[2])}\n${parts.slice(9).join(',').replace(/\{[^}]*\}/g,'').replace(/\\N/g,'\n')}`;
  }).filter(Boolean);
  return 'WEBVTT\n\n' + cues.join('\n\n') + '\n';
}
function scan(dir = ROOT_DIR, level = 0): any[] {
  if (level > 3) return [];
  let entries: fs.Dirent[];
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return []; }
  const files = entries.filter(x => x.isFile() && !x.name.startsWith('.'));
  const vids = files.filter(x => VIDEO.has(extension(x.name)) && !(x.name === 'server.ts' || x.name.endsWith('.d.ts')));
  const subs = files.filter(x => SUBS.has(extension(x.name)));
  const imgs = files.filter(x => IMAGES.has(extension(x.name)));
  const result: any[] = [];
  for (const file of vids) {
    const full = path.join(dir, file.name), rel = path.relative(ROOT_DIR, full).split(path.sep).join('/');
    const stat = fs.statSync(full), ext = extension(file.name), stem = path.basename(file.name, ext).toLowerCase();
    if (ext === '.ts' && stat.size < 1024*1024) {
      const fd = fs.openSync(full, 'r'); const b = Buffer.alloc(1); fs.readSync(fd,b,0,1,0); fs.closeSync(fd);
      if (b[0] !== 0x47) continue;
    }
    const subtitles = subs.filter(s => vids.length === 1 || s.name.toLowerCase().startsWith(stem + '.')).map(s => ({ label:s.name, lang:'vi', ext:extension(s.name), relativePath:path.relative(ROOT_DIR,path.join(dir,s.name)).split(path.sep).join('/') }));
    const poster = imgs.find(im => [stem,stem+'-poster',stem+'_poster'].includes(path.basename(im.name,extension(im.name)).toLowerCase()));
    result.push({ id:Buffer.from(rel).toString('base64url'), name:title(file.name), filename:file.name, relativePath:rel, folder:path.relative(ROOT_DIR,dir).split(path.sep).join('/') || 'Thư mục gốc', ext:ext.slice(1).toUpperCase(), size:stat.size, modifiedAt:stat.mtime.toISOString(), mimeType:MIME[ext] || 'application/octet-stream', nativePlayable:NATIVE.has(ext), subtitles, posterPath:poster ? path.relative(ROOT_DIR,path.join(dir,poster.name)).split(path.sep).join('/') : null });
  }
  for (const d of entries) if (d.isDirectory() && !d.name.startsWith('.') && !IGNORE.has(d.name)) result.push(...scan(path.join(dir,d.name),level+1));
  return result;
}
function token(req: Request) { return process.env.GITHUB_TOKEN || ''; }
function ghHeaders(req: Request): Record<string,string> { const t=token(req); return { Accept:'application/vnd.github+json', 'User-Agent':'CineGit-Movie-Server', ...(t?{Authorization:`Bearer ${t}`}:{}) }; }
function validUrl(s: string) { try { const u=new URL(s); return u.protocol==='https:' && ((u.hostname==='github.com' && /^\/[^/]+\/[^/]+\/releases\/download\//.test(u.pathname)) || ['raw.githubusercontent.com','release-assets.githubusercontent.com','objects.githubusercontent.com'].includes(u.hostname)); } catch { return false; } }
function assetInfo(s: string) { try { const u=new URL(s); const pieces=u.pathname.split('/').filter(Boolean); if (u.hostname==='github.com' && pieces[2]==='releases' && pieces[3]==='download' && pieces.length>=6) return {owner:pieces[0],repo:pieces[1],tag:pieces[4],name:decodeURIComponent(pieces.slice(5).join('/'))}; } catch {} return null; }
async function ghJson(req:Request, url:string) { const r=await fetch(url,{headers:ghHeaders(req)}); if(!r.ok) throw Object.assign(new Error('GitHub API HTTP '+r.status),{status:r.status}); return r.json() as Promise<any>; }
async function resolveRemote(req:Request, url:string): Promise<{ url:string; headers:Record<string,string> }> {
  if (!validUrl(url)) throw Object.assign(new Error('URL GitHub không hợp lệ'),{status:400});
  const info=assetInfo(url);
  if (info && token(req)) {
    const rel=await ghJson(req,`https://api.github.com/repos/${encodeURIComponent(info.owner)}/${encodeURIComponent(info.repo)}/releases/tags/${encodeURIComponent(info.tag)}`);
    const asset=rel.assets?.find((a:any)=>a.name===info.name);
    if(!asset) throw Object.assign(new Error('Không tìm thấy file Release'),{status:404});
    return {url:`https://api.github.com/repos/${encodeURIComponent(info.owner)}/${encodeURIComponent(info.repo)}/releases/assets/${asset.id}`, headers:{...ghHeaders(req), Accept:'application/octet-stream'}};
  }
  return {url,headers:{'User-Agent':'CineGit-Movie-Server'}};
}
async function remoteFetch(req:Request,url:string,range?:string,signal?:AbortSignal) {
  const resolved=await resolveRemote(req,url);
  const r=await fetch(resolved.url,{headers:{...resolved.headers,...(range?{Range:range}:{})},signal,redirect:'follow'});
  const ct=(r.headers.get('content-type')||'').toLowerCase();
  if(!r.ok || ct.includes('text/html') || ct.includes('application/json')) { await r.body?.cancel().catch(()=>{}); throw Object.assign(new Error('GitHub không trả về file video ('+r.status+', '+ct+')'),{status:r.ok?502:r.status}); }
  return r;
}
function returnErr(res:Response,e:unknown) { if(res.headersSent){res.end();return;} const err=e as {status?:number;message?:string};res.status(err.status && err.status>=400 && err.status<600 ? err.status:502).json({error:err.message||'Lỗi server không xác định'}); }
function rangeValues(h:string|undefined,size:number,max=8*1024*1024){
  if(size<=0) return null;
  if(!h) return {start:0,end:size-1,partial:false};
  const m=h.match(/^bytes=(\d+)-(\d*)$/);
  if(!m) return null;
  const start=Number(m[1]),end=m[2]?Math.min(Number(m[2]),size-1):size-1;
  if(!Number.isSafeInteger(start) || start>=size || end<start) return null;
  return {start,end:Math.min(end,start+max-1),partial:true};
}
async function probe(input:string,ext:string) {
  const fallback = {hasFfmpeg:HAS_FFMPEG,duration:0,videoCodec:null as string|null,audioCodec:null as string|null,width:null as number|null,height:null as number|null,needsTranscode:!NATIVE.has(ext),canCopyVideo:false};
  if(!HAS_FFPROBE) return fallback;
  try { const data=await new Promise<string>((resolve,reject)=>execFile('ffprobe',['-v','error','-show_format','-show_streams','-of','json',input],{timeout:15000,maxBuffer:2*1024*1024},(e,out)=>e?reject(e):resolve(out)));
    const obj=JSON.parse(data),v=obj.streams?.find((s:any)=>s.codec_type==='video'),a=obj.streams?.find((s:any)=>s.codec_type==='audio');
    const videoCodec=v?.codec_name||null,audioCodec=a?.codec_name||null;
    return {hasFfmpeg:HAS_FFMPEG,duration:Number(obj.format?.duration)||0,videoCodec,audioCodec,width:v?.width||null,height:v?.height||null,needsTranscode:!NATIVE.has(ext)||!['h264','vp8','vp9','av1'].includes(videoCodec)||Boolean(audioCodec&&!['aac','mp3','opus','vorbis'].includes(audioCodec)),canCopyVideo:videoCodec==='h264'&&(!v?.pix_fmt||v.pix_fmt==='yuv420p')};
  } catch {return fallback;}
}
async function startServer(){
  const app=express();app.use(express.json({limit:'1mb'}));app.use(cookieParser());
  app.get('/api/auth/status',(_q,res)=>res.json({connected:false,user:null,oauthConfigured:false}));
  app.get('/api/auth/url',(_q,res)=>res.status(501).json({error:'Đăng nhập GitHub OAuth cần triển khai qua module oauthHelpers trong bản server gốc.'}));
  app.post('/api/auth/logout',(_q,res)=>res.json({ok:true}));
  app.get('/api/server-info',(_q,res)=>res.json({rootDir:ROOT_DIR,movieCount:scan().length,hasFfmpeg:HAS_FFMPEG,hasFfprobe:HAS_FFPROBE,supportedExtensions:[...VIDEO],subtitleExtensions:[...SUBS]}));
  app.get('/api/movies',(_q,res)=>res.json({rootDir:ROOT_DIR,hasFfmpeg:HAS_FFMPEG,movies:scan().sort((a,b)=>a.name.localeCompare(b.name,'vi',{numeric:true}))}));
  app.get('/api/stream',(req,res)=>{
    const file=safePath(String(req.query.file||'')); if(!file||!fs.existsSync(file)||!VIDEO.has(extension(file))){res.status(404).json({error:'Không tìm thấy video'});return;}
    const stat=fs.statSync(file);if(!stat.isFile()){res.status(404).end();return;}
    const range=rangeValues(req.headers.range,stat.size);
    if(!range){res.status(416).set('Content-Range',`bytes */${stat.size}`).end();return;}
    res.status(range.partial?206:200).set({'Content-Type':MIME[extension(file)]||'application/octet-stream','Content-Length':String(range.end-range.start+1),'Accept-Ranges':'bytes','Cache-Control':'no-cache',...(range.partial?{'Content-Range':`bytes ${range.start}-${range.end}/${stat.size}`}:{})});
    const stream=fs.createReadStream(file,{start:range.start,end:range.end});res.on('close',()=>stream.destroy());stream.on('error',()=>res.end());stream.pipe(res);
  });
  app.get('/api/subtitle',(req,res)=>{const file=safePath(String(req.query.file||''));if(!file||!SUBS.has(extension(file))||!fs.existsSync(file)){res.status(404).end();return;}res.type('text/vtt').send(vtt(fs.readFileSync(file,'utf8'),extension(file)));});
  app.get('/api/poster',(req,res)=>{const file=safePath(String(req.query.file||''));if(!file||!IMAGES.has(extension(file))||!fs.existsSync(file)){res.status(404).end();return;}res.type(MIME[extension(file)]).sendFile(file);});
  app.post('/api/upload-chunk',(req,res)=>{
    const decode=(header:unknown)=>{try{return decodeURIComponent(String(header||''));}catch{return '';}};
    const name=safeName(decode(req.headers['x-file-name'])),id=String(req.headers['x-upload-id']||''),idx=Number(req.headers['x-chunk-index']),total=Number(req.headers['x-total-chunks']);
    if(!name||!id.match(/^[\w-]{1,100}$/)||!Number.isSafeInteger(idx)||!Number.isSafeInteger(total)||total<1||idx<0||idx>=total||![...VIDEO,...SUBS,...IMAGES].includes(extension(name))){res.status(400).json({error:'Thông tin chunk không hợp lệ'});return;}
    const temp=path.join(ROOT_DIR,`.cinegit-part-${id}`),dest=path.join(ROOT_DIR,name);
    if(idx>0 && !fs.existsSync(temp)){res.status(409).json({error:'Thiếu phần đầu tiên'});return;}
    const out=fs.createWriteStream(temp,{flags:idx===0?'w':'a'});
    req.pipe(out);req.on('error',()=>out.destroy());out.on('error',()=>{if(!res.headersSent)res.status(500).end();});
    out.on('finish',()=>{if(idx===total-1){fs.renameSync(temp,dest);res.json({ok:true,completed:true,relativePath:name,size:fs.statSync(dest).size});}else res.json({ok:true,completed:false,chunkIndex:idx});});
  });
  app.post('/api/upload',(req,res)=>{const name=safeName(decodeURIComponent(String(req.headers['x-file-name']||'')));if(!name||![...VIDEO,...SUBS,...IMAGES].includes(extension(name))){res.status(400).end();return;}const dest=path.join(ROOT_DIR,name),out=fs.createWriteStream(dest);req.pipe(out);out.on('finish',()=>res.json({ok:true,relativePath:name,size:fs.statSync(dest).size}));out.on('error',()=>res.status(500).end());});
  app.delete('/api/movies',(req,res)=>{const file=safePath(String(req.query.file||''));if(!file||!fs.existsSync(file)||!([...VIDEO,...SUBS].includes(extension(file)))){res.status(404).end();return;}fs.unlinkSync(file);res.json({ok:true});});
  app.get('/api/github',async(req,res)=>{
    const input=String(req.query.repo||DEFAULT_GITHUB_SOURCE).trim();let owner='',repo='',tag='',folder='',branch='',all=false;
    try { const u=input.startsWith('http')?new URL(input):new URL('https://github.com/'+input);if(u.hostname!=='github.com')throw new Error('Host không hợp lệ');const p=u.pathname.split('/').filter(Boolean);[owner,repo]=p; if(p[2]==='releases'){if(p[3]==='tag')tag=p[4]||'';else all=true;}else if(p[2]==='tree'){branch=p[3]||'';folder=p.slice(4).join('/');} }
    catch {res.status(400).json({error:'Đường dẫn repository không hợp lệ'});return;}
    if(!owner||!repo){res.status(400).json({error:'Thiếu owner/repo'});return;}
    const api=`https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;
    const mapAsset=(assets:any[],label:string)=>assets.filter(a=>VIDEO.has(extension(a.name))&&a.browser_download_url).map(a=>({name:title(a.name),filename:a.name,path:`releases/${label}/${a.name}`,size:a.size||0,ext:extension(a.name).slice(1).toUpperCase(),downloadUrl:a.browser_download_url,streamUrl:`/api/github/stream?url=${encodeURIComponent(a.browser_download_url)}&filename=${encodeURIComponent(a.name)}`,subtitles:assets.filter(s=>SUBS.has(extension(s.name))&&(path.basename(s.name,extension(s.name)).startsWith(path.basename(a.name,extension(a.name)))||assets.filter(x=>VIDEO.has(extension(x.name))).length===1)).map(s=>({label:s.name,lang:'vi',ext:extension(s.name),downloadUrl:s.browser_download_url})),posterUrl:assets.find(s=>IMAGES.has(extension(s.name))&&path.basename(s.name,extension(s.name))===path.basename(a.name,extension(a.name)))?.browser_download_url||null,nativePlayable:NATIVE.has(extension(a.name))}));
    try{
      if(tag||all){const releases=tag?[await ghJson(req,`${api}/releases/tags/${encodeURIComponent(tag)}`)]:await ghJson(req,`${api}/releases`);const list=Array.isArray(releases)?releases:[releases];res.json({mode:tag?'release':'releases-list',owner,repo,tag,path:tag?`releases/tag/${tag}`:'releases',dirs:list.map(r=>({name:`Release: ${r.name||r.tag_name}`,path:`releases/tag/${r.tag_name}`,tag:r.tag_name})),videos:list.flatMap(r=>mapAsset(r.assets||[],r.tag_name))});return;}
      const entries=await ghJson(req,`${api}/contents${folder?'/'+folder.split('/').map(encodeURIComponent).join('/'):''}${branch?'?ref='+encodeURIComponent(branch):''}`);
      if(!Array.isArray(entries)){res.status(400).json({error:'Hãy chọn một thư mục'});return;}
      res.json({mode:'contents',owner,repo,branch:branch||'default',path:folder,dirs:entries.filter(it=>it.type==='dir').map(it=>({name:it.name,path:it.path})),videos:entries.filter(it=>it.type==='file'&&VIDEO.has(extension(it.name))&&it.download_url).map(it=>({name:title(it.name),filename:it.name,path:it.path,size:it.size||0,ext:extension(it.name).slice(1).toUpperCase(),downloadUrl:it.download_url,streamUrl:`/api/github/stream?url=${encodeURIComponent(it.download_url)}&filename=${encodeURIComponent(it.name)}`,subtitles:[],posterUrl:null,nativePlayable:NATIVE.has(extension(it.name))}))});
    }catch(e){returnErr(res,e);}
  });
  app.get('/api/github/stream',async(req,res)=>{
    const url=String(req.query.url||''),file=String(req.query.filename||'video.mp4');
    if(!validUrl(url)){res.status(400).json({error:'URL không hợp lệ'});return;}
    const ctrl=new AbortController();res.on('close',()=>ctrl.abort());
    try{
      const MAX=6*1024*1024,match=req.headers.range?.match(/^bytes=(\d+)-(\d*)$/),start=match?Number(match[1]):0;
      if(!Number.isSafeInteger(start)){res.status(416).end();return;}
      const e=match?.[2]?Math.min(Number(match[2]),start+MAX-1):start+MAX-1;
      const up=await remoteFetch(req,url,`bytes=${start}-${e}`,ctrl.signal);
      const cr=up.headers.get('content-range'),cl=up.headers.get('content-length');
      if(up.status===206&&!cr){await up.body?.cancel().catch(()=>{});res.status(502).json({error:'GitHub trả về 206 nhưng thiếu Content-Range'});return;}
      if(up.status===200 && start>0){await up.body?.cancel().catch(()=>{});res.status(502).json({error:'Nguồn video không hỗ trợ tua Range'});return;}
      res.status(up.status).set({'Content-Type':MIME[extension(file)]||'application/octet-stream','Cache-Control':'no-cache',...(cr?{'Content-Range':cr}:{}),...(cl?{'Content-Length':cl}:{}),...(up.status===206?{'Accept-Ranges':'bytes'}:{})});
      if(!up.body){res.end();return;}const node=Readable.fromWeb(up.body as unknown as WebReadableStream);res.on('close',()=>node.destroy());node.on('error',()=>res.end());node.pipe(res);
    }catch(e){if(!ctrl.signal.aborted)returnErr(res,e);}
  });
  app.get('/api/github/subtitle',async(req,res)=>{try{const url=String(req.query.url||'');const r=await remoteFetch(req,url);res.type('text/vtt').send(vtt(await r.text(),extension(new URL(url).pathname)));}catch(e){returnErr(res,e);}});
  app.get('/api/probe',async(req,res)=>{try{let f=String(req.query.file||''),gh=String(req.query.githubUrl||'');if(f){const p=safePath(f);if(!p||!fs.existsSync(p)){res.status(404).end();return;}res.json(await probe(p,extension(p)));return;}if(gh){const remote=await resolveRemote(req,gh);res.json(await probe(remote.url,extension(String(req.query.filename||'video.mp4'))));return;}res.status(400).end();}catch(e){returnErr(res,e);}});
  async function runFfmpeg(req:Request,res:Response,download:boolean){
    if(!HAS_FFMPEG){res.status(501).json({error:'Chưa cài FFmpeg'});return;}
    try{const f=String(req.query.file||''),g=String(req.query.githubUrl||'');let input='',ext='',remote=false;
      if(f){const p=safePath(f);if(!p||!fs.existsSync(p)){res.status(404).end();return;}input=p;ext=extension(p);}else if(g){const resolved=await resolveRemote(req,g);input=resolved.url;ext=extension(String(req.query.filename||'video.mp4'));remote=true;}else{res.status(400).end();return;}
      const mode=String(req.query.mode||'auto');const start=Math.max(0,Math.min(1e8,Number(req.query.start)||0));const af=buildFfmpegAudioFilterChain(dspFromQuery(req.query as Record<string,unknown>));
      const meta=mode==='full'?null:await probe(input,ext);const args=['-hide_banner','-loglevel','error'];
      if(remote)args.push('-reconnect','1','-reconnect_streamed','1','-reconnect_delay_max','2');
      if(start&&!download)args.push('-ss',start.toFixed(2));args.push('-i',input);
      if(meta?.canCopyVideo)args.push('-c:v','copy');else args.push('-c:v','libx264','-preset','veryfast','-pix_fmt','yuv420p','-crf','23','-vf',"scale='min(1920,iw)':-2");
      if(af)args.push('-af',af);args.push('-c:a','aac','-b:a','160k','-ac','2','-sn','-f','mp4','-movflags','frag_keyframe+empty_moov+default_base_moof','-reset_timestamps','1','pipe:1');
      const child=spawn('ffmpeg',args,{stdio:['ignore','pipe','pipe']});let stderr='';child.stderr.on('data',(b:Buffer)=>{stderr=(stderr+b.toString()).slice(-3000);});
      let started=false;child.stdout.once('data',(first:Buffer)=>{started=true;res.status(200).set({'Content-Type':'video/mp4','Cache-Control':'no-store',...(download?{'Content-Disposition':'attachment; filename="video_DSP.mp4"'}:{})});res.write(first);child.stdout.pipe(res);});
      child.on('error',(e)=>{if(!res.headersSent)res.status(500).json({error:e.message});else res.end();});
      child.on('close',(code)=>{if(code && !started && !res.headersSent)res.status(502).json({error:'FFmpeg không đọc được nguồn phim',detail:stderr.slice(-500)});else if(!res.writableEnded)res.end();});
      res.on('close',()=>{if(!child.killed)child.kill('SIGKILL');});
    }catch(e){returnErr(res,e);}
  }
  app.get('/api/transcode',(req,res)=>{void runFfmpeg(req,res,false);});
  app.get('/api/export-dsp',(req,res)=>{void runFfmpeg(req,res,true);});
  app.get('/api/thumbnail',(req,res)=>{const f=safePath(String(req.query.file||''));if(!HAS_FFMPEG||!f||!fs.existsSync(f)){res.status(404).end();return;}const child=spawn('ffmpeg',['-hide_banner','-loglevel','error','-ss','3','-i',f,'-frames:v','1','-vf','scale=640:-1','-f','image2','-vcodec','mjpeg','pipe:1']);res.type('image/jpeg');child.stdout.pipe(res);res.on('close',()=>child.kill());});
  app.post('/api/split-video',(_req,res)=>res.status(501).json({error:'Chức năng chia video chưa có trong bản sửa tối giản. Giữ file server gốc nếu bạn cần tính năng này.'}));
  app.post('/api/github/publish-asset',(_req,res)=>res.status(501).json({error:'Chức năng đăng tải Release qua OAuth chưa có trong bản sửa tối giản.'}));
  const dist=path.resolve(process.cwd(),'dist'),index=path.join(dist,'index.html');
  if(process.env.NODE_ENV==='development'||!fs.existsSync(index)){const vite=await createViteServer({server:{middlewareMode:true},appType:'spa'});app.use(vite.middlewares);}else{app.use(express.static(dist));app.get('*',(_q,res)=>res.sendFile(index));}
  app.listen(PORT,'0.0.0.0',()=>console.log(`CineGit listening http://localhost:${PORT}, movies=${ROOT_DIR}, ffmpeg=${HAS_FFMPEG}`));
}
startServer().catch(e=>{console.error(e);process.exitCode=1;});
