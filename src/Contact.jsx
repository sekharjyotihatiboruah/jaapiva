import { useState, useEffect, useRef, useLayoutEffect } from "react";
import { supabase } from "./lib/supabase.js";
import { Icon } from "./lib/ui.jsx";
import RequestPanel from "./RequestPanel.jsx";
import "./RideChat.css";

export function canContact(bookingStatus, rideStatus) {
  return bookingStatus === "accepted" && ["open", "full", "started"].includes(rideStatus);
}

// One small unread query shared by visible booking controls.
const listeners = new Set();
let timer, polling = false;
async function unread() {
  if (document.hidden || polling) return;
  polling = true;
  try {
    const {data,error} = await supabase.rpc("jp_chat_unread");
    if (!error) listeners.forEach(fn=>fn(data || []));
  } catch { /* retry next tick */ } finally { polling=false; }
}
export default function Contact({bookingId, peer="Host", host=false}) {
  const [open,setOpen]=useState(false);
  const [fresh,setFresh]=useState(false);
  useEffect(()=>{
    const update=ids=>setFresh(ids.includes(String(bookingId)));
    listeners.add(update);
    if(listeners.size===1){
      unread();
      timer=setInterval(unread,20000);
      document.addEventListener("visibilitychange",unread);
    }
    return ()=>{
      listeners.delete(update);
      if(!listeners.size){clearInterval(timer);document.removeEventListener("visibilitychange",unread);}
    };
  },[bookingId]);
  return <>
    <button type="button" className="jc-button" aria-haspopup="dialog" onClick={()=>setOpen(true)}>
      <Icon name="message" size={19}/> Message {host?"Traveller":"Host"}{fresh&&!open&&<b>New</b>}
    </button>
    {open && <Chat key={bookingId} id={String(bookingId)} peer={peer} close={()=>{setOpen(false);unread();}}/>}
  </>;
}

function Chat({id,peer,close}){
  const [draft,edit]=useState("");
  const [messages,set]=useState([]);
  const [loading,load]=useState(true);
  const [busy,sending]=useState(false);
  const [closed,lock]=useState(false);
  const [error,fail]=useState("");
  const [offline,warn]=useState(false);
  const last=useRef("0"),active=useRef(false),bottom=useRef(null),stick=useRef(true),sendingNow=useRef(false);
  const stopped=useRef(false);
  async function sync(body=null){
    if(stopped.current || (document.hidden && !body)) return;
    if(body && sendingNow.current) return;
    if(body){sendingNow.current=true;sending(true);fail("");}
    const abort=new AbortController();
    const deadline=setTimeout(()=>abort.abort(),15000);
    try {
      const {data,error}=await supabase.rpc("jp_chat",{p_booking:id,p_body:body,p_after:last.current}).abortSignal(abort.signal);
      if(!active.current||stopped.current) return;
      if(error){
        if(error.code==="42501"){stopped.current=true;lock(true);set([]);edit("");fail("");warn(false);return;}
        if(error.code==="JP002"){fail("Keep phone numbers and WhatsApp links private.");return;}
        if(error.code==="JP003"){fail("Please wait a minute before sending more.");return;}
        throw error;
      }
      warn(false);
      if(body)edit("");
      if(data?.length){
        const scroller=bottom.current?.closest(".jr-content");
        stick.current=body || !scroller || scroller.scrollHeight-scroller.clientHeight-scroller.scrollTop<85;
        if(BigInt(data.at(-1).id)>BigInt(last.current))last.current=data.at(-1).id;
        set(old=>Array.from(new Map([...old,...data].map(m=>[m.id,m])).values()).sort((a,b)=>Number(BigInt(a.id)-BigInt(b.id))).slice(-100));
      }
    } catch {
      if(!stopped.current){
        if(body)fail("Delivery uncertain. Check the chat before resending.");
        else warn(true);
      }
    } finally {
      clearTimeout(deadline);load(false);
      if(body){sendingNow.current=false;sending(false);}
    }
  }
  useLayoutEffect(()=>{if(stick.current)bottom.current?.scrollIntoView({block:"nearest"});},[messages]);
  useEffect(()=>{
    active.current=true;
    let timeout,dead=false;
    async function poll(){await sync();if(!dead&&!stopped.current)timeout=setTimeout(poll,4000);}
    const resume=()=>{if(!document.hidden)sync();};
    poll(); document.addEventListener("visibilitychange",resume);
    return ()=>{dead=true;active.current=false;clearTimeout(timeout);document.removeEventListener("visibilitychange",resume);};
  },[id]);
  function send(e){
    e.preventDefault();
    const line=draft.trim();
    if(!line||busy||closed)return;
    if(line.replace(/\D/g,"").length>=10 || /wa\.me|whatsapp\.com|tel:/i.test(line))return fail("Keep phone numbers and WhatsApp links private.");
    sync(line);
  }
  return <RequestPanel title={"Chat · "+peer} stage="chat" onClose={close} sending={false}
    footer={!closed&&<>
      {offline&&<p role="status">Chat unavailable. Retrying…</p>}
      {error&&<p className="msg err" role="alert">{error}</p>}
      <form className="jc-type" onSubmit={send}>
        <input aria-label="Ride message" placeholder="Write a message…" value={draft} readOnly={busy} onChange={e=>{edit(e.target.value);fail("");}} maxLength={500} autoComplete="off"/>
        <button className="primary cta" disabled={busy||!draft.trim()||loading}>{busy?"…":"Send"}</button>
      </form></>}>
    {closed?<p role="status">This chat is no longer available.</p>:<>
      <p className="jc-note">Only share pickup details. Keep your phone number and boarding PIN private.</p>
      <div className="jc-log" role="log" aria-label="Latest 100 messages">
        {loading?<p>Loading…</p>:!messages.length&&!offline&&<p>Where would you like to meet?</p>}
        {messages.map(m=><div key={m.id} className={m.mine?"jc-mine":""}><span dir="auto">{m.body}</span>
          <small>{m.mine?"You":peer} · {new Date(m.at).toLocaleTimeString("en-IN",{hour:"numeric",minute:"2-digit"})}</small></div>)}
        <span ref={bottom}/>
      </div>
    </>}
  </RequestPanel>;
}
