"use strict";(()=>{var b=class{constructor(t,e){this.mode="auto";this.onAdminSave=null;this.onCrawl=null;this.latestConfig={};this.onSendMessage=t,this.onModeChange=e,this.container=document.createElement("div"),this.container.id="website-agent-widget",document.body.appendChild(this.container),this.shadowRoot=this.container.attachShadow({mode:"open"}),this.render()}render(){this.shadowRoot.innerHTML=`
      <style>
        * { box-sizing: border-box; font-family: sans-serif; }
        #bubble {
          position: fixed; bottom: 20px; right: 20px;
          width: 60px; height: 60px; border-radius: 30px;
          background: var(--brand-color, #2563eb); color: white;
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
        
        .tabs { display: flex; border-bottom: 1px solid #e5e7eb; background: #f8fafc; }
        .tab-btn { flex: 1; padding: 10px; border: none; background: none; cursor: pointer; font-weight: bold; color: #64748b; }
        .tab-btn.active { color: var(--brand-color, #2563eb); border-bottom: 2px solid var(--brand-color, #2563eb); }
        
        .tab-content { display: none; flex: 1; overflow-y: auto; flex-direction: column; }
        .tab-content.active { display: flex; }
        
        .messages { flex: 1; padding: 16px; display: flex; flex-direction: column; gap: 12px; }
        .msg { padding: 10px 14px; border-radius: 8px; max-width: 85%; font-size: 14px; line-height: 1.4; }
        .msg.user { background: var(--brand-color, #2563eb); color: white; align-self: flex-end; }
        .msg.agent { background: #f1f5f9; color: #0f172a; align-self: flex-start; }
        .msg.system { background: #fef3c7; color: #92400e; align-self: center; font-size: 12px; text-align: center; }
        
        .input-area { padding: 16px; border-top: 1px solid #e5e7eb; display: flex; gap: 8px; }
        input[type="text"], input[type="password"], input[type="color"] { flex: 1; padding: 10px; border: 1px solid #cbd5e1; border-radius: 6px; outline: none; }
        input:focus { border-color: var(--brand-color, #2563eb); box-shadow: 0 0 0 2px rgba(37,99,235,0.2); }
        button.primary { padding: 10px 16px; background: var(--brand-color, #2563eb); color: white; border: none; border-radius: 6px; cursor: pointer; font-weight: 500; }
        
        .admin-panel { padding: 16px; display: flex; flex-direction: column; gap: 12px; font-size: 13px; }
        .admin-section { border: 1px solid #e5e7eb; padding: 12px; border-radius: 6px; }
        .admin-section h3 { margin: 0 0 8px 0; font-size: 14px; }
        .form-row { display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; }
        .form-col { display: flex; flex-direction: column; margin-bottom: 8px; }
        
        @media (max-width: 480px) {
          #panel { width: 100vw; height: 100vh; max-width: 100vw; max-height: 100vh; bottom: 0; right: 0; border-radius: 0; }
          #bubble { display: none; }
        }
      </style>
      
      <div id="panel">
        <div class="header">
          <div class="header-top">
            <strong id="widget-title">Assistant</strong>
            <div style="display: flex; gap: 4px; align-items: center;">
              <button id="reset-btn" title="Start a new conversation" aria-label="New conversation" style="border:none;background:#e2e8f0;border-radius:12px;padding:2px 8px;cursor:pointer;font-size:12px;font-weight:600;color:#475569;">New</button>
              <button id="admin-toggle-btn" title="Settings" style="border:none;background:transparent;cursor:pointer;font-size:18px;">\u2699</button>
              <button id="close-btn" title="Close" style="border:none;background:transparent;cursor:pointer;font-size:18px;">&times;</button>
            </div>
          </div>
        </div>
        
        <div class="tabs" id="tabs" style="display:none;">
          <button class="tab-btn active" data-target="chat-tab">Chat</button>
          <button class="tab-btn" data-target="admin-tab">Admin</button>
        </div>

        <div id="chat-tab" class="tab-content active" style="display: flex;">
          <div class="messages" id="messages">
            <div class="msg agent" id="welcome-msg">How can I help you today?</div>
          </div>
          <div class="input-area">
            <input id="chat-input" type="text" placeholder="Type a message..." aria-label="Chat input" />
            <button id="send-btn" class="primary">Send</button>
          </div>
        </div>
        
        <div id="admin-tab" class="tab-content">
          <div id="admin-login" style="padding:16px;">
            <p>Enter owner PIN (default: admin)</p>
            <input type="password" id="admin-pin" placeholder="PIN" />
            <button id="admin-login-btn" class="primary" style="margin-top:8px;">Unlock</button>
          </div>
          <div id="admin-settings" class="admin-panel" style="display:none;">
             <div class="admin-section">
                <h3>Status</h3>
                <p>Model: Google Gemini Interactions API (gemini-4-hydrogen)</p>
             </div>
             <div class="admin-section">
                <h3>Behavior & Cursor</h3>
                <div class="form-row">
                  <label>Animated Cursor</label>
                  <input type="checkbox" id="cfg-animatedCursor" />
                </div>
                <div class="form-row">
                  <label>Require Confirmation</label>
                  <input type="checkbox" id="cfg-requireConfirmation" />
                </div>
                <div class="form-row">
                  <label>Pause on Close</label>
                  <input type="checkbox" id="cfg-pauseOnClose" />
                </div>
             </div>
             <div class="admin-section">
                <h3>Branding</h3>
                <div class="form-col">
                  <label>Widget Title</label>
                  <input type="text" id="cfg-widgetTitle" />
                </div>
                <div class="form-col">
                  <label>Welcome Message</label>
                  <input type="text" id="cfg-welcomeMessage" />
                </div>
                <div class="form-row">
                  <label>Brand Color</label>
                  <input type="color" id="cfg-brandColor" />
                </div>
             </div>
             <div class="admin-section">
                <h3>Rules</h3>
                <div class="form-col">
                  <label>Exclude Selectors (comma separated)</label>
                  <input type="text" id="cfg-excludeSelectors" />
                </div>
                <div class="form-col">
                  <label>Redact Value Selectors (comma separated)</label>
                  <input type="text" id="cfg-redactSelectors" />
                </div>
             </div>
             <div class="admin-section">
                <h3>Knowledge Base</h3>
                <button id="btn-crawl" class="primary">Index this website</button>
             </div>
             <div class="admin-section">
                <h3>Embed Snippet</h3>
                <button id="btn-copy-snippet" class="primary">Copy Script Tag</button>
             </div>
             <div style="display: flex; align-items: center; gap: 8px; margin-top: 8px;">
               <button id="btn-save-admin" class="primary" style="flex: 1;">Save Settings</button>
               <span id="admin-save-status" style="display: none; font-size: 12px; font-weight: 600;"></span>
             </div>
          </div>
        </div>
      </div>
      <div id="bubble" aria-label="Open Agent">Agent</div>
    `,this.shadowRoot.getElementById("bubble")?.addEventListener("click",()=>this.togglePanel()),this.shadowRoot.getElementById("close-btn")?.addEventListener("click",()=>this.togglePanel(!1)),this.shadowRoot.getElementById("admin-toggle-btn")?.addEventListener("click",()=>{let e=this.shadowRoot.getElementById("tabs");e?.style.display==="none"?e.style.display="flex":e.style.display="none"}),this.shadowRoot.querySelectorAll(".tab-btn").forEach(e=>{e.addEventListener("click",s=>{let i=s.target.getAttribute("data-target");this.shadowRoot.querySelectorAll(".tab-btn").forEach(n=>n.classList.remove("active")),s.target.classList.add("active"),this.shadowRoot.querySelectorAll(".tab-content").forEach(n=>n.style.display="none"),this.shadowRoot.getElementById(i).style.display="flex"})}),this.shadowRoot.getElementById("admin-login-btn")?.addEventListener("click",()=>{let e=this.shadowRoot.getElementById("admin-pin").value;(e==="admin"||e===process.env.ADMIN_PASSCODE)&&(sessionStorage.setItem("admin_unlocked","1"),this.shadowRoot.getElementById("admin-login").style.display="none",this.shadowRoot.getElementById("admin-settings").style.display="flex",this.populateAdmin())}),sessionStorage.getItem("admin_unlocked")==="1"&&(this.shadowRoot.getElementById("admin-login").style.display="none",this.shadowRoot.getElementById("admin-settings").style.display="flex",this.populateAdmin()),this.shadowRoot.getElementById("reset-btn")?.addEventListener("click",()=>{let e=window.WebsiteAgent;if(e){e.resetPrivateSession();let s=this.shadowRoot.querySelector('.tab-btn[data-target="chat-tab"]');s&&s.click()}}),this.shadowRoot.getElementById("btn-save-admin")?.addEventListener("click",async()=>{let e={animatedCursor:this.shadowRoot.getElementById("cfg-animatedCursor").checked,requireConfirmation:this.shadowRoot.getElementById("cfg-requireConfirmation").checked,pauseOnClose:this.shadowRoot.getElementById("cfg-pauseOnClose").checked,widgetTitle:this.shadowRoot.getElementById("cfg-widgetTitle").value,welcomeMessage:this.shadowRoot.getElementById("cfg-welcomeMessage").value,brandColor:this.shadowRoot.getElementById("cfg-brandColor").value,excludeSelectors:this.shadowRoot.getElementById("cfg-excludeSelectors").value,redactSelectors:this.shadowRoot.getElementById("cfg-redactSelectors").value};this.applyConfig(e),this.onAdminSave&&this.onAdminSave(e)}),this.shadowRoot.getElementById("btn-copy-snippet")?.addEventListener("click",()=>{let e=`<script defer src="${window.location.origin}/sdk/v1/widget.js" data-project-id="site_demo"><\/script>`;navigator.clipboard.writeText(e),alert("Snippet copied to clipboard")}),this.shadowRoot.getElementById("btn-crawl")?.addEventListener("click",()=>{this.onCrawl&&this.onCrawl(),alert("Crawl started")});let t=()=>{let e=this.shadowRoot.getElementById("chat-input"),s=e.value.trim();s&&(this.appendMessage("You",s,"user"),e.value="",this.onSendMessage(s))};this.shadowRoot.getElementById("send-btn")?.addEventListener("click",t),this.shadowRoot.getElementById("chat-input")?.addEventListener("keypress",e=>{e.key==="Enter"&&t()}),document.addEventListener("keydown",e=>{e.shiftKey&&(e.ctrlKey||e.metaKey)&&e.key==="A"&&this.shadowRoot.getElementById("admin-toggle-btn")?.click()}),new URLSearchParams(window.location.search).get("agent-admin")==="1"&&this.shadowRoot.getElementById("admin-toggle-btn")?.click()}applyConfig(t){if(t){if(this.latestConfig={...this.latestConfig,...t},t.brandColor&&this.container.style.setProperty("--brand-color",t.brandColor),t.widgetTitle){let e=this.shadowRoot.getElementById("widget-title");e&&(e.innerText=t.widgetTitle)}if(t.welcomeMessage){let e=this.shadowRoot.getElementById("welcome-msg");e&&e.innerText.startsWith("How can I help")&&(e.innerText=t.welcomeMessage)}}}populateAdmin(){let t=this.latestConfig;this.shadowRoot.getElementById("cfg-animatedCursor").checked=t.animatedCursor!==!1,this.shadowRoot.getElementById("cfg-requireConfirmation").checked=t.requireConfirmation!==!1,this.shadowRoot.getElementById("cfg-pauseOnClose").checked=t.pauseOnClose!==!1,this.shadowRoot.getElementById("cfg-widgetTitle").value=t.widgetTitle||"Assistant",this.shadowRoot.getElementById("cfg-welcomeMessage").value=t.welcomeMessage||"How can I help you today?",this.shadowRoot.getElementById("cfg-brandColor").value=t.brandColor||"#2563eb",this.shadowRoot.getElementById("cfg-excludeSelectors").value=t.excludeSelectors||"",this.shadowRoot.getElementById("cfg-redactSelectors").value=t.redactSelectors||""}clearMessages(){let t=this.shadowRoot.getElementById("messages");t&&(t.innerHTML=`<div class="msg agent" id="welcome-msg">${this.latestConfig.welcomeMessage||"How can I help you today?"}</div>`)}togglePanel(t){let e=this.shadowRoot.getElementById("panel");t===void 0?e?.classList.toggle("open"):t?e?.classList.add("open"):e?.classList.remove("open")}appendMessage(t,e,s="agent"){let i=this.shadowRoot.getElementById("messages");if(!i)return;let n=document.createElement("div");n.className=`msg ${s}`,n.innerHTML=e,i.appendChild(n),i.scrollTop=i.scrollHeight}requestConfirmation(t){return new Promise(e=>{let s=this.shadowRoot.getElementById("messages");if(!s)return e(!1);let i=document.createElement("div");i.className="confirm-card",i.innerHTML=`
        <div style="background: white; border: 1px solid #e5e7eb; border-radius: 8px; padding: 12px; margin-top: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.05);">
          <strong>Confirmation Required</strong>
          <p style="margin:8px 0;font-size:14px;color:#475569;">${t.summary}</p>
          <div style="display: flex; gap: 8px; margin-top: 12px;">
            <button class="btn-yes" style="flex: 1; padding: 8px; border-radius: 4px; cursor: pointer; border: none; font-weight: 500; background: #10b981; color: white;">Confirm</button>
            <button class="btn-no" style="flex: 1; padding: 8px; border-radius: 4px; cursor: pointer; border: none; font-weight: 500; background: #ef4444; color: white;">Cancel</button>
          </div>
        </div>
      `;let n=i.querySelector(".btn-yes"),r=i.querySelector(".btn-no");n?.addEventListener("click",()=>{i.innerHTML='<span style="color:#10b981">\u2713 Confirmed</span>',e(!0)}),r?.addEventListener("click",()=>{i.innerHTML='<span style="color:#ef4444">\u2717 Cancelled</span>',e(!1)}),s.appendChild(i),s.scrollTop=s.scrollHeight})}};var N=crypto.randomUUID(),k=crypto.randomUUID(),I=0,y=new Map,C=1,u={};function S(o){u=o}function L(){k=crypto.randomUUID(),I=0,y.clear(),C=1}function q(o){try{let t=new URL(o),e=["token","code","auth","key","secret","password","session"];for(let s of e)t.searchParams.delete(s);return t.toString()}catch{return o}}function j(o){let t=o.getBoundingClientRect();return t.width>0&&t.height>0&&window.getComputedStyle(o).visibility!=="hidden"}function g(){I++;let o=window.location.href,t=window.location.origin,e=window.location.pathname,s=Array.from(document.querySelectorAll("input, select, textarea, button, a")),i=[];for(let a of s){if(a.closest("[data-agent-ignore]"))continue;if(u.excludeSelectors)try{if(a.closest(u.excludeSelectors))continue}catch{}let d=a.getAttribute("data-agent-id");d||(d=`el_${C++}`,a.setAttribute("data-agent-id",d)),y.set(d,a);let h=a,H=j(h)?"visible":"hidden",c=a.tagName.toLowerCase(),_=a.getAttribute("role")||c,P=h.getAttribute("aria-label")||h.name||h.id||h.innerText||"",m=!1;if((a.hasAttribute("data-agent-redact")||a.type==="password"||a.type==="hidden")&&(m=!0),!m&&u.redactSelectors)try{a.matches(u.redactSelectors)&&(m=!0)}catch{}let T="included",w="empty",f,M,x;if(c==="input"||c==="textarea"||c==="select"){let p=a;f=p.value,f&&(w="filled"),c==="input"&&(p.type==="checkbox"||p.type==="radio")&&(M=p.checked),c==="select"&&(x=Array.from(a.options).map(E=>({value:E.value,label:E.text,selected:E.selected}))),m&&(T="redacted",f=void 0,w="redacted",x=void 0)}let O=a.validationMessage||void 0;i.push({elementId:d,role:_,tag:c,label:P,enabled:!a.disabled,readonly:a.readOnly,required:a.required,visibility:H,presence:w,valueExposure:T,value:f,checked:M,options:x,validationError:O,href:a.getAttribute("href")||void 0})}let n=Array.from(document.querySelectorAll("h1, h2, h3")).map(a=>a.innerText).filter(Boolean),r=document.body.textContent||"".substring(0,5e3);return{schemaVersion:1,documentId:N,navigationId:k,revision:I,url:q(o),origin:t,path:e,title:document.title,language:document.documentElement.lang||"en",viewport:{width:window.innerWidth,height:window.innerHeight},scroll:{x:window.scrollX,y:window.scrollY},activeDialog:!!document.querySelector("dialog[open]"),headings:n,mainText:r,coverage:{truncated:!1,unreadableFrames:0,unsupportedControls:0},elements:i,forms:[]}}function B(o){return y.get(o)}var l=null;function R(o){l=o}async function A(o,t){let e={actionId:o.actionId,taskId:o.taskId,status:"outcome_unknown"};try{if(o.requiresConfirmation&&!await t(o))return e.status="user_interrupted",l&&l.hide(),e;if(o.type==="navigate")return window.location.href=o.arguments.url,e.status="success",e;if(o.type==="search_site"||!o.targetElementId)return e.status="success",e;let s=B(o.targetElementId);if(!s)return e.status="stale_target",l&&l.hide(),e;let i=o.type;if(o.type==="fill"&&(i=`Filling ${o.arguments.value}`),o.type==="click"&&(i="Clicking"),o.type==="select"&&(i="Selecting"),o.type==="set_checked"&&(i=o.arguments.checked?"Checking":"Unchecking"),l&&await l.moveToElement(s,i),o.type==="scroll_to"||o.type==="highlight")e.status="success";else if(o.type==="click")l&&l.clickRipple(),s.click(),e.status="success";else if(o.type==="fill"){let n=s,r=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,"value")?.set,a=Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype,"value")?.set;n.tagName==="TEXTAREA"&&a?a.call(n,o.arguments.value):r?r.call(n,o.arguments.value):n.value=o.arguments.value,n.dispatchEvent(new Event("input",{bubbles:!0})),n.dispatchEvent(new Event("change",{bubbles:!0})),e.status="success"}else if(o.type==="select"){let n=s,r=Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype,"value")?.set;r?r.call(n,o.arguments.value):n.value=o.arguments.value,n.dispatchEvent(new Event("change",{bubbles:!0})),e.status="success"}else if(o.type==="set_checked"){l&&l.clickRipple();let n=s,r=!!o.arguments.checked;if(n.checked!==r&&(n.click(),n.checked!==r)){let a=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,"checked")?.set;a?a.call(n,r):n.checked=r,n.dispatchEvent(new Event("input",{bubbles:!0})),n.dispatchEvent(new Event("change",{bubbles:!0}))}e.status="success"}else if(o.type==="submit_form"){if(l&&l.clickRipple(),s.tagName==="FORM")s.requestSubmit();else{let n=s.closest("form");n?n.requestSubmit():s.click()}e.status="success"}}catch(s){e.status="blocked",e.error=s.message,l&&l.hide()}return e.snapshot=g(),e}var v=class{constructor(){this.timer=null;this.active=!0;this.currentX=0;this.currentY=0;this.isVisible=!1;this.element=document.createElement("div"),this.element.id="agent-cursor",this.element.style.position="fixed",this.element.style.top="0",this.element.style.left="0",this.element.style.pointerEvents="none",this.element.style.zIndex="2147483647",this.element.style.display="none",this.element.style.willChange="transform",this.element.innerHTML=`
      <svg width="56" height="56" viewBox="0 0 56 56" fill="none" style="filter: drop-shadow(0 6px 14px rgba(15, 23, 42, 0.35)); overflow: visible;">
        <circle cx="0" cy="0" r="4" fill="rgba(37,99,235,0.5)">
          <animate attributeName="r" values="4; 10; 4" dur="2s" repeatCount="indefinite" />
          <animate attributeName="opacity" values="1; 0; 1" dur="2s" repeatCount="indefinite" />
        </circle>
        <path d="M0 0 L 28 14 L 14 20 L 8 34 Z" fill="#2563eb" stroke="white" stroke-width="2.5" stroke-linejoin="round" />
      </svg>
      <div id="agent-cursor-label" style="
        position: absolute; top: 42px; left: 32px; 
        background: #1e3a8a; color: #ffffff; padding: 6px 12px; 
        border-radius: 999px; font-size: 13px; white-space: nowrap; 
        font-family: sans-serif; font-weight: 600; opacity: 0; transition: opacity 0.2s;
        box-shadow: 0 4px 12px rgba(0,0,0,0.22);">
      </div>
    `,this.highlightBox=document.createElement("div"),this.highlightBox.id="agent-cursor-highlight",this.highlightBox.style.position="fixed",this.highlightBox.style.pointerEvents="none",this.highlightBox.style.zIndex="2147483645",this.highlightBox.style.border="3px solid #2563eb",this.highlightBox.style.background="rgba(37, 99, 235, 0.12)",this.highlightBox.style.borderRadius="8px",this.highlightBox.style.boxShadow="0 0 0 6px rgba(37, 99, 235, 0.18), 0 0 20px rgba(37, 99, 235, 0.35)",this.highlightBox.style.display="none",this.highlightBox.style.transition="all 250ms ease",document.body.appendChild(this.highlightBox),document.body.appendChild(this.element)}setEnabled(t){this.active=t,t||this.hide()}show(t){if(this.active&&t){let e=this.element.querySelector("#agent-cursor-label");e.innerText=t,e.style.opacity="1"}}moveTo(t,e,s){if(!this.active)return;if(clearTimeout(this.timer),this.show(s),!this.isVisible){let n=Math.max(40,window.innerWidth-96),r=Math.max(40,window.innerHeight-96);this.element.style.transition="none",this.element.style.transform=`translate3d(${n}px, ${r}px, 0)`,this.element.style.display="block",this.element.style.opacity="1",this.isVisible=!0,this.currentX=n,this.currentY=r,this.element.getBoundingClientRect()}window.matchMedia("(prefers-reduced-motion: reduce)").matches||typeof process<"u"&&!1?(this.element.style.transition="none",this.element.style.transform=`translate3d(${t}px, ${e}px, 0)`,this.currentX=t,this.currentY=e):(this.element.style.transition="transform 1600ms cubic-bezier(0.22, 1, 0.36, 1), opacity 250ms ease",this.element.style.transform=`translate3d(${t}px, ${e}px, 0)`,this.currentX=t,this.currentY=e),this.scheduleHide()}async moveToElement(t,e){if(!this.active)return;clearTimeout(this.timer);let s=window.matchMedia("(prefers-reduced-motion: reduce)").matches||typeof process<"u"&&!1;t.scrollIntoView({behavior:"smooth",block:"center"}),s||await new Promise(n=>setTimeout(n,300));let i=t.getBoundingClientRect();this.highlight(t),this.moveTo(i.left+i.width/2,i.top+i.height/2,e),s?await new Promise(n=>setTimeout(n,0)):await new Promise(n=>setTimeout(n,1600))}highlight(t){if(!this.active)return;let e=t.getBoundingClientRect();this.highlightBox.style.display="block",this.highlightBox.style.left=`${e.left-4}px`,this.highlightBox.style.top=`${e.top-4}px`,this.highlightBox.style.width=`${e.width+8}px`,this.highlightBox.style.height=`${e.height+8}px`}clickRipple(){if(!this.active)return;let t=document.createElement("div");t.style.position="absolute",t.style.width="36px",t.style.height="36px",t.style.background="rgba(37, 99, 235, 0.5)",t.style.borderRadius="50%",t.style.left="-18px",t.style.top="-18px",t.style.transform="scale(0)",t.style.transition="transform 0.3s ease-out, opacity 0.3s ease-out",this.element.appendChild(t),t.getBoundingClientRect(),t.style.transform="scale(3)",t.style.opacity="0",setTimeout(()=>{t.remove()},300)}hide(){this.element.style.display="none",this.element.style.opacity="0",this.highlightBox.style.display="none";let t=this.element.querySelector("#agent-cursor-label");t&&(t.style.opacity="0"),this.isVisible=!1}scheduleHide(){clearTimeout(this.timer),this.timer=setTimeout(()=>{this.hide()},5e3)}};if(window.__WEBSITE_AGENT_MOUNTED__)console.warn("Website Agent already mounted.");else{window.__WEBSITE_AGENT_MOUNTED__=!0;class o{constructor(){this.sessionId=null;this.debounceTimer=null;this.config={};let e=document.currentScript;this.projectId=e?.getAttribute("data-project-id")||"default_project";let s=e?.src;this.apiBase=e?.getAttribute("data-api-base")||(s?new URL(s).origin:window.location.origin),this.sessionId=sessionStorage.getItem("agent_session_id"),this.cursor=new v,R(this.cursor),this.ui=new b(i=>this.handleSendMessage(i),i=>this.handleModeChange(i)),this.ui.onAdminSave=async i=>{this.config={...this.config,...i},S(this.config),this.cursor.setEnabled(this.config.animatedCursor!==!1);try{await fetch(`${this.apiBase}/api/v1/admin/overview`,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify(i)})}catch(n){console.error("Admin save failed",n)}},this.ui.onCrawl=async()=>{try{await fetch(`${this.apiBase}/api/v1/admin/crawl-jobs`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({url:window.location.href,projectId:this.projectId})})}catch(i){console.error("Crawl request failed",i)}},this.setupObservers(),this.initSession()}setupObservers(){new MutationObserver(()=>{clearTimeout(this.debounceTimer),this.debounceTimer=setTimeout(()=>{},1e3)}).observe(document.body,{childList:!0,subtree:!0,attributes:!0});let s=()=>{L(),setTimeout(()=>this.resumePendingTask(),100)};window.addEventListener("popstate",s),window.addEventListener("hashchange",s);let i=history.pushState;history.pushState=function(...r){i.apply(this,r),s()};let n=history.replaceState;history.replaceState=function(...r){n.apply(this,r),s()}}async initSession(){try{let s=await(await fetch(`${this.apiBase}/api/v1/sessions`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({projectId:this.projectId,sessionId:this.sessionId})})).json();this.sessionId=s.sessionId,sessionStorage.setItem("agent_session_id",this.sessionId),s.config&&(this.config=s.config,this.ui.applyConfig(s.config),this.ui.populateAdmin(),S(s.config),this.cursor.setEnabled(s.config.animatedCursor!==!1)),sessionStorage.getItem("agent_panel_open")==="true"&&this.open(),JSON.parse(sessionStorage.getItem("agent_messages")||"[]").forEach(n=>this.ui.appendMessage(n.sender,n.text,n.type)),setTimeout(()=>this.resumePendingTask(),100)}catch(e){console.error("Agent init failed",e)}}persistMessage(e,s,i){let n=JSON.parse(sessionStorage.getItem("agent_messages")||"[]");n.push({sender:e,text:s,type:i}),sessionStorage.setItem("agent_messages",JSON.stringify(n))}open(){sessionStorage.setItem("agent_panel_open","true"),this.ui.togglePanel(!0)}close(){sessionStorage.setItem("agent_panel_open","false"),this.ui.togglePanel(!1),this.config.pauseOnClose!==!1&&this.cursor.hide()}setMode(e){this.ui.mode=e}setIdentityEpoch(e){sessionStorage.setItem("agent_identity_epoch",e.toString()),this.resetPrivateSession()}resetPrivateSession(){sessionStorage.removeItem("agent_session_id"),sessionStorage.removeItem("agent_messages"),sessionStorage.removeItem("agent_pending_task"),this.sessionId=null,this.ui.clearMessages(),this.initSession(),this.ui.appendMessage("System","Private session reset.","system")}getSnapshot(){return g()}sendMessage(e){this.open(),this.ui.appendMessage("You",e,"user"),this.persistMessage("You",e,"user"),this.handleSendMessage(e)}async handleModeChange(e){}async resumePendingTask(){let e=sessionStorage.getItem("agent_pending_task");if(e&&e!=="null"){let s=e;sessionStorage.removeItem("agent_pending_task"),await this.handleSendMessage(s,!0)}}async handleSendMessage(e,s=!1){this.sessionId||await this.initSession(),s||sessionStorage.setItem("agent_pending_task",e);try{let i=g(),r=await(await fetch(`${this.apiBase}/api/v1/messages`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({sessionId:this.sessionId,message:e,mode:this.ui.mode,snapshot:i})})).json();await this.processEvents(r.events,e)}catch{this.ui.appendMessage("System","Failed to reach agent service.","system")}}async processEvents(e,s){if(!(!e||!e.length)){for(let i of e)if(i.type==="message")this.ui.appendMessage("Agent",i.payload.text,"agent"),this.persistMessage("Agent",i.payload.text,"agent");else if(i.type==="citation"){let n=`<em>Citation: <a href="${i.payload.url}">${i.payload.title}</a></em>`;this.ui.appendMessage("Agent",n,"agent"),this.persistMessage("Agent",n,"agent")}else if(i.type==="action_proposal"){this.config.requireConfirmation!==!1?i.payload.requiresConfirmation=!0:i.payload.requiresConfirmation=!1;let n=await A(i.payload,async d=>await this.ui.requestConfirmation(d));i.payload.type==="navigate"&&sessionStorage.setItem("agent_pending_task",s);let a=await(await fetch(`${this.apiBase}/api/v1/action-results`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({sessionId:this.sessionId,result:n,originalMessage:s})})).json();a.events&&await this.processEvents(a.events,s)}else i.type==="task_completion"&&sessionStorage.removeItem("agent_pending_task");e.some(i=>i.type==="action_proposal"&&i.payload.type==="navigate")||sessionStorage.removeItem("agent_pending_task")}}}window.WebsiteAgent=new o}})();
