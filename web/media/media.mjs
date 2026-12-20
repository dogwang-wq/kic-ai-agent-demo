// GPT-6 Codex · PDF extraction and opt-in OCR, same-origin assets only
const url=file=>new URL(file,import.meta.url).href;
export async function read(buf,ext,status,signal){
 const rows=[],notes=[];
 let count=0,scanned=0,worker,loading,ocr;
 const abort=()=>{worker?.terminate();loading?.destroy().catch(()=>{})};
 signal.addEventListener('abort',abort,{once:true});
 function check(){if(signal.aborted)throw Error('작업을 중단했어요.')}
 function add(loc,text){
  text=text.replace(/\s+/g,' ').trim();
  if((count+=text.length)>4500000||rows.length>=24000)throw Error('문서가 너무 커요. 필요한 부분만 넣어 주세요.');
  for(let i=0;i<text.length;i+=1200)rows.push([loc,text.slice(i,i+1200)])
 }
 async function recognize(img,loc){
  check();
  if(++scanned>6)throw Error(loc+'부터 읽지 못했어요. 스캔한 문서는 6쪽씩 나눠주세요.');
  if(!worker){
   status('한글·영문 문자 인식 준비 중…');
   const {default:T}=await import('./tesseract.esm.min.js');
   check();
   worker=await T.createWorker(['kor','eng'],1,{
    workerPath:url('worker.min.js'),corePath:url('ocr.js'),langPath:url('.').replace(/\/$/,''),
    workerBlobURL:false,cacheMethod:'none',gzip:true,logger:m=>{
     if(!signal.aborted&&m.status==='recognizing text')status(loc+' · 문자 인식 '+Math.round(m.progress*100)+'%')
    },errorHandler:()=>{}
   });
   check();await worker.setParameters({tessedit_pageseg_mode:'6',preserve_interword_spaces:'1'});
   notes.push('문자 인식 결과예요. 부호·소수점·서명을 원본과 대조해주세요.')
  }
  check();const result=await worker.recognize(img);check();
  if(!result.data.text.trim())throw Error(loc+'에서 글자를 읽지 못했어요. 해당 부분의 원문을 확인해주세요.');
  result.data.text.split('\n').forEach((v,i)=>add(loc+' · 인식 '+(i+1)+'행',v))
 }
 try{
  check();
  if(ext==='pdf'){
   status('PDF 읽기 도구 준비 중…');
   const pdf=await import('./pdf.min.mjs');check();
   pdf.GlobalWorkerOptions.workerSrc=url('pdf.worker.min.mjs');
   loading=pdf.getDocument({data:new Uint8Array(buf),isEvalSupported:false,useWasm:false,disableFontFace:true,enableXfa:false,stopAtErrors:true,maxImageSize:16000000});
   const doc=await loading.promise;check();
   if(doc.numPages>300)throw Error('PDF는 300쪽 이하로 나눠 주세요.');
   for(let i=1;i<=doc.numPages;i++){
    status('PDF 확인 중 · '+i+' / '+doc.numPages+'쪽');check();
    const page=await doc.getPage(i),{items}=await page.getTextContent();
    const loc=i+'쪽',start=rows.length;let text='',y=null,last=0;
    for(const t of items){
     if(t.str===undefined)continue;
     if(y!==null&&Math.abs(t.transform[5]-y)>Math.max(3,t.height*.55)){add(loc,text);text=''}
     if(text&&t.transform[4]-last>Math.max(12,t.height*1.8))text+=' | ';
     text+=t.str;y=t.transform[5];last=t.transform[4]+t.width;
     if(t.hasEOL){add(loc,text);text='';y=null}
    }
    add(loc,text);
    if(rows.length===start){
     const vp=page.getViewport({scale:1}),zoom=Math.min(3,2100/Math.max(vp.width,vp.height));
     const viewport=page.getViewport({scale:zoom}),canvas=document.createElement('canvas');
     canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);
     try{await page.render({canvasContext:canvas.getContext('2d'),viewport}).promise;
      await recognize(canvas,loc);notes.push(loc+' · 문자 인식 결과 확인 필요')
     }finally{canvas.width=canvas.height=1}
    }
    page.cleanup()
   }
   notes.push('PDF 표의 열 순서와 이미지 속 문자를 원본과 대조해주세요.')
  }else{
   const file=new Blob([buf],{type:ext==='png'?'image/png':'image/jpeg'});
   const img=new Image(),src=URL.createObjectURL(file);
   try{
    img.src=src;await img.decode();check();
    if(img.naturalWidth*img.naturalHeight>20000000)throw Error('이미지를 2천만 화소 이하로 줄여 주세요.');
    await recognize(file,'이미지')
   }finally{URL.revokeObjectURL(src)}
  }
  if(!rows.length)throw Error('글자를 읽지 못했어요. 본문을 직접 붙여넣어 주세요.');
  return {rows,notes}
 }catch(e){
  if(e.name==='PasswordException')throw Error('암호가 걸린 PDF예요. 필요한 원문을 붙여넣어 주세요.');
  if(/[가-힣]/.test(e.message))throw e;
  throw Error('문서나 문자 인식 도구를 열지 못했어요. 파일과 네트워크를 확인하거나 본문을 붙여넣어 주세요.')
 }finally{signal.removeEventListener('abort',abort);abort()}
}
