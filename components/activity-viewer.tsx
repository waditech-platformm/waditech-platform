"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { ArrowLeft, ArrowRight, Play, X } from "lucide-react";

export type Activity = { kind:"image"|"video"; src:string; poster?:string|null; label:string; category:string };
export function ActivityViewer({items, initial, locale, labels}:{
  items:Activity[]; initial:string; locale:"en"|"ar"; labels:Record<string,string>;
}) {
  const dialog=useRef<HTMLDialogElement>(null);
  const [category,setCategory]=useState(initial);
  const [kind,setKind]=useState("");
  const [index,setIndex]=useState<number|null>(null);
  const ar=locale==="ar";
  const t=(a:string,e:string)=>ar?a:e;
  const visible=items.filter(m=>(!kind||kind===m.kind)&&(!category||category===m.category));
  const current=index===null?null:visible[index];
  const step=(n:number)=>setIndex(i=>i===null?null:(i+n+visible.length)%visible.length);
  const all=t("الكل","All");
  const prev=t("السابق","Previous"), next=t("التالي","Next");
  return <>
    <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
      <div className="flex flex-wrap gap-2" role="group" aria-label={t("نوع الوسائط","Media type")}>
        {[["",all],["image",t("صور","Photos")],["video",t("فيديو","Videos")]].map(([id,text])=>
          <button key={id} type="button" aria-pressed={kind===id} onClick={()=>setKind(id)}
            className="min-h-11 rounded-full px-5 text-sm font-semibold ring-1 ring-line aria-pressed:bg-action aria-pressed:text-white">{text}</button>)}
      </div>
      <label className="flex items-center gap-3 text-sm font-semibold">{t("النشاط","Activity")}
        <select className="min-h-11 rounded-xl bg-paper px-3 ring-1 ring-line" value={category} onChange={e=>setCategory(e.target.value)}>
          <option value="">{all}</option>
          {Object.entries(labels).filter(([id])=>id===category||items.some(m=>m.category===id)).map(([id,text])=><option key={id} value={id}>{text}</option>)}
        </select>
      </label>
    </div>
    <div role="status" className="mb-4 text-sm text-muted">{t("عدد النتائج: ","Results: ")}{visible.length}</div>
    {!visible.length&&<button type="button" className="rounded-xl bg-action px-5 py-3 text-white" onClick={()=>{setCategory("");setKind("");}}>{t("عرض كل الأنشطة","Show all activities")}</button>}
    <div className="grid gap-x-5 gap-y-7 sm:grid-cols-2 lg:grid-cols-3">
      {visible.map((m,i)=>{
        const cover=m.kind==="image"?m.src:m.poster;
        return <button type="button" key={m.src+i} aria-haspopup="dialog" onClick={()=>{setIndex(i);dialog.current?.showModal();}}
          className="group min-w-0 text-start">
          <span className="relative block aspect-[4/3] overflow-hidden rounded-2xl bg-deep-900">
            {cover&&<Image fill alt="" src={cover} sizes="(min-width:1024px) 33vw,(min-width:640px) 50vw,100vw" className="object-cover motion-safe:transition-transform motion-safe:group-hover:scale-105"/>}
            {m.kind==="video"&&<span className="absolute inset-0 grid place-items-center bg-black/20"><Play className="size-12 rounded-full bg-white p-3 text-blue-800" aria-hidden/><span className="sr-only">{t("شغّل الفيديو","Play video")}</span></span>}
          </span>
          <span className="mt-3 block font-semibold text-navy-900">{m.label}</span>
        </button>;
      })}
    </div>
    <dialog ref={dialog} aria-label={t("عارض الأنشطة","Activity viewer")} onClose={()=>setIndex(null)}
      onKeyDown={e=>{if(e.target instanceof HTMLVideoElement)return;if(e.key==="ArrowRight")step(ar?-1:1);if(e.key==="ArrowLeft")step(ar?1:-1);}}
      className="fixed inset-0 m-auto w-[94vw] max-w-4xl rounded-2xl bg-slate-950 p-3 text-white backdrop:bg-black/75">
      <div className="flex items-center justify-between gap-4 px-2">
        <p aria-live="polite">{current?.label}</p>
        <button type="button" aria-label={t("إغلاق","Close")} className="shrink-0 p-3" onClick={()=>dialog.current?.close()}><X aria-hidden/></button>
      </div>
      {current&&<div className="relative h-[62dvh]">
        {current.kind==="image"?<Image fill sizes="94vw" className="object-contain" src={current.src} alt={current.label}/>:
          <video key={current.src} className="size-full object-contain" src={current.src} poster={current.poster??undefined} aria-label={current.label} controls playsInline autoPlay muted/>}
      </div>}
      <div className="flex items-center justify-between">
        <button type="button" disabled={visible.length<2} className="flex items-center gap-2 p-3" onClick={()=>step(-1)}><ArrowLeft className="rtl:rotate-180" aria-hidden/>{prev}</button>
        <span dir="ltr">{(index??0)+1} / {visible.length}</span>
        <button type="button" disabled={visible.length<2} className="flex items-center gap-2 p-3" onClick={()=>step(1)}>{next}<ArrowRight className="rtl:rotate-180" aria-hidden/></button>
      </div>
    </dialog>
  </>;
}
