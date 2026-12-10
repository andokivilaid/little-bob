"use strict";(()=>{function M(a){if(!a)return"";let s=a.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#039;");return s=s.replace(/^(#{2,3})\s+(.*)$/gm,'<strong style="display:block; margin-top:8px; font-size:1.1em;">$2</strong>'),s=s.replace(/\*\*([^*]+)\*\*/g,"<strong>$1</strong>"),s=s.replace(/`([^`]+)`/g,'<code style="background:rgba(0,0,0,0.05); padding:2px 4px; border-radius:4px; font-family:monospace; font-size:0.9em;">$1</code>'),s=s.replace(/\[([^\]]+)\]\(([^)]+)\)/g,(t,e,i)=>/^(https?:|\/)/i.test(i)?`<a href="${i}" target="_blank" rel="noopener noreferrer" style="color:#2563eb; text-decoration:underline;">${e}</a>`:t),s=s.replace(/^(?:[*|-])\s+(.*)$/gm,'<ul><li style="margin-left:16px;">$1</li></ul>'),s=s.replace(/<\/ul>\n<ul>/g,`
`),s=s.replace(/\n/g,"<br>"),s}var x=class{constructor(s,t){this.mode="auto";this.onAdminSave=null;this.onCrawl=null;this.latestConfig={};this.onSendMessage=s,this.onModeChange=t,this.container=document.createElement("div"),this.container.id="website-agent-widget",document.body.appendChild(this.container),this.shadowRoot=this.container.attachShadow({mode:"open"}),this.render()}render(){this.shadowRoot.innerHTML=`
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
        
        .tabs { display: flex; border-bottom: 1px solid #e5e7eb; background: #f8fafc; flex-shrink: 0; }
        .tab-btn { flex: 1; padding: 10px; border: none; background: none; cursor: pointer; font-weight: bold; color: #64748b; }
        .tab-btn.active { color: var(--brand-color, #2563eb); border-bottom: 2px solid var(--brand-color, #2563eb); }
        
        .tab-content { display: none; flex: 1; overflow: hidden; flex-direction: column; min-height: 0; }
        .tab-content.active { display: flex; }
        
        .messages { flex: 1; padding: 16px; display: flex; flex-direction: column; gap: 12px; overflow-y: auto; min-height: 0; }
        .msg { padding: 10px 14px; border-radius: 8px; max-width: 85%; font-size: 14px; line-height: 1.4; word-wrap: break-word; }
        .msg.user { background: var(--brand-color, #2563eb); color: white; align-self: flex-end; }
        .msg.agent { background: #f1f5f9; color: #0f172a; align-self: flex-start; }
        .msg.system { background: #fef3c7; color: #92400e; align-self: center; font-size: 12px; text-align: center; }
        
        .input-area { padding: 16px; border-top: 1px solid #e5e7eb; display: flex; gap: 8px; flex-shrink: 0; }
        input[type="text"], input[type="password"], input[type="color"] { flex: 1; padding: 10px; border: 1px solid #cbd5e1; border-radius: 6px; outline: none; }
        #chat-input { resize: none; height: 38px; line-height: 20px; padding: 8px 12px; font-family: inherit; font-size: 14px; border-radius: 8px; border: 1px solid #cbd5e1; flex: 1; outline: none; }
        #chat-input:focus { border-color: var(--brand-color, #2563eb); box-shadow: 0 0 0 2px rgba(37,99,235,0.2); }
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
            <textarea id="chat-input" rows="1" placeholder="Type a message..." autocomplete="off" autocorrect="off" autocapitalize="sentences" spellcheck="true" data-1p-ignore data-lpignore="true" data-form-type="other" aria-label="Chat input"></textarea>
            <button id="send-btn" class="primary">Send</button>
          </div>
        </div>
        
        <div id="admin-tab" class="tab-content">
          <div id="admin-login" style="padding:16px;">
            <p>Enter owner PIN (default: admin)</p>
            <input type="password" id="admin-pin" placeholder="PIN" autocomplete="one-time-code" data-1p-ignore data-lpignore="true" />
            <div id="admin-pin-error" role="alert" style="display:none; color:#dc2626; font-size:12px; margin-top:4px;"></div>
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
                <div id="admin-crawl-status" style="display: none; font-size: 12px; margin-top: 8px;"></div>
                <div id="admin-crawl-list" style="font-size: 12px; margin-top: 4px; color: #475569;"></div>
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
    `,this.shadowRoot.getElementById("bubble")?.addEventListener("click",()=>this.togglePanel()),this.shadowRoot.getElementById("close-btn")?.addEventListener("click",()=>this.togglePanel(!1)),this.shadowRoot.getElementById("admin-toggle-btn")?.addEventListener("click",()=>{let e=this.shadowRoot.getElementById("tabs");e?.style.display==="none"?e.style.display="flex":e.style.display="none"}),this.shadowRoot.querySelectorAll(".tab-btn").forEach(e=>{e.addEventListener("click",i=>{let n=i.target.getAttribute("data-target");this.shadowRoot.querySelectorAll(".tab-btn").forEach(o=>o.classList.remove("active")),i.target.classList.add("active"),this.shadowRoot.querySelectorAll(".tab-content").forEach(o=>o.style.display="none"),this.shadowRoot.getElementById(n).style.display="flex"})});let s=()=>{let e=this.shadowRoot.getElementById("admin-pin").value,i=this.shadowRoot.getElementById("admin-pin-error");if(e==="admin"||e===process.env.ADMIN_PASSCODE){sessionStorage.setItem("admin_unlocked","1"),this.shadowRoot.getElementById("admin-login").style.display="none";let n=this.shadowRoot.getElementById("admin-pin");n&&n.remove(),this.shadowRoot.getElementById("admin-settings").style.display="flex",this.populateAdmin(),i&&(i.style.display="none")}else i&&(i.innerText="Incorrect PIN. Please try again.",i.style.display="block"),this.shadowRoot.getElementById("admin-pin")?.focus()};this.shadowRoot.getElementById("admin-login-btn")?.addEventListener("click",s),this.shadowRoot.getElementById("admin-pin")?.addEventListener("keypress",e=>{e.key==="Enter"&&s()}),this.shadowRoot.getElementById("admin-pin")?.addEventListener("input",()=>{let e=this.shadowRoot.getElementById("admin-pin-error");e&&(e.style.display="none")}),sessionStorage.getItem("admin_unlocked")==="1"&&(this.shadowRoot.getElementById("admin-login").style.display="none",this.shadowRoot.getElementById("admin-settings").style.display="flex",this.populateAdmin()),this.shadowRoot.getElementById("reset-btn")?.addEventListener("click",()=>{let e=window.WebsiteAgent;if(e){e.resetPrivateSession();let i=this.shadowRoot.querySelector('.tab-btn[data-target="chat-tab"]');i&&i.click()}}),this.shadowRoot.getElementById("btn-save-admin")?.addEventListener("click",async()=>{let e=this.shadowRoot.getElementById("btn-save-admin"),i=this.shadowRoot.getElementById("admin-save-status");e.disabled=!0,e.innerText="Saving...",i.style.display="none";let n={animatedCursor:this.shadowRoot.getElementById("cfg-animatedCursor").checked,requireConfirmation:this.shadowRoot.getElementById("cfg-requireConfirmation").checked,pauseOnClose:this.shadowRoot.getElementById("cfg-pauseOnClose").checked,widgetTitle:this.shadowRoot.getElementById("cfg-widgetTitle").value,welcomeMessage:this.shadowRoot.getElementById("cfg-welcomeMessage").value,brandColor:this.shadowRoot.getElementById("cfg-brandColor").value,excludeSelectors:this.shadowRoot.getElementById("cfg-excludeSelectors").value,redactSelectors:this.shadowRoot.getElementById("cfg-redactSelectors").value},o=!0;if(this.onAdminSave)try{o=await this.onAdminSave(n)}catch{o=!1}e.disabled=!1,e.innerText="Save Settings",i.style.display="inline-block",o?(this.applyConfig(n),i.style.color="#15803d",i.innerText="\u2713 Settings saved",setTimeout(()=>{i.style.display="none"},3500)):(i.style.color="#dc2626",i.innerText="Failed to save settings")}),this.shadowRoot.getElementById("btn-copy-snippet")?.addEventListener("click",()=>{let e=window.WebsiteAgent,i=e&&e.apiBase?e.apiBase:window.location.origin,n=e&&e.projectId?e.projectId:"site_demo",o=`<script defer src="${i}/sdk/v1/widget.js" data-project-id="${n}"><\/script>`;navigator.clipboard.writeText(o).catch(()=>{});let l=this.shadowRoot.getElementById("btn-copy-snippet"),r=l.innerText;l.innerText="\u2713 Copied!",setTimeout(()=>{l.innerText=r},2500)}),this.shadowRoot.getElementById("btn-crawl")?.addEventListener("click",async()=>{let e=this.shadowRoot.getElementById("btn-crawl");if(e.disabled=!0,e.innerText="Indexing...",this.onCrawl)try{await this.onCrawl()}catch{}e.disabled=!1,e.innerText="Index this website";let i=this.shadowRoot.getElementById("admin-crawl-status");if(i&&window.__lastCrawlCount!==void 0){let n=window.__lastCrawlCount;i.style.color="#15803d",i.innerText=`\u2713 Indexed ${n} pages`,i.style.display="inline-block";let o=this.shadowRoot.getElementById("admin-crawl-list");o&&window.__lastCrawlSources&&(o.innerHTML=window.__lastCrawlSources.slice(0,5).map(l=>`<div style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">\u2022 <a href="${l.url}" target="_blank" style="color:inherit;text-decoration:none;">${l.title||l.url}</a></div>`).join(""),window.__lastCrawlSources.length>5&&(o.innerHTML+=`<div>+ ${window.__lastCrawlSources.length-5} more</div>`))}else i&&(i.style.color="#15803d",i.innerText="\u2713 Indexing completed",i.style.display="inline-block")});let t=()=>{let e=this.shadowRoot.getElementById("chat-input"),i=e.value.trim();i&&(this.appendMessage("You",i,"user"),e.value="",this.onSendMessage(i))};this.shadowRoot.getElementById("send-btn")?.addEventListener("click",t),this.shadowRoot.getElementById("chat-input")?.addEventListener("keydown",e=>{e.key==="Enter"&&!e.shiftKey&&(e.preventDefault(),t())}),document.addEventListener("keydown",e=>{e.shiftKey&&(e.ctrlKey||e.metaKey)&&e.key==="A"&&this.shadowRoot.getElementById("admin-toggle-btn")?.click()}),new URLSearchParams(window.location.search).get("agent-admin")==="1"&&this.shadowRoot.getElementById("admin-toggle-btn")?.click()}applyConfig(s){if(s){if(this.latestConfig={...this.latestConfig,...s},s.brandColor&&this.container.style.setProperty("--brand-color",s.brandColor),s.widgetTitle){let t=this.shadowRoot.getElementById("widget-title");t&&(t.innerText=s.widgetTitle)}if(s.welcomeMessage){let t=this.shadowRoot.getElementById("welcome-msg");t&&t.innerText.startsWith("How can I help")&&(t.innerText=s.welcomeMessage)}}}populateAdmin(){let s=this.latestConfig;this.shadowRoot.getElementById("cfg-animatedCursor").checked=s.animatedCursor!==!1,this.shadowRoot.getElementById("cfg-requireConfirmation").checked=s.requireConfirmation!==!1,this.shadowRoot.getElementById("cfg-pauseOnClose").checked=s.pauseOnClose!==!1,this.shadowRoot.getElementById("cfg-widgetTitle").value=s.widgetTitle||"Assistant",this.shadowRoot.getElementById("cfg-welcomeMessage").value=s.welcomeMessage||"How can I help you today?",this.shadowRoot.getElementById("cfg-brandColor").value=s.brandColor||"#2563eb",this.shadowRoot.getElementById("cfg-excludeSelectors").value=s.excludeSelectors||"",this.shadowRoot.getElementById("cfg-redactSelectors").value=s.redactSelectors||""}clearMessages(){let s=this.shadowRoot.getElementById("messages");s&&(s.innerHTML=`<div class="msg agent" id="welcome-msg">${this.latestConfig.welcomeMessage||"How can I help you today?"}</div>`)}togglePanel(s){let t=this.shadowRoot.getElementById("panel");s===void 0?t?.classList.toggle("open"):s?t?.classList.add("open"):t?.classList.remove("open")}appendMessage(s,t,e="agent"){let i=this.shadowRoot.getElementById("messages");if(!i)return;let n=document.createElement("div");if(n.className=`msg ${e}`,e==="agent"&&t.includes("msg-body")){let o=t.match(/<div class="msg-body">([\s\S]*?)<\/div>(.*)/);o?n.innerHTML=`<div class="msg-body">${M(o[1])}</div>${o[2]}`:n.innerHTML=M(t)}else e==="agent"?n.innerHTML=M(t):n.innerText=t;i.appendChild(n),i.scrollTop=i.scrollHeight}requestConfirmation(s){return new Promise(t=>{let e=this.shadowRoot.getElementById("messages");if(!e)return t(!1);let i=document.createElement("div");i.className="confirm-card",i.innerHTML=`
        <div style="background: white; border: 1px solid #e5e7eb; border-radius: 8px; padding: 12px; margin-top: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.05);">
          <strong>Confirmation Required</strong>
          <p style="margin:8px 0;font-size:14px;color:#475569;">${s.summary}</p>
          <div style="display: flex; gap: 8px; margin-top: 12px;">
            <button class="btn-yes" style="flex: 1; padding: 8px; border-radius: 4px; cursor: pointer; border: none; font-weight: 500; background: #10b981; color: white;">Confirm</button>
            <button class="btn-no" style="flex: 1; padding: 8px; border-radius: 4px; cursor: pointer; border: none; font-weight: 500; background: #ef4444; color: white;">Cancel</button>
          </div>
        </div>
      `;let n=i.querySelector(".btn-yes"),o=i.querySelector(".btn-no");n?.addEventListener("click",()=>{i.innerHTML='<span style="color:#10b981">\u2713 Confirmed</span>',t(!0)}),o?.addEventListener("click",()=>{i.innerHTML='<span style="color:#ef4444">\u2717 Cancelled</span>',t(!1)}),e.appendChild(i),e.scrollTop=e.scrollHeight})}};var D=crypto.randomUUID(),_=crypto.randomUUID(),C=0,E=new Map,H=1,m={};function B(a){m=a}function A(){_=crypto.randomUUID(),C=0,E.clear(),H=1}function U(a){try{let s=new URL(a),t=["token","code","auth","key","secret","password","session"];for(let e of t)s.searchParams.delete(e);return s.toString()}catch{return a}}function V(a){let s=a.getBoundingClientRect();return s.width>0&&s.height>0&&window.getComputedStyle(a).visibility!=="hidden"}function f(){C++;let a=window.location.href,s=window.location.origin,t=window.location.pathname,e=Array.from(document.querySelectorAll("input, select, textarea, button, a")),i=[];for(let r of e){if(r.closest("[data-agent-ignore]"))continue;let c=!1;if(m.excludeSelectors){let u=m.excludeSelectors.split(",").map(w=>w.trim()).filter(Boolean);for(let w of u)try{if(r.closest(w)){c=!0;break}}catch{}}if(c)continue;let p=r.getAttribute("data-agent-id");p||(p=`el_${H++}`,r.setAttribute("data-agent-id",p)),E.set(p,r);let h=r,N=V(h)?"visible":"hidden",g=r.tagName.toLowerCase(),j=r.getAttribute("role")||g,q=h.getAttribute("aria-label")||h.name||h.id||h.innerText||"",y=!1;if((r.hasAttribute("data-agent-redact")||r.type==="password"||r.type==="hidden")&&(y=!0),!y&&m.redactSelectors)try{r.matches(m.redactSelectors)&&(y=!0)}catch{}let L="included",S="empty",b,R,k;if(g==="input"||g==="textarea"||g==="select"){let u=r;b=u.value,b&&(S="filled"),g==="input"&&(u.type==="checkbox"||u.type==="radio")&&(R=u.checked),g==="select"&&(k=Array.from(r.options).map(v=>({value:v.value,label:v.text,selected:v.selected}))),y&&(L="redacted",b=void 0,S="redacted",k=void 0)}let z=r.validationMessage||void 0;i.push({elementId:p,role:j,tag:g,label:q,enabled:!r.disabled,readonly:r.readOnly,required:r.required,visibility:N,presence:S,valueExposure:L,value:b,checked:R,options:k,validationError:z,href:r.getAttribute("href")||void 0})}let n=document.body.cloneNode(!0);if(n.querySelectorAll("script, style, noscript, [data-agent-ignore], #website-agent-widget, #agent-cursor, #agent-cursor-highlight").forEach(r=>r.remove()),m.excludeSelectors){let r=m.excludeSelectors.split(",").map(c=>c.trim()).filter(Boolean);for(let c of r)try{n.querySelectorAll(c).forEach(p=>p.remove())}catch{}}let o=Array.from(n.querySelectorAll("h1, h2, h3")).map(r=>r.innerText).filter(Boolean),l=n.textContent||"";return{schemaVersion:1,documentId:D,navigationId:_,revision:C,url:U(a),origin:s,path:t,title:document.title,language:document.documentElement.lang||"en",viewport:{width:window.innerWidth,height:window.innerHeight},scroll:{x:window.scrollX,y:window.scrollY},activeDialog:!!document.querySelector("dialog[open]"),headings:o,mainText:l,coverage:{truncated:!1,unreadableFrames:0,unsupportedControls:0},elements:i,forms:[]}}function P(a){return E.get(a)}var d=null;function $(a){d=a}async function O(a,s){let t={actionId:a.actionId,taskId:a.taskId,status:"outcome_unknown"};try{if(a.requiresConfirmation&&!await s(a))return t.status="user_interrupted",d&&d.hide(),t;if(a.type==="navigate")return window.location.href=a.arguments.url,t.status="success",t;if(a.type==="search_site"||!a.targetElementId)return t.status="success",t;let e=P(a.targetElementId);if(!e)return t.status="stale_target",d&&d.hide(),t;let i=a.type;if(a.type==="fill"&&(i=`Filling ${a.arguments.value}`),a.type==="click"&&(i="Clicking"),a.type==="select"&&(i="Selecting"),a.type==="set_checked"&&(i=a.arguments.checked?"Checking":"Unchecking"),d&&await d.moveToElement(e,i),a.type==="scroll_to"||a.type==="highlight")t.status="success";else if(a.type==="click")d&&d.clickRipple(),e.click(),t.status="success";else if(a.type==="fill"){let n=e,o=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,"value")?.set,l=Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype,"value")?.set;n.tagName==="TEXTAREA"&&l?l.call(n,a.arguments.value):o?o.call(n,a.arguments.value):n.value=a.arguments.value,n.dispatchEvent(new Event("input",{bubbles:!0})),n.dispatchEvent(new Event("change",{bubbles:!0})),t.status="success"}else if(a.type==="select"){let n=e,o=Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype,"value")?.set;o?o.call(n,a.arguments.value):n.value=a.arguments.value,n.dispatchEvent(new Event("change",{bubbles:!0})),t.status="success"}else if(a.type==="set_checked"){d&&d.clickRipple();let n=e,o=!!a.arguments.checked;if(n.checked!==o&&(n.click(),n.checked!==o)){let l=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,"checked")?.set;l?l.call(n,o):n.checked=o,n.dispatchEvent(new Event("input",{bubbles:!0})),n.dispatchEvent(new Event("change",{bubbles:!0}))}t.status="success"}else if(a.type==="submit_form"){if(d&&d.clickRipple(),e.tagName==="FORM")e.requestSubmit();else{let n=e.closest("form");n?n.requestSubmit():e.click()}t.status="success"}}catch(e){t.status="blocked",t.error=e.message,d&&d.hide()}return t.snapshot=f(),t}var I=class{constructor(){this.timer=null;this.active=!0;this.currentX=0;this.currentY=0;this.isVisible=!1;this.element=document.createElement("div"),this.element.id="agent-cursor",this.element.style.position="fixed",this.element.style.top="0",this.element.style.left="0",this.element.style.pointerEvents="none",this.element.style.zIndex="2147483647",this.element.style.display="none",this.element.style.willChange="transform",this.element.innerHTML=`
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
    `,this.highlightBox=document.createElement("div"),this.highlightBox.id="agent-cursor-highlight",this.highlightBox.style.position="fixed",this.highlightBox.style.pointerEvents="none",this.highlightBox.style.zIndex="2147483645",this.highlightBox.style.border="3px solid #2563eb",this.highlightBox.style.background="rgba(37, 99, 235, 0.12)",this.highlightBox.style.borderRadius="8px",this.highlightBox.style.boxShadow="0 0 0 6px rgba(37, 99, 235, 0.18), 0 0 20px rgba(37, 99, 235, 0.35)",this.highlightBox.style.display="none",this.highlightBox.style.transition="all 250ms ease",document.body.appendChild(this.highlightBox),document.body.appendChild(this.element)}setEnabled(s){this.active=s,s||this.hide()}show(s){if(this.active&&s){let t=this.element.querySelector("#agent-cursor-label");t.innerText=s,t.style.opacity="1"}}moveTo(s,t,e){if(!this.active)return;if(clearTimeout(this.timer),this.show(e),!this.isVisible){let n=Math.max(40,window.innerWidth-96),o=Math.max(40,window.innerHeight-96);this.element.style.transition="none",this.element.style.transform=`translate3d(${n}px, ${o}px, 0)`,this.element.style.display="block",this.element.style.opacity="1",this.isVisible=!0,this.currentX=n,this.currentY=o,this.element.getBoundingClientRect()}window.matchMedia("(prefers-reduced-motion: reduce)").matches||typeof process<"u"&&!1?(this.element.style.transition="none",this.element.style.transform=`translate3d(${s}px, ${t}px, 0)`,this.currentX=s,this.currentY=t):(this.element.style.transition="transform 1600ms cubic-bezier(0.22, 1, 0.36, 1), opacity 250ms ease",this.element.style.transform=`translate3d(${s}px, ${t}px, 0)`,this.currentX=s,this.currentY=t),this.scheduleHide()}async moveToElement(s,t){if(!this.active)return;clearTimeout(this.timer);let e=window.matchMedia("(prefers-reduced-motion: reduce)").matches||typeof process<"u"&&!1;s.scrollIntoView({behavior:"smooth",block:"center"}),e||await new Promise(n=>setTimeout(n,300));let i=s.getBoundingClientRect();this.highlight(s),this.moveTo(i.left+i.width/2,i.top+i.height/2,t),e?await new Promise(n=>setTimeout(n,0)):await new Promise(n=>setTimeout(n,1600))}highlight(s){if(!this.active)return;let t=s.getBoundingClientRect();this.highlightBox.style.display="block",this.highlightBox.style.left=`${t.left-4}px`,this.highlightBox.style.top=`${t.top-4}px`,this.highlightBox.style.width=`${t.width+8}px`,this.highlightBox.style.height=`${t.height+8}px`}clickRipple(){if(!this.active)return;let s=document.createElement("div");s.style.position="absolute",s.style.width="36px",s.style.height="36px",s.style.background="rgba(37, 99, 235, 0.5)",s.style.borderRadius="50%",s.style.left="-18px",s.style.top="-18px",s.style.transform="scale(0)",s.style.transition="transform 0.3s ease-out, opacity 0.3s ease-out",this.element.appendChild(s),s.getBoundingClientRect(),s.style.transform="scale(3)",s.style.opacity="0",setTimeout(()=>{s.remove()},300)}hide(){this.element.style.display="none",this.element.style.opacity="0",this.highlightBox.style.display="none";let s=this.element.querySelector("#agent-cursor-label");s&&(s.style.opacity="0"),this.isVisible=!1}scheduleHide(){clearTimeout(this.timer),this.timer=setTimeout(()=>{this.hide()},5e3)}};if(window.__WEBSITE_AGENT_MOUNTED__)console.warn("Website Agent already mounted.");else{window.__WEBSITE_AGENT_MOUNTED__=!0;class a{constructor(){this.sessionId=null;this.debounceTimer=null;this.config={};let t=document.currentScript;this.projectId=t?.getAttribute("data-project-id")||"default_project";let e=t?.src;this.apiBase=t?.getAttribute("data-api-base")||(e?new URL(e).origin:window.location.origin),this.sessionId=sessionStorage.getItem("agent_session_id"),this.cursor=new I,$(this.cursor),this.ui=new x(i=>this.handleSendMessage(i),i=>this.handleModeChange(i)),this.ui.onAdminSave=async i=>{this.config={...this.config,...i},B(this.config),this.cursor.setEnabled(this.config.animatedCursor!==!1);try{return(await fetch(`${this.apiBase}/api/v1/admin/overview`,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify(i)})).ok}catch(n){return console.error("Admin save failed",n),!1}},this.ui.onCrawl=async()=>{try{if((await fetch(`${this.apiBase}/api/v1/admin/crawl-jobs`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({url:window.location.href,projectId:this.projectId})})).ok){let o=await(await fetch(`${this.apiBase}/api/v1/admin/overview`)).json();window.__lastCrawlCount=o.sources?.length||0,window.__lastCrawlSources=o.sources||[]}}catch(i){console.error("Crawl request failed",i)}},this.setupObservers(),this.initSession()}setupObservers(){new MutationObserver(()=>{clearTimeout(this.debounceTimer),this.debounceTimer=setTimeout(()=>{},1e3)}).observe(document.body,{childList:!0,subtree:!0,attributes:!0});let e=()=>{A(),setTimeout(()=>this.resumePendingTask(),100)};window.addEventListener("popstate",e),window.addEventListener("hashchange",e);let i=history.pushState;history.pushState=function(...o){i.apply(this,o),e()};let n=history.replaceState;history.replaceState=function(...o){n.apply(this,o),e()}}async initSession(){try{let e=await(await fetch(`${this.apiBase}/api/v1/sessions`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({projectId:this.projectId,sessionId:this.sessionId})})).json();this.sessionId=e.sessionId,sessionStorage.setItem("agent_session_id",this.sessionId),e.config&&(this.config=e.config,this.ui.applyConfig(e.config),this.ui.populateAdmin(),B(e.config),this.cursor.setEnabled(e.config.animatedCursor!==!1)),sessionStorage.getItem("agent_panel_open")==="true"&&this.open(),JSON.parse(sessionStorage.getItem("agent_messages")||"[]").forEach(n=>this.ui.appendMessage(n.sender,n.text,n.type)),setTimeout(()=>this.resumePendingTask(),100)}catch(t){console.error("Agent init failed",t)}}persistMessage(t,e,i){let n=JSON.parse(sessionStorage.getItem("agent_messages")||"[]");n.push({sender:t,text:e,type:i}),sessionStorage.setItem("agent_messages",JSON.stringify(n))}open(){sessionStorage.setItem("agent_panel_open","true"),this.ui.togglePanel(!0)}close(){sessionStorage.setItem("agent_panel_open","false"),this.ui.togglePanel(!1),this.config.pauseOnClose!==!1&&this.cursor.hide()}setMode(t){this.ui.mode=t}setIdentityEpoch(t){sessionStorage.setItem("agent_identity_epoch",t.toString()),this.resetPrivateSession()}resetPrivateSession(){sessionStorage.removeItem("agent_session_id"),sessionStorage.removeItem("agent_messages"),sessionStorage.removeItem("agent_pending_task"),this.sessionId=null,this.ui.clearMessages(),this.initSession(),this.ui.appendMessage("System","Private session reset.","system")}getSnapshot(){return f()}sendMessage(t){this.open(),this.ui.appendMessage("You",t,"user"),this.persistMessage("You",t,"user"),this.handleSendMessage(t)}async handleModeChange(t){}async resumePendingTask(){let t=sessionStorage.getItem("agent_pending_task");if(t&&t!=="null"){let e=t;sessionStorage.removeItem("agent_pending_task"),await this.handleSendMessage(e,!0)}}async handleSendMessage(t,e=!1){this.sessionId||await this.initSession(),e||sessionStorage.setItem("agent_pending_task",t);try{let i=f(),o=await(await fetch(`${this.apiBase}/api/v1/messages`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({sessionId:this.sessionId,message:t,mode:this.ui.mode,snapshot:i})})).json();await this.processEvents(o.events,t)}catch{this.ui.appendMessage("System","Failed to reach agent service.","system")}}async processEvents(t,e){if(!t||!t.length)return;let i=t.find(o=>o.type==="message"),n=t.filter(o=>o.type==="citation");if(i||n.length>0){let o="";if(n.length>0){let c=new Map;for(let h of n){let T=h.payload.url.replace(/\/$/,"");c.has(T)||c.set(T,h.payload)}o=`<div style="margin-top: 8px; padding-top: 8px; border-top: 1px solid rgba(0,0,0,0.05);">Sources: ${Array.from(c.values()).map(h=>`<a href="${h.url}" target="_blank" rel="noopener noreferrer" style="display:inline-block; margin-right:4px; margin-top:4px; padding:2px 8px; font-size:11px; background:rgba(37,99,235,0.1); color:#2563eb; border-radius:12px; text-decoration:none;">${h.title}</a>`).join("")}</div>`}let r=`<div class="msg-body">${i?i.payload.text:""}</div>${o}`;this.ui.appendMessage("Agent",r,"agent"),this.persistMessage("Agent",r,"agent")}for(let o of t)if(o.type==="action_proposal"){this.config.requireConfirmation!==!1?o.payload.requiresConfirmation=!0:o.payload.requiresConfirmation=!1;let l=await O(o.payload,async p=>await this.ui.requestConfirmation(p));o.payload.type==="navigate"&&sessionStorage.setItem("agent_pending_task",e);let c=await(await fetch(`${this.apiBase}/api/v1/action-results`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({sessionId:this.sessionId,result:l,originalMessage:e})})).json();c.events&&await this.processEvents(c.events,e)}else o.type==="task_completion"&&sessionStorage.removeItem("agent_pending_task");t.some(o=>o.type==="action_proposal"&&o.payload.type==="navigate")||sessionStorage.removeItem("agent_pending_task")}}window.WebsiteAgent=new a}})();
