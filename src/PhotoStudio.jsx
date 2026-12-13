import React,{useEffect,useRef,useState} from 'react'
import {supabase,configured} from './supabase'
import {Upload,Scissors,Download,ImagePlus,Sparkles,RefreshCw,SlidersHorizontal,CheckCircle2,AlertTriangle,LoaderCircle,Search,Eraser,WandSparkles,Images} from 'lucide-react'

let transformersPromise=null,upscalerPromise=null
async function getTransformers(){if(!transformersPromise)transformersPromise=import(/* @vite-ignore */ 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2');return transformersPromise}
const backgrounds=[
 {id:'transparent',label:'Прозорий',kind:'transparent'},
 {id:'white',label:'Білий',color:'#ffffff'},
 {id:'soft',label:'Світло-сірий',color:'#f1f4f8'},
 {id:'warm',label:'Теплий беж',color:'#f1e8dc'},
 {id:'dark',label:'Графіт',color:'#202938'},
 {id:'blue',label:'Синій градієнт',kind:'gradient',a:'#e6efff',b:'#b7c9ed'},
 {id:'violet',label:'Фіолетовий градієнт',kind:'gradient',a:'#f0eaff',b:'#c9b8ed'}
]
const ratios=[['1:1',1],['4:5',.8],['3:4',.75],['16:9',16/9],['Оригінал',0]]
function loadImage(file){return new Promise((resolve,reject)=>{const url=URL.createObjectURL(file),img=new Image();img.onload=()=>resolve({img,url});img.onerror=()=>{URL.revokeObjectURL(url);reject(Error('Не вдалося відкрити це зображення.'))};img.src=url})}
function maskCanvasFromRaw(raw,width,height){
 if(!raw?.data||!raw.width||!raw.height)throw Error('Модель не повернула маску об’єкта. Спробуй інше фото.')
 const c=document.createElement('canvas');c.width=raw.width;c.height=raw.height
 const ctx=c.getContext('2d',{willReadFrequently:true}),image=ctx.createImageData(c.width,c.height)
 const data=raw.data,channels=raw.channels||1
 let max=0
 for(let i=0;i<data.length;i++)if(Number(data[i])>max)max=Number(data[i])
 const scale=max<=1.01?255:1
 for(let p=0;p<c.width*c.height;p++){
  const v=Math.max(0,Math.min(255,Number(data[p*channels]||0)*scale)),i=p*4
  image.data[i]=255;image.data[i+1]=255;image.data[i+2]=255;image.data[i+3]=v
 }
 ctx.putImageData(image,0,0)
 const full=document.createElement('canvas');full.width=width;full.height=height
 full.getContext('2d').drawImage(c,0,0,width,height)
 return full
}
function drawBackground(ctx,w,h,bg){
 const item=backgrounds.find(x=>x.id===bg)||backgrounds[1]
 if(item.kind==='transparent')return
 if(item.kind==='gradient'){const g=ctx.createLinearGradient(0,0,w,h);g.addColorStop(0,item.a);g.addColorStop(1,item.b);ctx.fillStyle=g}
 else ctx.fillStyle=item.color
 ctx.fillRect(0,0,w,h)
}
export default function PhotoStudio({session,onAddImage,productContext,imageToProcess,onImageProcessed}){
 const fileRef=useRef(null),backgroundFileRef=useRef(null),canvasRef=useRef(null),sourceRef=useRef(null),maskRef=useRef(null),previewUrlRef=useRef('')
 const [file,setFile]=useState(null),[preview,setPreview]=useState(''),[mask,setMask]=useState(null),[bg,setBg]=useState('white'),[ratio,setRatio]=useState('1:1'),[resolution,setResolution]=useState(1200)
 const [brightness,setBrightness]=useState(100),[contrast,setContrast]=useState(105),[saturation,setSaturation]=useState(105),[shadow,setShadow]=useState(true)
 const [headline,setHeadline]=useState(''),[busy,setBusy]=useState(''),[message,setMessage]=useState(''),[error,setError]=useState('')
 const [modelReady,setModelReady]=useState(false),[aiVariants,setAiVariants]=useState([]),[aiSelected,setAiSelected]=useState(''),[customBgImage,setCustomBgImage]=useState(null),[backgroundQuery,setBackgroundQuery]=useState(''),[backgroundResults,setBackgroundResults]=useState([]),[backgroundSearchBusy,setBackgroundSearchBusy]=useState(false)
 useEffect(()=>{return()=>{if(previewUrlRef.current)URL.revokeObjectURL(previewUrlRef.current)}},[])
 useEffect(()=>{if(!file||!preview)return;let alive=true;(async()=>{try{const img=new Image();img.src=preview;await img.decode();if(alive)sourceRef.current=img}catch{}})();return()=>{alive=false}},[file,preview])
 useEffect(()=>{const canvas=canvasRef.current,img=sourceRef.current;if(!canvas||!img)return
  const selectedVariant=aiVariants.find(v=>v.id===aiSelected)
  if(selectedVariant&&bg!=='custom'){const output=new Image();output.onload=()=>{const ratioValue=ratios.find(x=>x[0]===ratio)?.[1]||1;let w=resolution,h=resolution;if(ratio==='Оригінал'){const scale=resolution/Math.max(output.naturalWidth,output.naturalHeight);w=Math.max(1,Math.round(output.naturalWidth*scale));h=Math.max(1,Math.round(output.naturalHeight*scale))}else if(ratioValue>=1){w=resolution;h=Math.round(resolution/ratioValue)}else{h=Math.round(resolution/ratioValue);w=resolution}canvas.width=w;canvas.height=h;const ctx=canvas.getContext('2d');ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.clearRect(0,0,w,h);ctx.drawImage(output,0,0,w,h)};output.src=selectedVariant.url;return}
  const sourceW=img.naturalWidth,sourceH=img.naturalHeight,ratioValue=ratios.find(x=>x[0]===ratio)?.[1]||0
  let w=resolution,h=resolution
  if(ratio==='Оригінал'){const scale=resolution/Math.max(sourceW,sourceH);w=Math.max(1,Math.round(sourceW*scale));h=Math.max(1,Math.round(sourceH*scale))}
  else if(ratioValue>=1){w=resolution;h=Math.round(resolution/ratioValue)}else{h=Math.round(resolution/ratioValue);w=resolution}
  canvas.width=w;canvas.height=h
  const ctx=canvas.getContext('2d');ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.clearRect(0,0,w,h);if(bg==='custom'&&customBgImage){const scaleBg=Math.max(w/customBgImage.naturalWidth,h/customBgImage.naturalHeight),bw=customBgImage.naturalWidth*scaleBg,bh=customBgImage.naturalHeight*scaleBg;ctx.drawImage(customBgImage,(w-bw)/2,(h-bh)/2,bw,bh)}else drawBackground(ctx,w,h,bg)
  const cutout=document.createElement('canvas');cutout.width=sourceW;cutout.height=sourceH
  const cutCtx=cutout.getContext('2d');cutCtx.filter=`brightness(${brightness}%) contrast(${contrast}%) saturate(${saturation}%)`;cutCtx.drawImage(img,0,0);cutCtx.filter='none'
  if(maskRef.current){cutCtx.globalCompositeOperation='destination-in';cutCtx.drawImage(maskRef.current,0,0,sourceW,sourceH);cutCtx.globalCompositeOperation='source-over'}
  const pad=Math.min(w,h)*.09,scale=Math.min((w-pad*2)/sourceW,(h-pad*2)/sourceH),dw=sourceW*scale,dh=sourceH*scale,dx=(w-dw)/2,dy=(h-dh)/2-(headline?Math.min(24,h*.025):0)
  if(shadow&&bg!=='transparent'){ctx.save();ctx.shadowColor='rgba(15,23,42,.22)';ctx.shadowBlur=Math.max(12,w*.025);ctx.shadowOffsetY=Math.max(5,h*.012);ctx.drawImage(cutout,dx,dy,dw,dh);ctx.restore()}
  else ctx.drawImage(cutout,dx,dy,dw,dh)
  if(headline.trim()){ctx.save();ctx.fillStyle=bg==='dark'?'#ffffff':'#26364e';ctx.textAlign='center';ctx.textBaseline='top';ctx.font='700 '+Math.max(22,Math.round(w*.032))+'px Arial,sans-serif';ctx.fillText(headline.trim().slice(0,70),w/2,Math.max(22,h*.035),w*.84);ctx.restore()}
 },[file,preview,mask,bg,ratio,resolution,brightness,contrast,saturation,shadow,headline,aiSelected,aiVariants,customBgImage])
 const chooseFile=async(f,{preserveVariants=false}={})=>{if(!f)return;if(!f.type.startsWith('image/')){setError('Вибери файл зображення.');return}if(f.size>18*1024*1024){setError('Файл завеликий. Максимальний розмір — 18 МБ.');return}
  try{const {url,img}=await loadImage(f);if(img.naturalWidth*img.naturalHeight>16000000){URL.revokeObjectURL(url);throw Error('Зображення має надто високу роздільність. Для стабільної роботи вибери фото до 16 мегапікселів.')}if(previewUrlRef.current)URL.revokeObjectURL(previewUrlRef.current);previewUrlRef.current=url;sourceRef.current=img;setFile(f);setPreview(url);setMask(null);maskRef.current=null;if(!preserveVariants){setAiVariants([]);setAiSelected('')}setBg('white');setError('');setMessage('Фото завантажено. Можна видалити фон або оформити його.');onImageProcessed?.()}catch(e){setError(e.message)}
 }
 useEffect(()=>{if(!imageToProcess?.url)return;let cancelled=false;(async()=>{try{setBusy('import');setError('');let blob;try{const response=await fetch(imageToProcess.url);if(!response.ok)throw Error('HTTP '+response.status);blob=await response.blob();if(!blob.type.startsWith('image/'))throw Error('За посиланням не знайдено файл зображення.')}catch(directError){if(!session?.access_token)throw Error('Сайт-джерело обмежив завантаження фото. Потрібен вхід адміністратора, щоб безпечно передати зображення через сервер.');const proxyResponse=await fetch('/api/ai-studio',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+session.access_token},body:JSON.stringify({mode:'background-image-proxy',url:imageToProcess.url})});const proxyResult=await proxyResponse.json();if(!proxyResponse.ok||!proxyResult.image)throw Error(proxyResult.error||'Не вдалося отримати фото через захищений серверний канал.');const imageResponse=await fetch(proxyResult.image);blob=await imageResponse.blob();if(!blob.type.startsWith('image/'))throw directError}if(cancelled)return;const ext=blob.type.includes('png')?'png':blob.type.includes('webp')?'webp':'jpg';await chooseFile(new File([blob],'amazonsan-found-photo.'+ext,{type:blob.type}));setMessage('Знайдене фото завантажено у Фотостудію. Тепер можна видалити фон, підібрати нову сцену та додати ефекти.')}catch(e){if(!cancelled)setError('Не вдалося передати знайдене фото: '+(e?.message||'помилка завантаження'))}finally{if(!cancelled)setBusy('')}})();return()=>{cancelled=true}},[imageToProcess?.id]);
 const chooseCustomBackground=async(file)=>{
  if(!file)return;
  if(!file.type.startsWith('image/')){setError('Вибери файл зображення для фону.');return}
  if(file.size>8*1024*1024){setError('Фон має бути не більшим за 8 МБ.');return}
  try{const loaded=await loadImage(file);URL.revokeObjectURL(loaded.url);setCustomBgImage(loaded.img);setAiSelected('');setBg('custom');setError('');setMessage('Власний фон додано. Товар розміщено поверх нього.');}
  catch(e){setError(e.message||'Не вдалося відкрити фон.')}
 }
 const searchBackgrounds=async()=>{
  const query=backgroundQuery.trim();if(query.length<2){setError('Напиши, який фон потрібно знайти.');return}
  if(!session?.access_token){setError('Потрібен вхід адміністратора для пошуку фону.');return}
  setBackgroundSearchBusy(true);setError('');setBackgroundResults([]);
  try{const response=await fetch('/api/ai-studio',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+session.access_token},body:JSON.stringify({mode:'background-search',query})});const result=await response.json();if(!response.ok)throw Error(result.error||'Не вдалося знайти фото.');setBackgroundResults(result.images||[]);if(!(result.images||[]).length)setMessage('За цим запитом фото не знайдено. Спробуй інші слова.')}
  catch(e){setError('Не вдалося знайти фон: '+(e.message||'помилка пошуку'))}
  finally{setBackgroundSearchBusy(false)}
 }
 const useFoundBackground=async(item)=>{
  if(!item?.url||!session?.access_token)return;
  setBusy('background');setError('');setMessage('Завантажую вибране фото фону…');
  try{const response=await fetch('/api/ai-studio',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+session.access_token},body:JSON.stringify({mode:'background-image-proxy',url:item.url})});const result=await response.json();if(!response.ok)throw Error(result.error||'Джерело не дозволило завантажити фото.');const image=new Image();image.src=result.image;await image.decode();setCustomBgImage(image);setAiSelected('');setBg('custom');setMessage('Фон «'+(item.description||'з пошуку')+'» додано до товару.');}
  catch(e){setError('Не вдалося застосувати знайдений фон: '+(e.message||'помилка завантаження'))}
  finally{setBusy('')}
 }
 const removeBackground=async()=>{
  if(!file||!preview)return
  if(!session?.access_token){setError('Потрібен вхід адміністратора для видалення фону.');return}
  if(!configured){setError('Спочатку підключи Supabase — він потрібен для безпечної тимчасової передачі фото на обробку.');return}
  setBusy('remove');setError('');setMessage('Тимчасово передаю фото на сервер. Телефон не завантажуватиме важку AI-модель…')
  let tempPath=''
  try{
   const ext=file.type==='image/png'?'png':file.type==='image/webp'?'webp':'jpg'
   tempPath=`${session.user.id}/temp-background-${Date.now()}-${crypto.randomUUID()}.${ext}`
   const {error:uploadError}=await supabase.storage.from('product-images').upload(tempPath,file,{upsert:false,contentType:file.type})
   if(uploadError)throw Error('Не вдалося тимчасово передати фото у сховище: '+uploadError.message)
   const {data:publicData}=supabase.storage.from('product-images').getPublicUrl(tempPath)
   if(!publicData?.publicUrl)throw Error('Не вдалося отримати тимчасове посилання на фото.')
   setMessage('ШІ видаляє фон на сервері Cloudflare. Це не навантажує пам’ять телефона…')
   const response=await fetch('/api/ai-studio',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+session.access_token},body:JSON.stringify({mode:'background-remove',url:publicData.publicUrl})})
   if(!response.ok){
    let detail='Сервер не зміг видалити фон.'
    try{const result=await response.json();detail=result.error||detail}catch{}
    throw Error(detail)
   }
   const cutoutBlob=await response.blob()
   if(!cutoutBlob.type.includes('png'))throw Error('Сервер повернув результат не у форматі PNG.')
   const cutoutUrl=URL.createObjectURL(cutoutBlob)
   try{
    const cutoutImage=new Image();cutoutImage.src=cutoutUrl;await cutoutImage.decode()
    const img=sourceRef.current
    if(!img?.naturalWidth||!img?.naturalHeight)throw Error('Не вдалося прочитати вихідне фото.')
    const alphaMask=document.createElement('canvas');alphaMask.width=img.naturalWidth;alphaMask.height=img.naturalHeight
    const maskContext=alphaMask.getContext('2d')
    maskContext.drawImage(cutoutImage,0,0,alphaMask.width,alphaMask.height)
    maskRef.current=alphaMask
    setMask({ready:true})
    setBg('transparent')
    setAiVariants([])
    setAiSelected('')
    setModelReady(true)
    setMessage('Фон видалено. Тепер ШІ може створити шість тематичних рекламних сцен для цього товару.')
   }finally{URL.revokeObjectURL(cutoutUrl)}
  }catch(e){
   console.error('Cloudflare Images background removal failed:',e)
   setError('Не вдалося видалити фон: '+(e?.message||'невідома помилка'))
   setMessage('')
  }finally{
   if(tempPath){try{await supabase.storage.from('product-images').remove([tempPath])}catch(cleanupError){console.warn('Temporary source cleanup failed:',cleanupError)}}
   setBusy('')
  }
 }
 const makeProductAssets=async()=>{
  const img=sourceRef.current,maskCanvas=maskRef.current
  if(!img||!maskCanvas)throw Error('Спочатку видали фон за допомогою ШІ.')
  const size=1024,base=document.createElement('canvas');base.width=size;base.height=size
  const ctx=base.getContext('2d',{willReadFrequently:true}),scale=Math.min(size/img.naturalWidth,size/img.naturalHeight)
  const dw=Math.max(1,Math.round(img.naturalWidth*scale)),dh=Math.max(1,Math.round(img.naturalHeight*scale)),dx=Math.round((size-dw)/2),dy=Math.round((size-dh)/2)
  ctx.drawImage(img,dx,dy,dw,dh)
  const maskSmall=document.createElement('canvas');maskSmall.width=size;maskSmall.height=size
  maskSmall.getContext('2d').drawImage(maskCanvas,dx,dy,dw,dh)
  ctx.globalCompositeOperation='destination-in';ctx.drawImage(maskSmall,0,0);ctx.globalCompositeOperation='source-over'
  const pixels=ctx.getImageData(0,0,size,size).data
  let minX=size,minY=size,maxX=-1,maxY=-1
  for(let y=0;y<size;y++)for(let x=0;x<size;x++)if(pixels[(y*size+x)*4+3]>12){if(x<minX)minX=x;if(x>maxX)maxX=x;if(y<minY)minY=y;if(y>maxY)maxY=y}
  if(maxX<minX||maxY<minY)throw Error('Не вдалося знайти товар після видалення фону. Повтори видалення.')
  const cropW=maxX-minX+1,cropH=maxY-minY+1,pad=64,fit=Math.min((size-pad*2)/cropW,(size-pad*2)/cropH),outW=cropW*fit,outH=cropH*fit
  const cutout=document.createElement('canvas');cutout.width=size;cutout.height=size
  cutout.getContext('2d').drawImage(base,minX,minY,cropW,cropH,(size-outW)/2,(size-outH)/2,outW,outH)
  const reference=document.createElement('canvas');reference.width=480;reference.height=480
  reference.getContext('2d').drawImage(cutout,0,0,480,480)
  return {reference:reference.toDataURL('image/png'),cutout}
 }
 const composeProductImage=async(backgroundUrl,cutout)=>{
  const background=new Image();background.src=backgroundUrl;await background.decode()
  const size=1024,canvas=document.createElement('canvas');canvas.width=size;canvas.height=size
  const ctx=canvas.getContext('2d');ctx.drawImage(background,0,0,size,size)
  const productSize=Math.round(size*.88),offset=Math.round((size-productSize)/2)
  ctx.save();ctx.shadowColor='rgba(10,18,32,.28)';ctx.shadowBlur=34;ctx.shadowOffsetY=16;ctx.drawImage(cutout,offset,offset,productSize,productSize);ctx.restore()
  ctx.drawImage(cutout,offset,offset,productSize,productSize)
  return canvas.toDataURL('image/png')
 }
 const createAiBackgrounds=async()=>{
  if(!file){setError('Спочатку завантаж фото товару.');return}
  if(!session?.access_token){setError('Потрібен вхід адміністратора для генерації фото.');return}
  if(!maskRef.current){setError('');await removeBackground();if(!maskRef.current)return}
  setBusy('generate');setError('');setAiVariants([]);setAiSelected('')
  const styles=[{id:'premium',label:'Преміальна предметна зйомка'},{id:'modern',label:'Тематична рекламна сцена'},{id:'lifestyle',label:'Природне використання'},{id:'bright',label:'Світла мінімалістична студія'},{id:'wood',label:'Тепла сцена з натуральними текстурами'},{id:'vibrant',label:'Яскрава кольорова реклама'}]
  try{
   const assets=await makeProductAssets()
   const failed=[]
   for(let i=0;i<styles.length;i++){
    const style=styles[i]
    setMessage('Створюю варіант '+(i+1)+' із '+styles.length+': '+style.label+'. Не закривай фотостудію…')
    try{
     const response=await fetch('/api/ai-studio',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+session.access_token},body:JSON.stringify({mode:'photo-background',image:assets.reference,style:style.id,productContext})})
     const result=await response.json()
     if(!response.ok)throw Error(result.error||'Сервіс генерації фото тимчасово недоступний.')
     if(!result.image)throw Error('AI не повернув готове зображення.')
     const backgroundUrl='data:'+(result.mimeType||'image/png')+';base64,'+result.image,composedUrl=await composeProductImage(backgroundUrl,assets.cutout);const variant={id:style.id+'-'+Date.now(),label:style.label,url:composedUrl}
     setAiVariants(old=>[...old,variant])
     setMessage('Готово '+(i+1)+' із '+styles.length+'. '+(i<styles.length-1?'Створюю наступний варіант…':'Усі варіанти готові. Вибери той, що подобається.'))
    }catch(variantError){failed.push(style.label);console.warn('AMAZONSAN background variant failed:',style.id,variantError)}
   }
   if(failed.length){setMessage('Створено '+(styles.length-failed.length)+' із '+styles.length+' варіантів. Частина стилів не пройшла перевірку генератора; успішні фото доступні нижче. Спробуй повторити генерацію, щоб отримати відсутні варіанти.');if(failed.length===styles.length)setError('Не вдалося створити жодного фону. Спробуй інше фото товару або повтори генерацію.')}else{setMessage('Усі '+styles.length+' варіантів готові. Вибери той, що подобається.')}
  }catch(e){setError('Не вдалося створити новий фон: '+(e?.message||'невідома помилка'));setMessage('Якщо один або кілька варіантів уже створені, їх можна вибрати нижче.')}
  finally{setBusy('')}
 }
 const useAiVariant=variant=>{
  setAiSelected(variant.id);setBg('white');setError('');setMessage('Варіант «'+variant.label+'» вибрано. Оригінал і вирізаний товар залишаються незмінними — можна будь-коли повернутися до них.')
 }
 const restoreCutout=()=>{
  setAiSelected('');setBg('transparent');setError('');setMessage('Повернулися до оригінального товару з прозорим фоном. Можна вибрати інший згенерований варіант або створити нові.')
 }
 const upscaleImage=async()=>{
  const img=sourceRef.current
  if(!preview||!img)return
  if(img.naturalWidth*img.naturalHeight>4000000){setError('Для AI-збільшення ×2 вибери оригінал до 4 мегапікселів. Великі фото можна зберегти у форматі 2400 px без AI-збільшення.');return}
  setBusy('upscale');setError('');setMessage('Завантажую відкриту модель Swin2SR для локального збільшення…')
  try{
   if(!upscalerPromise){
    upscalerPromise=(async()=>{
     const lib=await getTransformers()
     if(navigator.gpu){try{return await lib.pipeline('image-to-image','Xenova/swin2SR-classical-sr-x2-64',{device:'webgpu',dtype:'fp16'})}catch(e){console.warn('WebGPU недоступний для збільшення, пробую WASM',e)}}
     return await lib.pipeline('image-to-image','Xenova/swin2SR-classical-sr-x2-64',{device:'wasm',dtype:'q8'})
    })()
   }
   const upscaler=await upscalerPromise;setMessage('AI-модель збільшує зображення вдвічі. Не закривай цю вкладку…')
   const response=await upscaler(preview),raw=Array.isArray(response)?response[0]:response
   if(!raw?.data||!raw.width||!raw.height)throw Error('Модель не повернула готове зображення.')
   const out=document.createElement('canvas');out.width=raw.width;out.height=raw.height
   const ctx=out.getContext('2d'),pixels=ctx.createImageData(raw.width,raw.height),channels=raw.channels||3
   for(let i=0;i<raw.width*raw.height;i++){
    const si=i*channels,di=i*4
    pixels.data[di]=raw.data[si]||0;pixels.data[di+1]=raw.data[si+(channels>1?1:0)]||0;pixels.data[di+2]=raw.data[si+(channels>2?2:0)]||0;pixels.data[di+3]=channels>3?raw.data[si+3]:255
   }
   ctx.putImageData(pixels,0,0)
   const blob=await new Promise((resolve,reject)=>out.toBlob(b=>b?resolve(b):reject(Error('Не вдалося створити PNG.')),'image/png'))
   await chooseFile(new File([blob],'amazonsan-ai-upscale.png',{type:'image/png'}))
   setMessage('AI-збільшення ×2 завершено. Перевір логотипи, написи та дрібні елементи; після цього за потреби видали фон повторно.')
  }catch(e){upscalerPromise=null;setError('Не вдалося збільшити фото: '+(e?.message||'невідома помилка')+'. Спробуй менше зображення або повтори запуск.');setMessage('')}
  finally{setBusy('')}
 }
 const exportBlob=type=>new Promise((resolve,reject)=>{const c=canvasRef.current;if(!c)return reject(Error('Немає готового зображення'));c.toBlob(b=>b?resolve(b):reject(Error('Браузер не зміг сформувати файл.')),type,type==='image/jpeg'?.92:.9)})
 const download=async(type='image/png')=>{try{const blob=await exportBlob(type),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='amazonsan-photo-'+Date.now()+(type==='image/png'?'.png':type==='image/jpeg'?'.jpg':'.webp');a.click();setTimeout(()=>URL.revokeObjectURL(url),1500);setMessage('Фото збережено на пристрій.')}catch(e){setError(e.message)}}
 const addToCatalog=async()=>{
  if(!configured||!session?.user?.id){setError('Щоб додати фото до картки, увійди як адміністратор і підключи Supabase. Поки що можна завантажити файл на пристрій.');return}
  setBusy('upload');setError('');setMessage('Завантажую готове фото у сховище AMAZONSAN…')
  try{
   const transparent=bg==='transparent',blob=await exportBlob(transparent?'image/png':'image/webp'),ext=transparent?'png':'webp',path=`${session.user.id}/edited-${Date.now()}-${crypto.randomUUID()}.${ext}`
   const {error:uploadError}=await supabase.storage.from('product-images').upload(path,blob,{upsert:false,contentType:transparent?'image/png':'image/webp'})
   if(uploadError)throw uploadError
   const {data}=supabase.storage.from('product-images').getPublicUrl(path)
   const item={url:data.publicUrl,description:aiSelected?'AI-згенероване рекламне фото · '+(aiVariants.find(v=>v.id===aiSelected)?.label||'новий фон'):'Оброблене фото товару · '+(transparent?'прозорий фон':backgrounds.find(x=>x.id===bg)?.label),source:'Фотостудія AMAZONSAN',edited:true,storagePath:path}
   onAddImage?.(item);setMessage('Фото додано до проєкту та готової картки.');setError('')
  }catch(e){setError('Не вдалося завантажити фото: '+(e?.message||'перевір сховище product-images у Supabase.'));setMessage('')}
  finally{setBusy('')}
 }
 return <div className="ais-photo-studio">
  <div className="ais-photo-head"><div><small>СЕРВЕРНЕ ВИДАЛЕННЯ ФОНУ · AI-ГЕНЕРАЦІЯ</small><h3>Створи привабливе фото товару</h3><p>Одне завантаження фото — автоматичне видалення фону на сервері — шість тематичних рекламних сцен від ШІ. Оригінал зберігається, можна перемикатися між варіантами.</p></div><span><ShieldCheckIcon/> 6 варіантів фону</span></div>
  <div className="ais-photo-upload">
   <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>{chooseFile(e.target.files?.[0]);e.target.value=''}}/>
   <button className="ais-secondary" onClick={()=>fileRef.current?.click()}><Upload size={16}/>{file?'Вибрати інше фото':'Завантажити фото товару'}</button>
   <small>PNG, JPG або WebP · до 18 МБ. Найкраще працюють чіткі фото товару на простому фоні.</small>
  </div>
  {file&&<div className="ais-photo-control-card ais-background-tools"><b><ImagePlus size={15}/> Власний фон або фото з пошуку</b>
   <input ref={backgroundFileRef} type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>{chooseCustomBackground(e.target.files?.[0]);e.target.value=''}} style={{display:'none'}}/>
   <button className="ais-secondary" onClick={()=>backgroundFileRef.current?.click()} disabled={!!busy}><Upload size={15}/> Завантажити фон із пристрою</button>
   <label>Знайти фото фону<input value={backgroundQuery} onChange={e=>setBackgroundQuery(e.target.value)} onKeyDown={e=>{if(e.key==='Enter')searchBackgrounds()}} placeholder="Наприклад: затишна кухня, студія, природа"/></label>
   <button className="ais-secondary" onClick={searchBackgrounds} disabled={backgroundSearchBusy||!!busy}><Search size={15}/>{backgroundSearchBusy?'Шукаю фото…':'Знайти фото фону'}</button>
   {backgroundResults.length>0&&<div className="ais-background-results">{backgroundResults.map((item,i)=><button type="button" key={item.url+'-'+i} onClick={()=>useFoundBackground(item)} disabled={!!busy} title={item.description||'Використати цей фон'}><img src={item.url} alt={item.description||'Знайдений фон'} loading="lazy"/><span>{item.description||item.source||'Використати фон'}</span></button>)}</div>}
   {bg==='custom'&&<small className="ais-photo-good"><CheckCircle2 size={13}/> Власний фон застосовано. Вибір іншого фону замінить його.</small>}
   <small>Пошук показує фото з інтернету. Перевір умови використання зображення перед публікацією.</small>
  </div>}
  {file&&<div className="ais-photo-layout">
   <div className="ais-photo-preview"><div className="ais-photo-preview-top"><b>Попередній перегляд</b><small>{file.name} · {Math.round(file.size/1024)} КБ</small></div><div className="ais-photo-canvas-wrap"><canvas ref={canvasRef}/></div><div className="ais-photo-downloads"><button className="ais-secondary" onClick={()=>download(bg==='transparent'?'image/png':'image/webp')}><Download size={14}/> Завантажити фото</button><button className="ais-primary" onClick={addToCatalog} disabled={!!busy}><ImagePlus size={14}/>{busy==='upload'?'Завантажую…':'Додати до картки товару'}</button></div></div>
   <div className="ais-photo-controls">
    <div className="ais-photo-control-card"><b><Scissors size={15}/> Крок 1 · Видалити фон</b><p>Фон видаляється на сервері Cloudflare. Телефон не завантажує важку модель і не виконує складні AI-обчислення.</p><button className="ais-primary" onClick={removeBackground} disabled={!!busy}>{busy==='remove'?<><LoaderCircle className="ais-spin" size={15}/> Обробляю…</>:<><Eraser size={15}/> {mask?'Повторити видалення фону':'Видалити фон за допомогою ШІ'}</>}</button>{modelReady&&<small className="ais-photo-good"><CheckCircle2 size={13}/> Серверна обробка доступна</small>}</div>
    <div className="ais-photo-control-card ais-ai-generate-card"><b><Sparkles size={15}/> Крок 2 · Накласти новий фон</b><p>Одна кнопка запускає весь процес: якщо фон ще не видалено, ШІ спочатку зробить це автоматично, а потім створить шість тематичних рекламних сцен й збереже оригінальний товар без перемальовування.</p><button className="ais-primary" onClick={createAiBackgrounds} disabled={!file||!!busy}>{busy==='generate'?<><LoaderCircle className="ais-spin" size={15}/> Створюю варіанти…</>:<><Images size={15}/> Автоматично створити 6 варіантів</>}</button>{!mask&&<small>Видалення фону відбудеться автоматично перед генерацією.</small>}</div>
    <div className="ais-photo-control-card"><b><SlidersHorizontal size={15}/> Фон і композиція</b><label>Фон<select value={bg} onChange={e=>setBg(e.target.value)} disabled={!mask}>{backgrounds.map(x=><option value={x.id} key={x.id}>{x.label}</option>)}{bg==='custom'&&<option value="custom">Власний / знайдений фон</option>}</select></label><label>Формат<select value={ratio} onChange={e=>setRatio(e.target.value)}>{ratios.map(x=><option key={x[0]}>{x[0]}</option>)}</select></label><label>Розмір експорту<select value={resolution} onChange={e=>setResolution(Number(e.target.value))}><option value={1200}>1200 px · стандарт</option><option value={1800}>1800 px · великий</option><option value={2400}>2400 px · максимальний</option></select></label><small>Збільшення виконується якісною інтерполяцією браузера; воно не відновлює деталі, яких немає в оригіналі.</small><label className="ais-photo-check"><input type="checkbox" checked={shadow} onChange={e=>setShadow(e.target.checked)} disabled={!mask||bg==='transparent'}/> М’яка тінь під товаром</label><label>Рекламний заголовок<input value={headline} onChange={e=>setHeadline(e.target.value)} placeholder="Наприклад: Стиль у кожній деталі"/></label></div>
    <div className="ais-photo-control-card"><b><Sparkles size={15}/> AI-покращення та збільшення ×2</b><p>Відкрита модель Swin2SR (Apache-2.0) працює на твоєму пристрої. Першого разу завантажується модель; доступно для оригіналів до 4 Мп.</p><button className="ais-secondary" onClick={upscaleImage} disabled={!!busy}>{busy==='upscale'?<><LoaderCircle className="ais-spin" size={14}/> Покращую…</>:<><WandSparkles size={14}/> Покращити фото за допомогою ШІ ×2</>}</button><small>Модель може змінити дрібні написи або логотипи — перевір їх перед використанням.</small></div>
    <div className="ais-photo-control-card"><b><SlidersHorizontal size={15}/> Корекція зображення</b>{[['Яскравість',brightness,setBrightness],['Контраст',contrast,setContrast],['Насиченість',saturation,setSaturation]].map(([label,value,change])=><label className="ais-photo-slider" key={label}>{label}<span>{value}%</span><input type="range" min="60" max="150" value={value} onChange={e=>change(Number(e.target.value))}/></label>)}<button className="ais-photo-reset" onClick={()=>{setBrightness(100);setContrast(105);setSaturation(105);setHeadline('');setShadow(true);setRatio('1:1');setResolution(1200)}}><RefreshCw size={13}/> Скинути налаштування</button></div>
   </div>
  </div>}
  {aiVariants.length>0&&<div className="ais-ai-gallery"><div className="ais-ai-gallery-head"><div><b>Згенеровані фони для цього товару</b><small>Шість різних сцен, створених з урахуванням категорії та призначення товару</small></div><span>{aiVariants.length} / 6</span></div>{aiSelected&&<button className="ais-photo-reset" onClick={restoreCutout}><RefreshCw size={13}/> Повернутися до оригінального товару</button>}<div className="ais-ai-gallery-grid">{aiVariants.map(v=><article className={'ais-ai-variant '+(aiSelected===v.id?'is-active':'')} key={v.id}><img src={v.url} alt={'Товар: '+v.label}/><div><b>{v.label}</b><button className={aiSelected===v.id?'ais-secondary':'ais-primary'} onClick={()=>useAiVariant(v)} disabled={!!busy}>{aiSelected===v.id?'Вибрано':'Використати цей варіант'}</button></div></article>)}</div><small className="ais-ai-gallery-note">Після вибору фото з’явиться у великому попередньому перегляді. Його можна завантажити на пристрій або додати до картки товару.</small></div>}
  {message&&<div className="ais-photo-message"><CheckCircle2 size={15}/>{message}</div>}
  {error&&<div className="ais-photo-error"><AlertTriangle size={15}/>{error}</div>}
  <div className="ais-photo-foot"><AlertTriangle size={15}/><span>Під час генерації використовується оригінальний вирізаний товар, який накладається на новий фон без перемальовування самого виробу. Перевір краї вирізання, тінь і відповідність сцени перед публікацією.</span></div>
 </div>
}
function ShieldCheckIcon(){return <CheckCircle2 size={15}/>}
