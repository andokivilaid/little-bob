"use strict";(()=>{function _(a){if(!a)return"";let t=a.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#039;");return t=t.replace(/^(#{2,3})\s+(.*)$/gm,'<strong style="display:block; margin-top:8px; font-size:1.1em; color:#0f172a;">$2</strong>'),t=t.replace(/\*\*([^*]+)\*\*/g,"<strong>$1</strong>"),t=t.replace(/`([^`]+)`/g,'<code style="background:rgba(15,23,42,0.06); padding:2px 6px; border-radius:6px; font-family:monospace; font-size:0.85em; color:#334155;">$1</code>'),t=t.replace(/\[([^\]]+)\]\(([^)]+)\)/g,(e,s,n)=>/^(https?:|\/)/i.test(n)?`<a href="${n}" target="_blank" rel="noopener noreferrer" style="color:#2563eb; text-decoration:none; font-weight:500;">${s}</a>`:e),t=t.replace(/^(?:[*|-])\s+(.*)$/gm,'<ul><li style="margin-left:8px; margin-bottom:4px;">$1</li></ul>'),t=t.replace(/<\/ul>\n<ul>/g,""),t=t.replace(/\n/g,"<br>"),t}var I=class{constructor(t,e){this.mode="auto";this.onAdminSave=null;this.onCrawl=null;this.latestConfig={};this.stopGeneration=null;this.onSendMessage=t,this.onModeChange=e,this.container=document.createElement("div"),this.container.id="website-agent-widget",document.body.appendChild(this.container),this.shadowRoot=this.container.attachShadow({mode:"open"}),this.render()}render(){this.shadowRoot.innerHTML=`
      <style>
        * { box-sizing: border-box; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; }
        #bubble {
          position: fixed; bottom: 24px; right: 24px;
          width: 56px; height: 56px; border-radius: 28px;
          background: var(--brand-color, #2563eb); color: white;
          display: flex; align-items: center; justify-content: center;
          cursor: pointer; box-shadow: 0 10px 25px rgba(37,99,235,0.3);
          z-index: 999999; transition: transform 0.2s cubic-bezier(0.175, 0.885, 0.32, 1.275);
        }
        #bubble:hover { transform: scale(1.08); }
        
        #panel {
          display: none; position: fixed; bottom: 96px; right: 24px;
          width: 400px; max-width: calc(100vw - 32px); height: 600px; max-height: calc(100vh - 104px);
          background: #ffffff; border-radius: 18px;
          border: 1px solid rgba(15, 23, 42, 0.08);
          box-shadow: 0 20px 50px rgba(15, 23, 42, 0.16), 0 4px 12px rgba(15, 23, 42, 0.06);
          z-index: 999999; flex-direction: column; overflow: hidden;
        }
        #panel.open { display: flex; }
        
        .header {
          padding: 16px 20px; background: #ffffff; border-bottom: 1px solid rgba(15,23,42,0.06);
          display: flex; justify-content: space-between; align-items: center;
        }
        .header-left { display: flex; align-items: center; gap: 10px; }
        .brand-dot { width: 10px; height: 10px; background: var(--brand-color, #2563eb); border-radius: 5px; }
        .header-title { font-weight: 600; font-size: 16px; color: #0f172a; }
        
        .header-right { display: flex; align-items: center; gap: 8px; }
        .btn-new { background: #f1f5f9; color: #475569; border: none; padding: 4px 12px; border-radius: 16px; font-size: 13px; font-weight: 500; cursor: pointer; transition: background 0.2s; }
        .btn-new:hover { background: #e2e8f0; color: #0f172a; }
        .btn-icon { background: none; border: none; cursor: pointer; font-size: 16px; color: #64748b; display: flex; align-items: center; justify-content: center; width: 28px; height: 28px; border-radius: 14px; transition: background 0.2s; }
        .btn-icon:hover { background: #f1f5f9; color: #0f172a; }
        
        .tabs { display: none; border-bottom: 1px solid rgba(15,23,42,0.06); background: #f8fafc; flex-shrink: 0; }
        .tabs.visible { display: flex; }
        .tab-btn { flex: 1; padding: 12px; border: none; background: none; cursor: pointer; font-weight: 600; font-size: 13px; color: #64748b; }
        .tab-btn.active { color: var(--brand-color, #2563eb); border-bottom: 2px solid var(--brand-color, #2563eb); }
        
        .tab-content { display: none; flex: 1; overflow: hidden; flex-direction: column; min-height: 0; }
        .tab-content.active { display: flex; }
        
        .messages-container { flex: 1; min-height: 0; display: flex; flex-direction: column; position: relative; }
        .messages { flex: 1; min-height: 0; padding: 20px; display: flex; flex-direction: column; gap: 16px; overflow-y: auto; scroll-behavior: smooth; }
        
        .msg { font-size: 14.5px; line-height: 1.55; word-wrap: break-word; color: #1e293b; }
        .msg.user { align-self: flex-end; background: #f1f5f9; padding: 12px 16px; border-radius: 16px; border-bottom-right-radius: 4px; max-width: 85%; }
        .msg.agent { align-self: flex-start; max-width: 95%; }
        .msg.system { align-self: center; font-size: 12px; color: #94a3b8; margin: 8px 0; }
        
        .composer { padding: 16px 20px; background: #ffffff; border-top: 1px solid rgba(15,23,42,0.06); display: flex; align-items: center; gap: 12px; flex-shrink: 0; }
        .composer textarea { 
          flex: 1; border: 1px solid #e2e8f0; border-radius: 24px; padding: 10px 16px; 
          font-size: 14px; resize: none; outline: none; background: #f8fafc; 
          color: #0f172a; height: 44px; line-height: 22px; transition: border-color 0.2s;
        }
        .composer textarea:focus { border-color: var(--brand-color, #2563eb); background: #ffffff; }
        .btn-send { background: var(--brand-color, #2563eb); color: white; border: none; width: 36px; height: 36px; border-radius: 18px; cursor: pointer; display: flex; align-items: center; justify-content: center; flex-shrink: 0; transition: transform 0.1s; }
        .btn-send:hover { transform: scale(1.05); }
        .btn-stop { background: #ef4444; color: white; border: none; width: 36px; height: 36px; border-radius: 18px; cursor: pointer; display: none; align-items: center; justify-content: center; flex-shrink: 0; transition: transform 0.1s; }
        .btn-stop:hover { transform: scale(1.05); }
        
        .starter-chips { display: flex; flex-direction: column; gap: 8px; margin-top: 24px; }
        .starter-chip { background: #ffffff; border: 1px solid #e2e8f0; padding: 12px 16px; border-radius: 12px; font-size: 14px; color: #334155; cursor: pointer; transition: all 0.2s; text-align: left; }
        .starter-chip:hover { border-color: var(--brand-color, #2563eb); color: var(--brand-color, #2563eb); background: #f8fafc; }
        
        .thinking-pill { 
          display: inline-flex; align-items: center; gap: 8px; 
          background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 16px; 
          padding: 6px 12px; font-size: 13px; color: #64748b; margin-bottom: 8px;
        }
        .shimmer-dot { width: 8px; height: 8px; border-radius: 4px; background: var(--brand-color, #2563eb); animation: pulse 1.5s infinite ease-in-out; }
        @keyframes pulse { 0% { opacity: 0.4; transform: scale(0.8); } 50% { opacity: 1; transform: scale(1.2); } 100% { opacity: 0.4; transform: scale(0.8); } }
        
        .citation-chips { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 12px; }
        .citation-chip { 
          display: inline-flex; align-items: center; gap: 6px; 
          background: #f1f5f9; border: 1px solid #e2e8f0; border-radius: 16px; 
          padding: 4px 10px; font-size: 12px; color: #475569; text-decoration: none; transition: all 0.2s;
        }
        .citation-chip:hover { border-color: #cbd5e1; background: #e2e8f0; color: #0f172a; }
        
        .action-card {
          background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 12px; margin-top: 8px; display: flex; align-items: center; gap: 12px;
          box-shadow: 0 1px 2px rgba(0,0,0,0.05);
        }
        .action-icon { display: flex; align-items: center; justify-content: center; width: 24px; height: 24px; border-radius: 12px; font-size: 12px; }
        .action-icon.pending { background: #e0f2fe; color: #0284c7; }
        .action-icon.success { background: #dcfce3; color: #16a34a; }
        .action-icon.failed { background: #fee2e2; color: #dc2626; }
        .action-text { font-size: 13.5px; color: #334155; font-weight: 500; }
        
        .confirm-card {
          background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 0; margin-top: 12px; overflow: hidden;
          box-shadow: 0 4px 6px -1px rgba(0,0,0,0.1), 0 2px 4px -1px rgba(0,0,0,0.06);
        }
        .confirm-accent { height: 4px; background: linear-gradient(90deg, #f59e0b, #3b82f6); }
        .confirm-content { padding: 16px; }
        .confirm-title { font-weight: 600; font-size: 15px; color: #0f172a; margin-bottom: 8px; }
        .confirm-summary { font-size: 14px; color: #475569; margin-bottom: 16px; line-height: 1.5; }
        .confirm-actions { display: flex; gap: 8px; }
        .btn-confirm { flex: 1; background: #0f172a; color: white; border: none; padding: 10px; border-radius: 8px; font-weight: 500; font-size: 14px; cursor: pointer; transition: background 0.2s; }
        .btn-confirm:hover { background: #1e293b; }
        .btn-cancel { flex: 1; background: #f1f5f9; color: #475569; border: none; padding: 10px; border-radius: 8px; font-weight: 500; font-size: 14px; cursor: pointer; transition: background 0.2s; }
        .btn-cancel:hover { background: #e2e8f0; color: #0f172a; }
        
        .admin-content { padding: 20px; overflow-y: auto; flex: 1; background: #f8fafc; }
        .admin-group { background: white; padding: 16px; border-radius: 12px; border: 1px solid #e2e8f0; margin-bottom: 16px; }
        .admin-group h3 { margin: 0 0 12px 0; font-size: 14px; color: #0f172a; }
        .admin-field { margin-bottom: 12px; }
        .admin-field label { display: block; font-size: 13px; font-weight: 500; color: #475569; margin-bottom: 4px; }
        .admin-field input[type="text"] { width: 100%; padding: 8px 12px; border: 1px solid #cbd5e1; border-radius: 6px; font-size: 13px; }
        .admin-field input[type="color"] { padding: 2px; border: 1px solid #cbd5e1; border-radius: 4px; height: 32px; }
        .admin-field.checkbox { display: flex; align-items: center; gap: 8px; }
        .admin-field.checkbox label { margin: 0; }
        .btn-save { background: #0f172a; color: white; border: none; padding: 10px 16px; border-radius: 6px; font-weight: 500; cursor: pointer; width: 100%; }
        
      </style>

      <div id="bubble">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg>
      </div>

      <div id="panel">
        <div class="header">
          <div class="header-left">
            <div class="brand-dot"></div>
            <div class="header-title" id="widget-title">Assistant</div>
          </div>
          <div class="header-right">
            <button class="btn-new" id="btn-new">New</button>
            <button class="btn-icon" id="btn-admin" title="Admin">\u2699</button>
            <button class="btn-icon" id="btn-close" title="Close">\xD7</button>
          </div>
        </div>
        
        <div class="tabs" id="tabs">
          <button class="tab-btn active" data-target="chat-tab">Chat</button>
          <button class="tab-btn" data-target="admin-tab">Admin</button>
        </div>
        
        <div class="tab-content active" id="chat-tab">
          <div class="messages-container">
            <div class="messages" id="messages">
              <div class="msg agent" id="welcome-msg">How can I help you today?</div>
              <div class="starter-chips" id="starter-chips">
                <button class="starter-chip">Explain policy exclusions</button>
                <button class="starter-chip">Help me fill the quote form</button>
              </div>
            </div>
          </div>
          <div class="composer">
            <textarea id="composer-input" placeholder="Type a message..." autocomplete="off" data-1p-ignore data-lpignore="true" rows="1"></textarea>
            <button class="btn-send" id="btn-send">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="22" y1="2" x2="11" y2="13"></line><polygon points="22 2 15 22 11 13 2 9 22 2"></polygon></svg>
            </button>
            <button class="btn-stop" id="btn-stop">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><rect x="4" y="4" width="16" height="16" rx="2" ry="2"></rect></svg>
            </button>
          </div>
        </div>
        
        <div class="tab-content" id="admin-tab">
          <div class="admin-content">
            <div class="admin-group">
              <h3>Appearance</h3>
              <div class="admin-field"><label>Widget Title</label><input type="text" id="cfg-widgetTitle"></div>
              <div class="admin-field"><label>Welcome Message</label><input type="text" id="cfg-welcomeMessage"></div>
              <div class="admin-field"><label>Brand Color</label><input type="color" id="cfg-brandColor"></div>
            </div>
            <div class="admin-group">
              <h3>Behavior</h3>
              <div class="admin-field checkbox"><input type="checkbox" id="cfg-animatedCursor"><label>Show Animated Cursor</label></div>
              <div class="admin-field checkbox"><input type="checkbox" id="cfg-requireConfirmation"><label>Require Confirmation for Actions</label></div>
              <div class="admin-field checkbox"><input type="checkbox" id="cfg-pauseOnClose"><label>Pause Tasks on Close</label></div>
            </div>
            <button class="btn-save" id="btn-save">Save Settings</button>
          </div>
        </div>
      </div>
    `,this.setupEvents()}setupEvents(){let t=this.shadowRoot.getElementById("bubble"),e=this.shadowRoot.getElementById("btn-close"),s=this.shadowRoot.getElementById("btn-new"),n=this.shadowRoot.getElementById("btn-admin"),i=this.shadowRoot.getElementById("composer-input"),o=this.shadowRoot.getElementById("btn-send"),h=this.shadowRoot.getElementById("btn-stop"),r=this.shadowRoot.getElementById("tabs"),l=this.shadowRoot.querySelectorAll(".tab-btn"),d=this.shadowRoot.querySelectorAll(".starter-chip");t?.addEventListener("click",()=>this.togglePanel()),e?.addEventListener("click",()=>this.togglePanel(!1)),s?.addEventListener("click",()=>{let c=window.WebsiteAgent;c&&c.resetPrivateSession()});let p=!1;n?.addEventListener("click",()=>{p=!p,p?(r?.classList.add("visible"),l[1].click()):(r?.classList.remove("visible"),l[0].click())}),l.forEach(c=>{c.addEventListener("click",f=>{l.forEach(u=>u.classList.remove("active"));let g=f.target;g.classList.add("active"),this.shadowRoot.querySelectorAll(".tab-content").forEach(u=>u.classList.remove("active")),this.shadowRoot.getElementById(g.dataset.target)?.classList.add("active")})});let b=()=>{let c=i.value.trim();if(!c)return;i.value="";let f=this.shadowRoot.getElementById("starter-chips");f&&(f.style.display="none"),this.onSendMessage(c)};o?.addEventListener("click",b),i.addEventListener("keydown",c=>{c.key==="Enter"&&!c.shiftKey&&(c.preventDefault(),b())}),h?.addEventListener("click",()=>{this.stopGeneration&&this.stopGeneration()}),d.forEach(c=>{c.addEventListener("click",f=>{let g=f.target.innerText,u=this.shadowRoot.getElementById("starter-chips");u&&(u.style.display="none"),this.appendMessage("You",g,"user"),this.onSendMessage(g)})});let y=this.shadowRoot.getElementById("btn-save");y?.addEventListener("click",async()=>{if(this.onAdminSave){let c={animatedCursor:this.shadowRoot.getElementById("cfg-animatedCursor").checked,requireConfirmation:this.shadowRoot.getElementById("cfg-requireConfirmation").checked,pauseOnClose:this.shadowRoot.getElementById("cfg-pauseOnClose").checked,widgetTitle:this.shadowRoot.getElementById("cfg-widgetTitle").value,welcomeMessage:this.shadowRoot.getElementById("cfg-welcomeMessage").value,brandColor:this.shadowRoot.getElementById("cfg-brandColor").value};y.innerText="Saving...",await this.onAdminSave(c),y.innerText="Save Settings"}})}applyConfig(t){if(t){if(this.latestConfig={...this.latestConfig,...t},t.brandColor&&this.container.style.setProperty("--brand-color",t.brandColor),t.widgetTitle){let e=this.shadowRoot.getElementById("widget-title");e&&(e.innerText=t.widgetTitle)}if(t.welcomeMessage){let e=this.shadowRoot.getElementById("welcome-msg");e&&e.innerText.startsWith("How can I help")&&(e.innerText=t.welcomeMessage)}}}populateAdmin(){let t=this.latestConfig;this.shadowRoot.getElementById("cfg-animatedCursor").checked=t.animatedCursor!==!1,this.shadowRoot.getElementById("cfg-requireConfirmation").checked=t.requireConfirmation!==!1,this.shadowRoot.getElementById("cfg-pauseOnClose").checked=t.pauseOnClose!==!1,this.shadowRoot.getElementById("cfg-widgetTitle").value=t.widgetTitle||"Assistant",this.shadowRoot.getElementById("cfg-welcomeMessage").value=t.welcomeMessage||"How can I help you today?",this.shadowRoot.getElementById("cfg-brandColor").value=t.brandColor||"#2563eb"}togglePanel(t){let e=this.shadowRoot.getElementById("panel");t===void 0?e?.classList.toggle("open"):t?e?.classList.add("open"):e?.classList.remove("open")}appendMessage(t,e,s="agent"){let n=this.shadowRoot.getElementById("messages");if(!n)return;let i=this.shadowRoot.getElementById("starter-chips");i&&s==="user"&&(i.style.display="none");let o=document.createElement("div");o.className=`msg ${s}`,s==="agent"?o.innerHTML=_(e):o.innerText=e,n.appendChild(o),n.scrollTop=n.scrollHeight}clearMessages(){let t=this.shadowRoot.getElementById("messages");t&&(t.innerHTML=`
        <div class="msg agent" id="welcome-msg">${this.latestConfig.welcomeMessage||"How can I help you today?"}</div>
        <div class="starter-chips" id="starter-chips">
          <button class="starter-chip">Explain policy exclusions</button>
          <button class="starter-chip">Help me fill the quote form</button>
        </div>
      `,t.querySelectorAll(".starter-chip").forEach(s=>{s.addEventListener("click",n=>{let i=n.target.innerText,o=this.shadowRoot.getElementById("starter-chips");o&&(o.style.display="none"),this.appendMessage("You",i,"user"),this.onSendMessage(i)})}))}setInputState(t){let e=this.shadowRoot.getElementById("btn-send"),s=this.shadowRoot.getElementById("btn-stop");e&&s&&(t?(e.style.display="none",s.style.display="flex"):(e.style.display="flex",s.style.display="none"))}showThinking(){this.setInputState(!0);let t=this.shadowRoot.getElementById("messages");if(!t)return;let e=this.shadowRoot.getElementById("thinking-pill");e||(e=document.createElement("div"),e.id="thinking-pill",e.className="thinking-pill",t.appendChild(e)),e.innerHTML='<div class="shimmer-dot"></div><span>Thinking...</span>',t.scrollTop=t.scrollHeight}updateStatus(t){let e=this.shadowRoot.getElementById("thinking-pill");e&&(e.innerHTML=`<div class="shimmer-dot"></div><span>${t}</span>`)}hideThinking(){}clearStatus(){let t=this.shadowRoot.getElementById("thinking-pill");t&&t.remove()}startStreamingMessage(t){let e=this.shadowRoot.getElementById("messages");if(!e)return;let s=document.createElement("div");s.id=`msg-${t}`,s.className="msg agent",e.appendChild(s)}updateStreamingMessage(t,e,s){let n=this.shadowRoot.getElementById(`msg-${t}`);if(n){let i=_(e);if(s&&s.length>0){let h=new Map;for(let l of s)h.set(l.url.replace(/\/$/,""),l);let r=Array.from(h.values()).map(l=>`<a href="${l.url}" target="_blank" rel="noopener noreferrer" class="citation-chip">\u{1F4C4} ${l.title}</a>`).join("");i+=`<div class="citation-chips">${r}</div>`}n.innerHTML=i;let o=this.shadowRoot.getElementById("messages");o&&(o.scrollTop=o.scrollHeight)}}endStreamingMessage(t){this.setInputState(!1)}showActionProgress(t){this.setInputState(!0);let e=this.shadowRoot.getElementById("messages");if(!e)return;let s=document.createElement("div");s.id=`action-${t.actionId}`,s.className="action-card",s.innerHTML=`
       <div class="action-icon pending"><div class="shimmer-dot" style="background:#0284c7;"></div></div>
       <div class="action-text">${t.summary||"Performing action..."}</div>
    `,e.appendChild(s),e.scrollTop=e.scrollHeight}updateActionProgress(t,e){let s=this.shadowRoot.getElementById(`action-${t}`);if(s){let n=s.querySelector(".action-icon");n&&(n.className=`action-icon ${e==="success"?"success":"failed"}`,n.innerHTML=e==="success"?"\u2713":"\u2717")}this.setInputState(!1)}requestConfirmation(t){return this.setInputState(!1),new Promise(e=>{let s=this.shadowRoot.getElementById("messages");if(!s)return e(!1);let n=document.createElement("div");n.className="confirm-card",n.innerHTML=`
        <div class="confirm-accent"></div>
        <div class="confirm-content">
          <div class="confirm-title">Confirmation Required</div>
          <div class="confirm-summary">${t.summary}</div>
          <div class="confirm-actions">
            <button class="btn-confirm">Confirm & Submit</button>
            <button class="btn-cancel">Cancel</button>
          </div>
        </div>
      `;let i=n.querySelector(".btn-confirm"),o=n.querySelector(".btn-cancel");i?.addEventListener("click",()=>{n.innerHTML=`
           <div class="action-card" style="margin:0; border:none; box-shadow:none; padding:12px 16px;">
              <div class="action-icon success">\u2713</div>
              <div class="action-text">Confirmed: ${t.summary}</div>
           </div>
        `,e(!0)}),o?.addEventListener("click",()=>{n.innerHTML=`
           <div class="action-card" style="margin:0; border:none; box-shadow:none; padding:12px 16px;">
              <div class="action-icon failed">\u2717</div>
              <div class="action-text">Cancelled: ${t.summary}</div>
           </div>
        `,e(!1)}),s.appendChild(n),s.scrollTop=s.scrollHeight})}};var D=crypto.randomUUID(),$=crypto.randomUUID(),A=0,M=new Map,P=1,E={};function R(a){E=a}function q(){$=crypto.randomUUID(),A=0,M.clear(),P=1}function U(a){try{let t=new URL(a),e=["token","code","auth","key","secret","password","session"];for(let s of e)t.searchParams.delete(s);return t.toString()}catch{return a}}function V(a){let t=a.getBoundingClientRect();return t.width>0&&t.height>0&&window.getComputedStyle(a).visibility!=="hidden"}function C(){A++;let a=window.location.href,t=window.location.origin,e=window.location.pathname,s=Array.from(document.querySelectorAll("input, select, textarea, button, a")),n=[];for(let r of s){if(r.closest("[data-agent-ignore]"))continue;let l=!1;if(E.excludeSelectors){let w=E.excludeSelectors.split(",").map(S=>S.trim()).filter(Boolean);for(let S of w)try{if(r.closest(S)){l=!0;break}}catch{}}if(l)continue;let d=r.getAttribute("data-agent-id");d||(d=`el_${P++}`,r.setAttribute("data-agent-id",d)),M.set(d,r);let p=r,y=V(p)?"visible":"hidden",c=r.tagName.toLowerCase(),f=r.getAttribute("role")||c,g=p.getAttribute("aria-label")||p.name||p.id||p.innerText||"",u=!1;if((r.hasAttribute("data-agent-redact")||r.type==="password"||r.type==="hidden")&&(u=!0),!u&&E.redactSelectors)try{r.matches(E.redactSelectors)&&(u=!0)}catch{}let x="included",v="empty",k,H,L;if(c==="input"||c==="textarea"||c==="select"){let w=r;k=w.value,k&&(v="filled"),c==="input"&&(w.type==="checkbox"||w.type==="radio")&&(H=w.checked),c==="select"&&(L=Array.from(r.options).map(T=>({value:T.value,label:T.text,selected:T.selected}))),u&&(x="redacted",k=void 0,v="redacted",L=void 0)}let j=r.validationMessage||void 0;n.push({elementId:d,role:f,tag:c,label:g,enabled:!r.disabled,readonly:r.readOnly,required:r.required,visibility:y,presence:v,valueExposure:x,value:k,checked:H,options:L,validationError:j,href:r.getAttribute("href")||void 0})}let i=document.body.cloneNode(!0);if(i.querySelectorAll("script, style, noscript, [data-agent-ignore], #website-agent-widget, #agent-cursor, #agent-cursor-highlight").forEach(r=>r.remove()),E.excludeSelectors){let r=E.excludeSelectors.split(",").map(l=>l.trim()).filter(Boolean);for(let l of r)try{i.querySelectorAll(l).forEach(d=>d.remove())}catch{}}let o=Array.from(i.querySelectorAll("h1, h2, h3")).map(r=>r.innerText).filter(Boolean),h=i.textContent||"";return{schemaVersion:1,documentId:D,navigationId:$,revision:A,url:U(a),origin:t,path:e,title:document.title,language:document.documentElement.lang||"en",viewport:{width:window.innerWidth,height:window.innerHeight},scroll:{x:window.scrollX,y:window.scrollY},activeDialog:!!document.querySelector("dialog[open]"),headings:o,mainText:h,coverage:{truncated:!1,unreadableFrames:0,unsupportedControls:0},elements:n,forms:[]}}function O(a){return M.get(a)}var m=null;function N(a){m=a}async function z(a,t){let e={actionId:a.actionId,taskId:a.taskId,status:"outcome_unknown"};try{if(a.requiresConfirmation&&!await t(a))return e.status="user_interrupted",m&&m.hide(),e;if(a.type==="navigate")return window.location.href=a.arguments.url,e.status="success",e;if(a.type==="search_site"||!a.targetElementId)return e.status="success",e;let s=O(a.targetElementId);if(!s)return e.status="stale_target",m&&m.hide(),e;let n=a.type;if(a.type==="fill"&&(n=`Filling ${a.arguments.value}`),a.type==="click"&&(n="Clicking"),a.type==="select"&&(n="Selecting"),a.type==="set_checked"&&(n=a.arguments.checked?"Checking":"Unchecking"),m&&await m.moveToElement(s,n),a.type==="scroll_to"||a.type==="highlight")e.status="success";else if(a.type==="click")m&&m.clickRipple(),s.click(),e.status="success";else if(a.type==="fill"){let i=s,o=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,"value")?.set,h=Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype,"value")?.set;i.tagName==="TEXTAREA"&&h?h.call(i,a.arguments.value):o?o.call(i,a.arguments.value):i.value=a.arguments.value,i.dispatchEvent(new Event("input",{bubbles:!0})),i.dispatchEvent(new Event("change",{bubbles:!0})),e.status="success"}else if(a.type==="select"){let i=s,o=Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype,"value")?.set;o?o.call(i,a.arguments.value):i.value=a.arguments.value,i.dispatchEvent(new Event("change",{bubbles:!0})),e.status="success"}else if(a.type==="set_checked"){m&&m.clickRipple();let i=s,o=!!a.arguments.checked;if(i.checked!==o&&(i.click(),i.checked!==o)){let h=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,"checked")?.set;h?h.call(i,o):i.checked=o,i.dispatchEvent(new Event("input",{bubbles:!0})),i.dispatchEvent(new Event("change",{bubbles:!0}))}e.status="success"}else if(a.type==="submit_form"){if(m&&m.clickRipple(),s.tagName==="FORM")s.requestSubmit();else{let i=s.closest("form");i?i.requestSubmit():s.click()}e.status="success"}}catch(s){e.status="blocked",e.error=s.message,m&&m.hide()}return e.snapshot=C(),e}var B=class{constructor(){this.timer=null;this.active=!0;this.currentX=0;this.currentY=0;this.isVisible=!1;this.element=document.createElement("div"),this.element.id="agent-cursor",this.element.style.position="fixed",this.element.style.top="0",this.element.style.left="0",this.element.style.pointerEvents="none",this.element.style.zIndex="2147483647",this.element.style.display="none",this.element.style.willChange="transform",this.element.innerHTML=`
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
    `,this.highlightBox=document.createElement("div"),this.highlightBox.id="agent-cursor-highlight",this.highlightBox.style.position="fixed",this.highlightBox.style.pointerEvents="none",this.highlightBox.style.zIndex="2147483645",this.highlightBox.style.border="3px solid #2563eb",this.highlightBox.style.background="rgba(37, 99, 235, 0.12)",this.highlightBox.style.borderRadius="8px",this.highlightBox.style.boxShadow="0 0 0 6px rgba(37, 99, 235, 0.18), 0 0 20px rgba(37, 99, 235, 0.35)",this.highlightBox.style.display="none",this.highlightBox.style.transition="all 250ms ease",document.body.appendChild(this.highlightBox),document.body.appendChild(this.element)}setEnabled(t){this.active=t,t||this.hide()}show(t){if(this.active&&t){let e=this.element.querySelector("#agent-cursor-label");e.innerText=t,e.style.opacity="1"}}moveTo(t,e,s){if(!this.active)return;if(clearTimeout(this.timer),this.show(s),!this.isVisible){let i=Math.max(40,window.innerWidth-96),o=Math.max(40,window.innerHeight-96);this.element.style.transition="none",this.element.style.transform=`translate3d(${i}px, ${o}px, 0)`,this.element.style.display="block",this.element.style.opacity="1",this.isVisible=!0,this.currentX=i,this.currentY=o,this.element.getBoundingClientRect()}window.matchMedia("(prefers-reduced-motion: reduce)").matches||typeof process<"u"&&!1?(this.element.style.transition="none",this.element.style.transform=`translate3d(${t}px, ${e}px, 0)`,this.currentX=t,this.currentY=e):(this.element.style.transition="transform 1600ms cubic-bezier(0.22, 1, 0.36, 1), opacity 250ms ease",this.element.style.transform=`translate3d(${t}px, ${e}px, 0)`,this.currentX=t,this.currentY=e),this.scheduleHide()}async moveToElement(t,e){if(!this.active)return;clearTimeout(this.timer);let s=window.matchMedia("(prefers-reduced-motion: reduce)").matches||typeof process<"u"&&!1;t.scrollIntoView({behavior:"smooth",block:"center"}),s||await new Promise(i=>setTimeout(i,300));let n=t.getBoundingClientRect();this.highlight(t),this.moveTo(n.left+n.width/2,n.top+n.height/2,e),s?await new Promise(i=>setTimeout(i,0)):await new Promise(i=>setTimeout(i,1600))}highlight(t){if(!this.active)return;let e=t.getBoundingClientRect();this.highlightBox.style.display="block",this.highlightBox.style.left=`${e.left-4}px`,this.highlightBox.style.top=`${e.top-4}px`,this.highlightBox.style.width=`${e.width+8}px`,this.highlightBox.style.height=`${e.height+8}px`}clickRipple(){if(!this.active)return;let t=document.createElement("div");t.style.position="absolute",t.style.width="36px",t.style.height="36px",t.style.background="rgba(37, 99, 235, 0.5)",t.style.borderRadius="50%",t.style.left="-18px",t.style.top="-18px",t.style.transform="scale(0)",t.style.transition="transform 0.3s ease-out, opacity 0.3s ease-out",this.element.appendChild(t),t.getBoundingClientRect(),t.style.transform="scale(3)",t.style.opacity="0",setTimeout(()=>{t.remove()},300)}hide(){this.element.style.display="none",this.element.style.opacity="0",this.highlightBox.style.display="none";let t=this.element.querySelector("#agent-cursor-label");t&&(t.style.opacity="0"),this.isVisible=!1}scheduleHide(){clearTimeout(this.timer),this.timer=setTimeout(()=>{this.hide()},5e3)}};if(window.__WEBSITE_AGENT_MOUNTED__)console.warn("Website Agent already mounted.");else{window.__WEBSITE_AGENT_MOUNTED__=!0;class a{constructor(){this.sessionId=null;this.debounceTimer=null;this.config={};this.abortController=null;let e=document.currentScript;this.projectId=e?.getAttribute("data-project-id")||"default_project";let s=e?.src;this.apiBase=e?.getAttribute("data-api-base")||(s?new URL(s).origin:window.location.origin),this.sessionId=sessionStorage.getItem("agent_session_id"),this.cursor=new B,N(this.cursor),this.ui=new I(n=>this.handleSendMessage(n),n=>this.handleModeChange(n)),this.ui.onAdminSave=async n=>{this.config={...this.config,...n},R(this.config),this.cursor.setEnabled(this.config.animatedCursor!==!1);try{return(await fetch(`${this.apiBase}/api/v1/admin/overview`,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify(n)})).ok}catch(i){return console.error("Admin save failed",i),!1}},this.ui.onCrawl=async()=>{try{if((await fetch(`${this.apiBase}/api/v1/admin/crawl-jobs`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({url:window.location.href,projectId:this.projectId})})).ok){let o=await(await fetch(`${this.apiBase}/api/v1/admin/overview`)).json();window.__lastCrawlCount=o.sources?.length||0,window.__lastCrawlSources=o.sources||[]}}catch(n){console.error("Crawl request failed",n)}},this.setupObservers(),this.initSession()}setupObservers(){new MutationObserver(()=>{clearTimeout(this.debounceTimer),this.debounceTimer=setTimeout(()=>{},1e3)}).observe(document.body,{childList:!0,subtree:!0,attributes:!0});let s=()=>{q(),setTimeout(()=>this.resumePendingTask(),100)};window.addEventListener("popstate",s),window.addEventListener("hashchange",s);let n=history.pushState;history.pushState=function(...o){n.apply(this,o),s()};let i=history.replaceState;history.replaceState=function(...o){i.apply(this,o),s()}}async initSession(){try{let s=await(await fetch(`${this.apiBase}/api/v1/sessions`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({projectId:this.projectId,sessionId:this.sessionId})})).json();this.sessionId=s.sessionId,sessionStorage.setItem("agent_session_id",this.sessionId),s.config&&(this.config=s.config,this.ui.applyConfig(s.config),this.ui.populateAdmin(),R(s.config),this.cursor.setEnabled(s.config.animatedCursor!==!1)),sessionStorage.getItem("agent_panel_open")==="true"&&this.open(),JSON.parse(sessionStorage.getItem("agent_messages")||"[]").forEach(i=>this.ui.appendMessage(i.sender,i.text,i.type)),setTimeout(()=>this.resumePendingTask(),100)}catch(e){console.error("Agent init failed",e)}}persistMessage(e,s,n){let i=JSON.parse(sessionStorage.getItem("agent_messages")||"[]");i.push({sender:e,text:s,type:n}),sessionStorage.setItem("agent_messages",JSON.stringify(i))}open(){sessionStorage.setItem("agent_panel_open","true"),this.ui.togglePanel(!0)}close(){sessionStorage.setItem("agent_panel_open","false"),this.ui.togglePanel(!1),this.config.pauseOnClose!==!1&&this.cursor.hide()}setMode(e){this.ui.mode=e}setIdentityEpoch(e){sessionStorage.setItem("agent_identity_epoch",e.toString()),this.resetPrivateSession()}resetPrivateSession(){sessionStorage.removeItem("agent_session_id"),sessionStorage.removeItem("agent_messages"),sessionStorage.removeItem("agent_pending_task"),this.sessionId=null,this.ui.clearMessages(),this.initSession(),this.ui.appendMessage("System","Private session reset.","system")}getSnapshot(){return C()}sendMessage(e){this.open(),this.ui.appendMessage("You",e,"user"),this.persistMessage("You",e,"user"),this.handleSendMessage(e)}async handleModeChange(e){}async resumePendingTask(){let e=sessionStorage.getItem("agent_pending_task");if(e&&e!=="null"){let s=e;sessionStorage.removeItem("agent_pending_task"),await this.handleSendMessage(s,!0)}}async handleSendMessage(e,s=!1){this.sessionId||await this.initSession(),s||sessionStorage.setItem("agent_pending_task",e);try{let n=this.getSnapshot();this.abortController=new AbortController;let i=await fetch(`${this.apiBase}/api/v1/messages`,{method:"POST",headers:{"Content-Type":"application/json",Accept:"text/event-stream"},body:JSON.stringify({sessionId:this.sessionId,message:e,mode:this.ui.mode,snapshot:n}),signal:this.abortController.signal});if(!i.ok)throw new Error("API response not ok");if((i.headers.get("Content-Type")||"").includes("text/event-stream")&&i.body){let h=i.body.getReader(),r=new TextDecoder,l="",d="",p="",b=[];this.ui.showThinking();try{for(;;){let{value:y,done:c}=await h.read();if(c)break;l+=r.decode(y,{stream:!0});let f=l.split(`
`);l=f.pop()||"";let g="",u="";for(let x of f)if(x.startsWith("event: "))g=x.substring(7).trim();else if(x.startsWith("data: "))u=x.substring(6).trim();else if(x===""&&g&&u){let v=JSON.parse(u);this.ui.hideThinking(),g==="status"?this.ui.updateStatus(v.label):g==="text_delta"?(this.ui.clearStatus(),d||(d=crypto.randomUUID(),this.ui.startStreamingMessage(d)),p+=v.delta,this.ui.updateStreamingMessage(d,p,b)):g==="citation"?(b.push(v),d&&this.ui.updateStreamingMessage(d,p,b)):g==="action_proposal"?(this.ui.clearStatus(),await this.processAction(v,e)):g==="task_completion"&&(sessionStorage.removeItem("agent_pending_task"),this.ui.endStreamingMessage(d),d=""),g="",u=""}}}catch(y){if(y.name==="AbortError")this.ui.appendMessage("System","Stopped.","system");else throw y}finally{this.abortController=null,this.ui.clearStatus()}}else{let h=await i.json();await this.processEvents(h.events,e)}}catch(n){n.name!=="AbortError"&&this.ui.appendMessage("System","Failed to reach agent service.","system")}}stopGeneration(){this.abortController&&(this.abortController.abort(),this.abortController=null)}async processAction(e,s){this.config.requireConfirmation!==!1?e.requiresConfirmation=!0:e.type!=="submit_form"?e.requiresConfirmation=!1:e.requiresConfirmation=!0,this.ui.showActionProgress(e);let n=await z(e,async i=>await this.ui.requestConfirmation(i));this.ui.updateActionProgress(e.actionId,n.status),e.type==="navigate"&&sessionStorage.setItem("agent_pending_task",s)}async processEvents(e,s){if(!e||!e.length)return;let n=e.find(o=>o.type==="message"),i=e.filter(o=>o.type==="citation");if(n||i.length>0){let o="";if(i.length>0){let l=new Map;for(let p of i){let b=p.payload.url.replace(/\/$/,"");l.has(b)||l.set(b,p.payload)}o=`<div style="margin-top: 12px; padding-top: 12px; border-top: 1px solid #f1f5f9;">${Array.from(l.values()).map(p=>`<a href="${p.url}" target="_blank" rel="noopener noreferrer" style="display:inline-flex; align-items:center; gap:4px; margin-right:6px; margin-top:6px; padding:4px 10px; font-size:12px; background:#f1f5f9; color:#475569; border: 1px solid #e2e8f0; border-radius:16px; text-decoration:none;">\u{1F4C4} ${p.title}</a>`).join("")}</div>`}let r=`<div class="msg-body">${n?n.payload.text:""}</div>${o}`;this.ui.appendMessage("Agent",r,"agent"),this.persistMessage("Agent",r,"agent")}for(let o of e)o.type==="action_proposal"?await this.processAction(o.payload,s):o.type==="task_completion"&&sessionStorage.removeItem("agent_pending_task");e.some(o=>o.type==="action_proposal"&&o.payload.type==="navigate")||sessionStorage.removeItem("agent_pending_task")}}window.WebsiteAgent=new a}})();
