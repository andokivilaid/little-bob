"use strict";(()=>{var m=class{constructor(i,e){this.mode="assist";this.onSendMessage=i,this.onModeChange=e,this.container=document.createElement("div"),this.container.id="website-agent-widget",document.body.appendChild(this.container),this.shadowRoot=this.container.attachShadow({mode:"open"}),this.render()}render(){this.shadowRoot.innerHTML=`
      <style>
        * { box-sizing: border-box; font-family: sans-serif; }
        #bubble {
          position: fixed; bottom: 20px; right: 20px;
          width: 60px; height: 60px; border-radius: 30px;
          background: #2563eb; color: white;
          display: flex; align-items: center; justify-content: center;
          cursor: pointer; box-shadow: 0 4px 6px rgba(0,0,0,0.1);
          z-index: 999999;
          transition: transform 0.2s;
        }
        #bubble:hover { transform: scale(1.05); }
        
        #panel {
          display: none; position: fixed; bottom: 90px; right: 20px;
          width: 380px; max-width: calc(100vw - 40px); height: 600px; max-height: calc(100vh - 120px);
          background: white; border-radius: 12px;
          box-shadow: 0 10px 25px rgba(0,0,0,0.2);
          z-index: 999999; flex-direction: column;
          border: 1px solid #e5e7eb; overflow: hidden;
        }
        #panel.open { display: flex; }
        
        .header {
          padding: 16px; background: #f8fafc; border-bottom: 1px solid #e5e7eb;
          display: flex; flex-direction: column; gap: 12px;
        }
        .header-top { display: flex; justify-content: space-between; align-items: center; }
        .mode-selector { display: flex; gap: 4px; background: #e2e8f0; padding: 4px; border-radius: 6px; }
        .mode-btn { 
          padding: 4px 12px; border: none; background: transparent; 
          border-radius: 4px; cursor: pointer; font-size: 13px; font-weight: 500; color: #475569;
        }
        .mode-btn.active { background: white; box-shadow: 0 1px 2px rgba(0,0,0,0.1); color: #0f172a; }
        
        .messages { flex: 1; overflow-y: auto; padding: 16px; display: flex; flex-direction: column; gap: 12px; }
        .msg { padding: 10px 14px; border-radius: 8px; max-width: 85%; font-size: 14px; line-height: 1.4; }
        .msg.user { background: #2563eb; color: white; align-self: flex-end; }
        .msg.agent { background: #f1f5f9; color: #0f172a; align-self: flex-start; }
        .msg.system { background: #fef3c7; color: #92400e; align-self: center; font-size: 12px; text-align: center; }
        
        .input-area { padding: 16px; border-top: 1px solid #e5e7eb; display: flex; gap: 8px; }
        input { flex: 1; padding: 10px; border: 1px solid #cbd5e1; border-radius: 6px; outline: none; }
        input:focus { border-color: #2563eb; box-shadow: 0 0 0 2px rgba(37,99,235,0.2); }
        button.primary { padding: 10px 16px; background: #2563eb; color: white; border: none; border-radius: 6px; cursor: pointer; font-weight: 500; }
        button.primary:hover { background: #1d4ed8; }
        
        .confirm-card { background: white; border: 1px solid #e5e7eb; border-radius: 8px; padding: 12px; margin-top: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.05); }
        .confirm-actions { display: flex; gap: 8px; margin-top: 12px; }
        .confirm-actions button { flex: 1; padding: 8px; border-radius: 4px; cursor: pointer; border: none; font-weight: 500; }
        .btn-yes { background: #10b981; color: white; }
        .btn-no { background: #ef4444; color: white; }
        
        @media (max-width: 480px) {
          #panel { width: 100vw; height: 100vh; max-width: 100vw; max-height: 100vh; bottom: 0; right: 0; border-radius: 0; }
          #bubble { display: none; }
        }
        @media (prefers-reduced-motion) { * { transition: none !important; } }
      </style>
      
      <div id="panel">
        <div class="header">
          <div class="header-top">
            <strong>Website Agent</strong>
            <button id="close-btn" style="border:none;background:transparent;cursor:pointer;font-size:18px;">&times;</button>
          </div>
          <div class="mode-selector">
            <button class="mode-btn" data-mode="answer">Answer</button>
            <button class="mode-btn" data-mode="guide">Guide</button>
            <button class="mode-btn active" data-mode="assist">Assist</button>
          </div>
        </div>
        <div class="messages" id="messages">
          <div class="msg agent">Hello! I'm your Website Agent. I can answer questions about this site, guide you, or assist you by acting on your behalf. How can I help?</div>
        </div>
        <div class="input-area">
          <input id="chat-input" type="text" placeholder="Type a message..." aria-label="Chat input" />
          <button id="send-btn" class="primary">Send</button>
        </div>
      </div>
      <div id="bubble" aria-label="Open Agent">Agent</div>
    `,this.shadowRoot.getElementById("bubble")?.addEventListener("click",()=>this.togglePanel()),this.shadowRoot.getElementById("close-btn")?.addEventListener("click",()=>this.togglePanel(!1)),this.shadowRoot.querySelectorAll(".mode-btn").forEach(e=>{e.addEventListener("click",s=>{this.shadowRoot.querySelectorAll(".mode-btn").forEach(n=>n.classList.remove("active"));let t=s.target;t.classList.add("active"),this.mode=t.dataset.mode,this.onModeChange(this.mode),this.appendMessage("System",`Switched to ${this.mode} mode.`,"system")})});let i=()=>{let e=this.shadowRoot.getElementById("chat-input"),s=e.value.trim();s&&(this.appendMessage("You",s,"user"),e.value="",this.onSendMessage(s))};this.shadowRoot.getElementById("send-btn")?.addEventListener("click",i),this.shadowRoot.getElementById("chat-input")?.addEventListener("keypress",e=>{e.key==="Enter"&&i()})}clearMessages(){let i=this.shadowRoot.getElementById("messages");i&&(i.innerHTML=`<div class="msg agent">Hello! I'm your Website Agent. I can answer questions about this site, guide you, or assist you by acting on your behalf. How can I help?</div>`)}togglePanel(i){let e=this.shadowRoot.getElementById("panel");i===void 0?e?.classList.toggle("open"):i?e?.classList.add("open"):e?.classList.remove("open")}appendMessage(i,e,s="agent"){let t=this.shadowRoot.getElementById("messages");if(!t)return;let n=document.createElement("div");n.className=`msg ${s}`,n.innerHTML=e,t.appendChild(n),t.scrollTop=t.scrollHeight}requestConfirmation(i){return new Promise(e=>{let s=this.shadowRoot.getElementById("messages");if(!s)return e(!1);let t=document.createElement("div");t.className="confirm-card",t.innerHTML=`
        <strong>Confirmation Required</strong>
        <p style="margin:8px 0;font-size:14px;color:#475569;">${i.summary}</p>
        <div class="confirm-actions">
          <button class="btn-yes">Confirm</button>
          <button class="btn-no">Cancel</button>
        </div>
      `;let n=t.querySelector(".btn-yes"),r=t.querySelector(".btn-no");n?.addEventListener("click",()=>{t.innerHTML='<span style="color:#10b981">\u2713 Confirmed</span>',e(!0)}),r?.addEventListener("click",()=>{t.innerHTML='<span style="color:#ef4444">\u2717 Cancelled</span>',e(!1)}),s.appendChild(t),s.scrollTop=s.scrollHeight})}};var C=crypto.randomUUID(),I=crypto.randomUUID(),v=0,h=new Map,S=1;function M(){I=crypto.randomUUID(),v=0,h.clear(),S=1}function P(o){try{let i=new URL(o),e=["token","code","auth","key","secret","password","session"];for(let s of e)i.searchParams.delete(s);return i.toString()}catch{return o}}function R(o){let i=o.getBoundingClientRect();return i.width>0&&i.height>0&&window.getComputedStyle(o).visibility!=="hidden"}function p(){v++;let o=window.location.href,i=window.location.origin,e=window.location.pathname,s=Array.from(document.querySelectorAll("input, select, textarea, button, a")),t=[];for(let a of s){if(a.closest("[data-agent-ignore]"))continue;let d=a.getAttribute("data-agent-id");d||(d=`el_${S++}`,a.setAttribute("data-agent-id",d)),h.set(d,a);let c=a,_=R(c)?"visible":"hidden",l=a.tagName.toLowerCase(),A=a.getAttribute("role")||l,L=c.getAttribute("aria-label")||c.name||c.id||c.innerText||"",w=!1;(a.hasAttribute("data-agent-redact")||a.type==="password"||a.type==="hidden")&&(w=!0);let x="included",b="empty",u,E,f;if(l==="input"||l==="textarea"||l==="select"){let g=a;u=g.value,u&&(b="filled"),l==="input"&&(g.type==="checkbox"||g.type==="radio")&&(E=g.checked),l==="select"&&(f=Array.from(a.options).map(y=>({value:y.value,label:y.text,selected:y.selected}))),w&&(x="redacted",u=void 0,b="redacted",f=void 0)}let H=a.validationMessage||void 0;t.push({elementId:d,role:A,tag:l,label:L,enabled:!a.disabled,readonly:a.readOnly,required:a.required,visibility:_,presence:b,valueExposure:x,value:u,checked:E,options:f,validationError:H,href:a.getAttribute("href")||void 0})}let n=Array.from(document.querySelectorAll("h1, h2, h3")).map(a=>a.innerText).filter(Boolean),r=document.body.textContent||"".substring(0,5e3);return{schemaVersion:1,documentId:C,navigationId:I,revision:v,url:P(o),origin:i,path:e,title:document.title,language:document.documentElement.lang||"en",viewport:{width:window.innerWidth,height:window.innerHeight},scroll:{x:window.scrollX,y:window.scrollY},activeDialog:!!document.querySelector("dialog[open]"),headings:n,mainText:r,coverage:{truncated:!1,unreadableFrames:0,unsupportedControls:0},elements:t,forms:[]}}function T(o){return h.get(o)}async function k(o,i){let e={actionId:o.actionId,taskId:o.taskId,status:"outcome_unknown"};try{if(o.requiresConfirmation&&!await i(o))return e.status="user_interrupted",e;if(o.type==="navigate")return window.location.href=o.arguments.url,e.status="success",e;if(o.type==="search_site"||!o.targetElementId)return e.status="success",e;let s=T(o.targetElementId);if(!s)return e.status="stale_target",e;if(o.type==="scroll_to"||o.type==="highlight"){s.scrollIntoView({behavior:"smooth",block:"center"});let t=s.getBoundingClientRect(),n=document.createElement("div");n.style.position="fixed",n.style.top=`${t.top}px`,n.style.left=`${t.left}px`,n.style.width=`${t.width}px`,n.style.height=`${t.height}px`,n.style.border="2px solid #3b82f6",n.style.backgroundColor="rgba(59, 130, 246, 0.2)",n.style.pointerEvents="none",n.style.zIndex="999998",document.body.appendChild(n),setTimeout(()=>n.remove(),2e3),e.status="success"}else if(o.type==="click")s.click(),e.status="success";else if(o.type==="fill"){let t=s,n=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,"value")?.set,r=Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype,"value")?.set;t.tagName==="TEXTAREA"&&r?r.call(t,o.arguments.value):n?n.call(t,o.arguments.value):t.value=o.arguments.value,t.dispatchEvent(new Event("input",{bubbles:!0})),t.dispatchEvent(new Event("change",{bubbles:!0})),e.status="success"}else if(o.type==="select"){let t=s,n=Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype,"value")?.set;n?n.call(t,o.arguments.value):t.value=o.arguments.value,t.dispatchEvent(new Event("change",{bubbles:!0})),e.status="success"}else if(o.type==="set_checked"){let t=s,n=!!o.arguments.checked;if(t.checked!==n&&(t.click(),t.checked!==n)){let r=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,"checked")?.set;r?r.call(t,n):t.checked=n,t.dispatchEvent(new Event("input",{bubbles:!0})),t.dispatchEvent(new Event("change",{bubbles:!0}))}e.status="success"}else if(o.type==="submit_form"){if(s.tagName==="FORM")s.requestSubmit();else{let t=s.closest("form");t?t.requestSubmit():s.click()}e.status="success"}}catch(s){e.status="blocked",e.error=s.message}return e.snapshot=p(),e}if(window.__WEBSITE_AGENT_MOUNTED__)console.warn("Website Agent already mounted.");else{window.__WEBSITE_AGENT_MOUNTED__=!0;class o{constructor(){this.sessionId=null;this.debounceTimer=null;this.projectId=document.currentScript?.getAttribute("data-project-id")||"default_project",this.sessionId=sessionStorage.getItem("agent_session_id"),this.ui=new m(e=>this.handleSendMessage(e),e=>this.handleModeChange(e)),this.setupObservers(),this.initSession()}setupObservers(){new MutationObserver(()=>{clearTimeout(this.debounceTimer),this.debounceTimer=setTimeout(()=>{},1e3)}).observe(document.body,{childList:!0,subtree:!0,attributes:!0});let s=()=>{M(),setTimeout(()=>this.resumePendingTask(),100)};window.addEventListener("popstate",s),window.addEventListener("hashchange",s);let t=history.pushState;history.pushState=function(...r){t.apply(this,r),s()};let n=history.replaceState;history.replaceState=function(...r){n.apply(this,r),s()}}async initSession(){try{let s=await(await fetch("/api/v1/sessions",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({projectId:this.projectId,sessionId:this.sessionId})})).json();this.sessionId=s.sessionId,sessionStorage.setItem("agent_session_id",this.sessionId),sessionStorage.getItem("agent_panel_open")==="true"&&this.open(),JSON.parse(sessionStorage.getItem("agent_messages")||"[]").forEach(n=>this.ui.appendMessage(n.sender,n.text,n.type)),setTimeout(()=>this.resumePendingTask(),100)}catch(e){console.error("Agent init failed",e)}}persistMessage(e,s,t){let n=JSON.parse(sessionStorage.getItem("agent_messages")||"[]");n.push({sender:e,text:s,type:t}),sessionStorage.setItem("agent_messages",JSON.stringify(n))}open(){sessionStorage.setItem("agent_panel_open","true"),this.ui.togglePanel(!0)}close(){sessionStorage.setItem("agent_panel_open","false"),this.ui.togglePanel(!1)}setMode(e){this.ui.mode=e}setIdentityEpoch(e){sessionStorage.setItem("agent_identity_epoch",e.toString()),this.resetPrivateSession()}resetPrivateSession(){sessionStorage.removeItem("agent_session_id"),sessionStorage.removeItem("agent_messages"),sessionStorage.removeItem("agent_pending_task"),this.sessionId=null,this.ui.clearMessages(),this.initSession(),this.ui.appendMessage("System","Private session reset.","system")}getSnapshot(){return p()}sendMessage(e){this.open(),this.ui.appendMessage("You",e,"user"),this.persistMessage("You",e,"user"),this.handleSendMessage(e)}async handleModeChange(e){}async resumePendingTask(){let e=sessionStorage.getItem("agent_pending_task");if(e&&e!=="null"){let s=e;sessionStorage.removeItem("agent_pending_task"),await this.handleSendMessage(s,!0)}}async handleSendMessage(e,s=!1){this.sessionId||await this.initSession(),s||sessionStorage.setItem("agent_pending_task",e);try{let t=p(),r=await(await fetch("/api/v1/messages",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({sessionId:this.sessionId,message:e,mode:this.ui.mode,snapshot:t})})).json();await this.processEvents(r.events,e)}catch{this.ui.appendMessage("System","Failed to reach agent service.","system")}}async processEvents(e,s){if(!(!e||!e.length)){for(let t of e)if(t.type==="message")this.ui.appendMessage("Agent",t.payload.text,"agent"),this.persistMessage("Agent",t.payload.text,"agent");else if(t.type==="citation"){let n=`<em>Citation: <a href="${t.payload.url}">${t.payload.title}</a></em>`;this.ui.appendMessage("Agent",n,"agent"),this.persistMessage("Agent",n,"agent")}else if(t.type==="action_proposal"){let n=await k(t.payload,async d=>await this.ui.requestConfirmation(d));t.payload.type==="navigate"&&sessionStorage.setItem("agent_pending_task",s);let a=await(await fetch("/api/v1/action-results",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({sessionId:this.sessionId,result:n,originalMessage:s})})).json();a.events&&await this.processEvents(a.events,s)}else t.type==="task_completion"&&sessionStorage.removeItem("agent_pending_task");e.some(t=>t.type==="action_proposal"&&t.payload.type==="navigate")||sessionStorage.removeItem("agent_pending_task")}}}window.WebsiteAgent=new o}})();
