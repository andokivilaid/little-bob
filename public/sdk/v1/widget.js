"use strict";(()=>{var m=class{constructor(a,e){this.mode="assist";this.onSendMessage=a,this.onModeChange=e,this.container=document.createElement("div"),this.container.id="website-agent-widget",document.body.appendChild(this.container),this.shadowRoot=this.container.attachShadow({mode:"open"}),this.render()}render(){this.shadowRoot.innerHTML=`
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
    `,this.shadowRoot.getElementById("bubble")?.addEventListener("click",()=>this.togglePanel()),this.shadowRoot.getElementById("close-btn")?.addEventListener("click",()=>this.togglePanel(!1)),this.shadowRoot.querySelectorAll(".mode-btn").forEach(e=>{e.addEventListener("click",t=>{this.shadowRoot.querySelectorAll(".mode-btn").forEach(o=>o.classList.remove("active"));let s=t.target;s.classList.add("active"),this.mode=s.dataset.mode,this.onModeChange(this.mode),this.appendMessage("System",`Switched to ${this.mode} mode.`,"system")})});let a=()=>{let e=this.shadowRoot.getElementById("chat-input"),t=e.value.trim();t&&(this.appendMessage("You",t,"user"),e.value="",this.onSendMessage(t))};this.shadowRoot.getElementById("send-btn")?.addEventListener("click",a),this.shadowRoot.getElementById("chat-input")?.addEventListener("keypress",e=>{e.key==="Enter"&&a()})}togglePanel(a){let e=this.shadowRoot.getElementById("panel");a===void 0?e?.classList.toggle("open"):a?e?.classList.add("open"):e?.classList.remove("open")}appendMessage(a,e,t="agent"){let s=this.shadowRoot.getElementById("messages");if(!s)return;let o=document.createElement("div");o.className=`msg ${t}`,o.innerHTML=e,s.appendChild(o),s.scrollTop=s.scrollHeight}requestConfirmation(a){return new Promise(e=>{let t=this.shadowRoot.getElementById("messages");if(!t)return e(!1);let s=document.createElement("div");s.className="confirm-card",s.innerHTML=`
        <strong>Confirmation Required</strong>
        <p style="margin:8px 0;font-size:14px;color:#475569;">${a.summary}</p>
        <div class="confirm-actions">
          <button class="btn-yes">Confirm</button>
          <button class="btn-no">Cancel</button>
        </div>
      `;let o=s.querySelector(".btn-yes"),r=s.querySelector(".btn-no");o?.addEventListener("click",()=>{s.innerHTML='<span style="color:#10b981">\u2713 Confirmed</span>',e(!0)}),r?.addEventListener("click",()=>{s.innerHTML='<span style="color:#ef4444">\u2717 Cancelled</span>',e(!1)}),t.appendChild(s),t.scrollTop=t.scrollHeight})}};var _=crypto.randomUUID(),I=crypto.randomUUID(),v=0,g=new Map,S=1;function M(){I=crypto.randomUUID(),v=0,g.clear(),S=1}function P(n){try{let a=new URL(n),e=["token","code","auth","key","secret","password","session"];for(let t of e)a.searchParams.delete(t);return a.toString()}catch{return n}}function R(n){let a=n.getBoundingClientRect();return a.width>0&&a.height>0&&window.getComputedStyle(n).visibility!=="hidden"}function p(){v++;let n=window.location.href,a=window.location.origin,e=window.location.pathname,t=Array.from(document.querySelectorAll("input, select, textarea, button, a")),s=[];for(let i of t){if(i.closest("[data-agent-ignore]"))continue;let d=i.getAttribute("data-agent-id");d||(d=`el_${S++}`,i.setAttribute("data-agent-id",d)),g.set(d,i);let c=i,k=R(c)?"visible":"hidden",l=i.tagName.toLowerCase(),L=i.getAttribute("role")||l,C=c.getAttribute("aria-label")||c.name||c.id||c.innerText||"",x=!1;(i.hasAttribute("data-agent-redact")||i.type==="password"||i.type==="hidden")&&(x=!0);let w="included",b="empty",u,E,f;if(l==="input"||l==="textarea"||l==="select"){let h=i;u=h.value,u&&(b="filled"),l==="input"&&(h.type==="checkbox"||h.type==="radio")&&(E=h.checked),l==="select"&&(f=Array.from(i.options).map(y=>({value:y.value,label:y.text,selected:y.selected}))),x&&(w="redacted",u=void 0,b="redacted",f=void 0)}let H=i.validationMessage||void 0;s.push({elementId:d,role:L,tag:l,label:C,enabled:!i.disabled,readonly:i.readOnly,required:i.required,visibility:k,presence:b,valueExposure:w,value:u,checked:E,options:f,validationError:H,href:i.getAttribute("href")||void 0})}let o=Array.from(document.querySelectorAll("h1, h2, h3")).map(i=>i.innerText).filter(Boolean),r=document.body.textContent||"".substring(0,5e3);return{schemaVersion:1,documentId:_,navigationId:I,revision:v,url:P(n),origin:a,path:e,title:document.title,language:document.documentElement.lang||"en",viewport:{width:window.innerWidth,height:window.innerHeight},scroll:{x:window.scrollX,y:window.scrollY},activeDialog:!!document.querySelector("dialog[open]"),headings:o,mainText:r,coverage:{truncated:!1,unreadableFrames:0,unsupportedControls:0},elements:s,forms:[]}}function T(n){return g.get(n)}async function A(n,a){let e={actionId:n.actionId,taskId:n.taskId,status:"outcome_unknown"};try{if(n.requiresConfirmation&&!await a(n))return e.status="user_interrupted",e;if(n.type==="navigate")return window.location.href=n.arguments.url,e.status="success",e;if(n.type==="search_site"||!n.targetElementId)return e.status="success",e;let t=T(n.targetElementId);if(!t)return e.status="stale_target",e;if(n.type==="scroll_to"||n.type==="highlight"){t.scrollIntoView({behavior:"smooth",block:"center"});let s=t.getBoundingClientRect(),o=document.createElement("div");o.style.position="fixed",o.style.top=`${s.top}px`,o.style.left=`${s.left}px`,o.style.width=`${s.width}px`,o.style.height=`${s.height}px`,o.style.border="2px solid #3b82f6",o.style.backgroundColor="rgba(59, 130, 246, 0.2)",o.style.pointerEvents="none",o.style.zIndex="999998",document.body.appendChild(o),setTimeout(()=>o.remove(),2e3),e.status="success"}else if(n.type==="click")t.click(),e.status="success";else if(n.type==="fill"){let s=t;Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,"value")?.set?.call(s,n.arguments.value),s.dispatchEvent(new Event("input",{bubbles:!0})),s.dispatchEvent(new Event("change",{bubbles:!0})),e.status="success"}else if(n.type==="select"){let s=t;Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype,"value")?.set?.call(s,n.arguments.value),s.dispatchEvent(new Event("change",{bubbles:!0})),e.status="success"}else if(n.type==="set_checked"){let s=t;Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,"checked")?.set?.call(s,n.arguments.checked),s.dispatchEvent(new Event("change",{bubbles:!0})),e.status="success"}else if(n.type==="submit_form"){if(t.tagName==="FORM")t.requestSubmit();else{let s=t.closest("form");s?s.requestSubmit():t.click()}e.status="success"}}catch(t){e.status="blocked",e.error=t.message}return e.snapshot=p(),e}if(window.__WEBSITE_AGENT_MOUNTED__)console.warn("Website Agent already mounted.");else{window.__WEBSITE_AGENT_MOUNTED__=!0;class n{constructor(){this.sessionId=null;this.debounceTimer=null;this.projectId=document.currentScript?.getAttribute("data-project-id")||"default_project",this.sessionId=sessionStorage.getItem("agent_session_id"),this.ui=new m(e=>this.handleSendMessage(e),e=>this.handleModeChange(e)),this.setupObservers(),this.initSession()}setupObservers(){new MutationObserver(()=>{clearTimeout(this.debounceTimer),this.debounceTimer=setTimeout(()=>{},1e3)}).observe(document.body,{childList:!0,subtree:!0,attributes:!0});let t=()=>{M()};window.addEventListener("popstate",t),window.addEventListener("hashchange",t);let s=history.pushState;history.pushState=function(...r){s.apply(this,r),t()};let o=history.replaceState;history.replaceState=function(...r){o.apply(this,r),t()}}async initSession(){try{let t=await(await fetch("/api/v1/sessions",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({projectId:this.projectId,sessionId:this.sessionId})})).json();this.sessionId=t.sessionId,sessionStorage.setItem("agent_session_id",this.sessionId)}catch(e){console.error("Agent init failed",e)}}open(){this.ui.togglePanel(!0)}close(){this.ui.togglePanel(!1)}setMode(e){this.ui.mode=e}setIdentityEpoch(e){sessionStorage.setItem("agent_identity_epoch",e.toString()),this.resetPrivateSession()}resetPrivateSession(){sessionStorage.removeItem("agent_session_id"),this.sessionId=null,this.initSession(),this.ui.appendMessage("System","Private session reset.","system")}getSnapshot(){return p()}async handleModeChange(e){}async handleSendMessage(e){this.sessionId||await this.initSession();try{let t=p(),o=await(await fetch("/api/v1/messages",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({sessionId:this.sessionId,message:e,mode:this.ui.mode,snapshot:t})})).json();if(o.events){for(let r of o.events)if(r.type==="message")this.ui.appendMessage("Agent",r.payload.text,"agent");else if(r.type==="citation")this.ui.appendMessage("Agent",`<em>Citation: <a href="${r.payload.url}">${r.payload.title}</a></em>`,"agent");else if(r.type==="action_proposal"){let i=await A(r.payload,async d=>await this.ui.requestConfirmation(d));await fetch("/api/v1/action-results",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({sessionId:this.sessionId,result:i})})}}}catch{this.ui.appendMessage("System","Failed to reach agent service.","system")}}}window.WebsiteAgent=new n}})();
