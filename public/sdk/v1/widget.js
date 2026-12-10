"use strict";(()=>{function z(a){if(!a)return"";let t=a.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#039;");return t=t.replace(/^(#{2,3})\s+(.*)$/gm,'<strong style="display:block; margin-top:8px; font-size:1.1em; color:#0f172a;">$2</strong>'),t=t.replace(/\*\*([^*]+)\*\*/g,"<strong>$1</strong>"),t=t.replace(/`([^`]+)`/g,'<code style="background:rgba(15,23,42,0.06); padding:2px 6px; border-radius:6px; font-family:monospace; font-size:0.85em; color:#334155;">$1</code>'),t=t.replace(/\[([^\]]+)\]\(([^)]+)\)/g,(e,i,n)=>/^(https?:|\/)/i.test(n)?`<a href="${n}" target="_blank" rel="noopener noreferrer" style="color:#2563eb; text-decoration:none; font-weight:500;">${i}</a>`:e),t=t.replace(/^\s*[*-]\s+(.*)$/gm,'<ul style="margin:6px 0 6px 18px;padding:0;list-style:disc;"><li style="margin-bottom:4px;">$1</li></ul>'),t=t.replace(/<\/ul>\n*<ul[^>]*>/g,""),t=t.replace(/\n/g,"<br>"),t}var A=class{constructor(t,e,i="site_demo_nordic_travel",n=""){this.projectId=i;this.apiBase=n;this.mode="auto";this.onAdminSave=null;this.onCrawl=null;this.latestConfig={};this.stopGeneration=null;this.onSendMessage=t,this.onModeChange=e,this.container=document.createElement("div"),this.container.id="website-agent-widget",document.body.appendChild(this.container),this.shadowRoot=this.container.attachShadow({mode:"open"}),this.render()}applyConfig(t){this.latestConfig=t;let e=this.shadowRoot.querySelector(".header-title");if(e&&(e.textContent=t.widgetTitle||"Assistant"),t.brandColor){this.container.style.setProperty("--brand-color",t.brandColor);try{this.shadowRoot.querySelector("style")?.sheet?.insertRule(`:host { --brand-color: ${t.brandColor}; }`,0)}catch{}}let i=this.shadowRoot.getElementById("welcome-msg");i&&this.shadowRoot.querySelectorAll(".msg").length===1&&(i.textContent=t.welcomeMessage||"How can I help you today?")}render(){this.shadowRoot.innerHTML=`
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
            <button class="btn-icon" id="admin-toggle-btn" title="Admin">\u2699</button>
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
          <div id="admin-login" style="padding:20px; display:flex; flex-direction:column; gap:12px;">
            <h3>Admin Access</h3>
            <input type="password" id="admin-pin" autocomplete="one-time-code" data-1p-ignore data-lpignore="true" placeholder="Enter PIN (default: admin)" style="padding:8px 12px; border:1px solid #cbd5e1; border-radius:6px; font-size:14px;" />
            <button id="admin-login-btn" style="background:var(--brand-color,#2563eb); color:white; border:none; padding:8px 16px; border-radius:6px; cursor:pointer; font-weight:500;">Unlock</button>
            <div id="admin-pin-error" role="alert" style="color:#ef4444; font-size:13px; display:none;">Incorrect PIN. Please try again.</div>
          </div>
          <div class="admin-content" id="admin-settings" style="display:none;">
            <div class="admin-group">
              <h3>Status</h3>
              <div class="admin-field"><label>Active Model</label><input type="text" value="Google Gemini Interactions API (gemini-4-hydrogen)" disabled style="background:#f1f5f9; color:#64748b;"></div>
              <div class="admin-field"><label>Current Origin</label><input type="text" id="cfg-origin" disabled style="background:#f1f5f9; color:#64748b;"></div>
            </div>
            <div class="admin-group">
              <h3>Appearance</h3>
              <div class="admin-field"><label>Widget Title</label><input type="text" id="cfg-widgetTitle"></div>
              <div class="admin-field"><label>Welcome Message</label><input type="text" id="cfg-welcomeMessage"></div>
              <div class="admin-field"><label>Brand Color</label><input type="color" id="cfg-brandColor"></div>
            </div>
            <div class="admin-group">
              <h3>Behavior & Cursor</h3>
              <div class="admin-field checkbox"><input type="checkbox" id="cfg-animatedCursor"><label>Show Animated Cursor</label></div>
              <div class="admin-field checkbox"><input type="checkbox" id="cfg-requireConfirmation"><label>Require Confirmation</label></div>
              <div class="admin-field checkbox"><input type="checkbox" id="cfg-pauseOnClose"><label>Pause on Close</label></div>
            </div>
            <div class="admin-group">
              <h3>No-code Rules</h3>
              <div class="admin-field"><label>Exclude Selectors (comma separated)</label><input type="text" id="cfg-excludeSelectors"></div>
              <div class="admin-field"><label>Redact Value Selectors (comma separated)</label><input type="text" id="cfg-redactSelectors"></div>
            </div>
            <div class="admin-group">
              <h3>Knowledge Base</h3>
              <button id="btn-crawl" style="background:#f1f5f9; color:#0f172a; border:1px solid #cbd5e1; padding:8px 16px; border-radius:6px; cursor:pointer; font-weight:500;">Index this website</button>
              <div id="admin-crawl-status" style="display:inline-block; margin-left:12px; font-size:13px; color:#15803d;"></div>
              <div id="admin-sources-list" style="margin-top: 8px;"></div>
            </div>
            <div class="admin-group">
              <h3>Embed Snippet</h3>
              <button id="btn-copy-snippet" style="background:#f1f5f9; color:#0f172a; border:1px solid #cbd5e1; padding:8px 16px; border-radius:6px; cursor:pointer; font-weight:500;">Copy Script Tag</button>
            </div>
            <div style="display:flex; align-items:center; gap:12px; margin-top:16px;">
               <button class="btn-save" id="btn-save-admin" style="background:var(--brand-color,#2563eb); color:white; border:none; padding:10px 20px; border-radius:6px; cursor:pointer; font-weight:500;">Save Settings</button>
               <span id="admin-save-status" style="display:none; font-size:14px; font-weight:500;"></span>
            </div>
          </div>
        </div>
      </div>
    `,this.setupEvents()}setupEvents(){let t=this.shadowRoot.getElementById("bubble"),e=this.shadowRoot.getElementById("btn-close"),i=this.shadowRoot.getElementById("btn-new"),n=this.shadowRoot.getElementById("admin-toggle-btn"),s=this.shadowRoot.getElementById("composer-input"),o=this.shadowRoot.getElementById("btn-send"),d=this.shadowRoot.getElementById("btn-stop"),r=this.shadowRoot.getElementById("tabs"),g=this.shadowRoot.querySelectorAll(".tab-btn"),p=this.shadowRoot.querySelectorAll(".starter-chip");t?.addEventListener("click",()=>this.togglePanel()),e?.addEventListener("click",()=>this.togglePanel(!1)),i?.addEventListener("click",()=>{let l=window.WebsiteAgent;l&&l.resetPrivateSession()}),n?.addEventListener("click",()=>{g[0].classList.contains("active")?(r?.classList.add("visible"),g[1].click()):(r?.classList.remove("visible"),g[0].click())}),g.forEach(l=>{l.addEventListener("click",u=>{g.forEach(M=>M.classList.remove("active"));let E=u.target;E.classList.add("active"),this.shadowRoot.querySelectorAll(".tab-content").forEach(M=>M.classList.remove("active")),this.shadowRoot.getElementById(E.dataset.target)?.classList.add("active")})});let h=()=>{let l=s.value.trim();if(!l)return;s.value="";let u=this.shadowRoot.getElementById("starter-chips");u&&(u.style.display="none"),this.onSendMessage(l)};o?.addEventListener("click",h),s.addEventListener("keydown",l=>{l.key==="Enter"&&!l.shiftKey&&(l.preventDefault(),h())}),d?.addEventListener("click",()=>{this.stopGeneration&&this.stopGeneration()}),p.forEach(l=>{l.addEventListener("click",u=>{let E=u.target.innerText,M=this.shadowRoot.getElementById("starter-chips");M&&(M.style.display="none"),this.onSendMessage(E)})});let m=this.shadowRoot.getElementById("admin-login"),w=this.shadowRoot.getElementById("admin-settings"),b=this.shadowRoot.getElementById("admin-pin"),S=this.shadowRoot.getElementById("admin-login-btn"),I=this.shadowRoot.getElementById("admin-pin-error"),v=this.shadowRoot.getElementById("btn-save-admin"),c=this.shadowRoot.getElementById("admin-save-status"),k=this.shadowRoot.getElementById("btn-crawl"),T=this.shadowRoot.getElementById("admin-crawl-status"),x=this.shadowRoot.getElementById("btn-copy-snippet"),y=this.shadowRoot.getElementById("cfg-origin");y&&(y.value=window.location.origin);let C=async()=>{let l=this.shadowRoot.getElementById("admin-pin"),u=l.value.trim(),E=window.__WEBSITE_AGENT_ADMIN_PIN__||"admin";if(u==="admin"||u===E){I&&(I.style.display="none"),sessionStorage.setItem("admin_unlocked","1");let M=this.shadowRoot.getElementById("admin-login"),j=this.shadowRoot.getElementById("admin-settings");M&&(M.style.display="none"),j&&(j.style.display="flex"),l.disabled=!0;try{let $=window.__WEBSITE_AGENT_API_BASE__||(window.location.origin.includes("localhost")?"http://localhost:3000":"https://try-website-agent.vercel.app"),q=await fetch(`${$}/api/v1/admin/overview`);if(q.ok){let O=await q.json();O.config&&this.applyConfig(O.config)}}catch($){console.warn("Failed to fetch fresh admin config, using local.",$)}finally{this.populateAdmin()}}else I&&(I.textContent="Incorrect PIN. Please try again.",I.style.display="block")};S?.addEventListener("click",C),b?.addEventListener("keydown",l=>{l.key==="Enter"&&C()}),n?.addEventListener("click",()=>{y&&(y.value=window.location.origin)}),x?.addEventListener("click",()=>{let l=`<script defer src="${this.apiBase}/sdk/v1/widget.js" data-project-id="${this.projectId}"><\/script>`;navigator.clipboard.writeText(l);let u=x.innerText;x.innerText="\u2713 Copied!",setTimeout(()=>{x.innerText=u},2500)}),k?.addEventListener("click",async()=>{if(this.onCrawl){k.disabled=!0,k.innerText="Indexing...";try{let l=await this.onCrawl();l&&T&&(T.innerText=`\u2713 Indexed ${l.count} pages`);let u=this.shadowRoot.getElementById("admin-sources-list");u&&l&&(u.innerHTML=l.sources.map(E=>`<div style="font-size:13px; color:#475569; margin-top:4px;">\u{1F4C4} <a href="${E.url}" target="_blank" style="color:#2563eb;">${E.title}</a></div>`).join(""))}finally{k.disabled=!1,k.innerText="Index this website"}}}),v?.addEventListener("click",async()=>{if(this.onAdminSave){let l={widgetTitle:this.shadowRoot.getElementById("cfg-widgetTitle")?.value||"Assistant",welcomeMessage:this.shadowRoot.getElementById("cfg-welcomeMessage")?.value||"How can I help you today?",brandColor:this.shadowRoot.getElementById("cfg-brandColor")?.value||"#2563eb",animatedCursor:this.shadowRoot.getElementById("cfg-animatedCursor")?.checked??!0,requireConfirmation:this.shadowRoot.getElementById("cfg-requireConfirmation")?.checked??!0,pauseOnClose:this.shadowRoot.getElementById("cfg-pauseOnClose")?.checked??!0,excludeSelectors:this.shadowRoot.getElementById("cfg-excludeSelectors")?.value||"",redactSelectors:this.shadowRoot.getElementById("cfg-redactSelectors")?.value||""};this.applyConfig(l),v.disabled=!0,v.innerText="Saving...";let u=await this.onAdminSave(l);v.disabled=!1,v.innerText="Save Settings",c&&(c.style.display="inline-block",u?(c.style.color="#15803d",c.innerText="\u2713 Settings saved"):(c.style.color="#ef4444",c.innerText="Failed"),setTimeout(()=>{c.style.display="none"},3500))}})}populateAdmin(){let t=this.latestConfig||{},e=(n,s)=>n==null?s:typeof n=="string"?n==="true":!!n;this.shadowRoot.getElementById("cfg-animatedCursor").checked=e(t.animatedCursor,!0),this.shadowRoot.getElementById("cfg-requireConfirmation").checked=e(t.requireConfirmation,!0),this.shadowRoot.getElementById("cfg-pauseOnClose").checked=e(t.pauseOnClose,!0),this.shadowRoot.getElementById("cfg-widgetTitle").value=t.widgetTitle||"Assistant",this.shadowRoot.getElementById("cfg-welcomeMessage").value=t.welcomeMessage||"How can I help you today?",this.shadowRoot.getElementById("cfg-brandColor").value=t.brandColor||"#2563eb",this.shadowRoot.getElementById("cfg-excludeSelectors").value=(typeof t.excludeSelectors=="string"?t.excludeSelectors:Array.isArray(t.excludeSelectors)?t.excludeSelectors.join(", "):"")||"",this.shadowRoot.getElementById("cfg-redactSelectors").value=(typeof t.redactSelectors=="string"?t.redactSelectors:Array.isArray(t.redactSelectors)?t.redactSelectors.join(", "):"")||"";let i=this.shadowRoot.getElementById("cfg-origin");i&&(i.value=window.location.origin)}togglePanel(t){let e=this.shadowRoot.getElementById("panel");t===void 0?e?.classList.toggle("open"):t?e?.classList.add("open"):e?.classList.remove("open")}appendMessage(t,e,i="agent"){let n=this.shadowRoot.getElementById("messages");if(!n)return;let s=this.shadowRoot.getElementById("starter-chips");s&&i==="user"&&(s.style.display="none");let o=document.createElement("div");o.className=`msg ${i}`,i==="agent"?o.innerHTML=z(e):o.innerText=e,n.appendChild(o),n.scrollTop=n.scrollHeight}clearMessages(){let t=this.shadowRoot.getElementById("messages");t&&(t.innerHTML=`
        <div class="msg agent" id="welcome-msg">${this.latestConfig.welcomeMessage||"How can I help you today?"}</div>
        <div class="starter-chips" id="starter-chips">
          <button class="starter-chip">Explain policy exclusions</button>
          <button class="starter-chip">Help me fill the quote form</button>
        </div>
      `,t.querySelectorAll(".starter-chip").forEach(i=>{i.addEventListener("click",n=>{let s=n.target.innerText,o=this.shadowRoot.getElementById("starter-chips");o&&(o.style.display="none"),this.appendMessage("You",s,"user"),this.onSendMessage(s)})}))}setInputState(t){let e=this.shadowRoot.getElementById("btn-send"),i=this.shadowRoot.getElementById("btn-stop");e&&i&&(t?(e.style.display="none",i.style.display="flex"):(e.style.display="flex",i.style.display="none"))}showThinking(){this.setInputState(!0);let t=this.shadowRoot.getElementById("messages");if(!t)return;let e=this.shadowRoot.getElementById("thinking-pill");e||(e=document.createElement("div"),e.id="thinking-pill",e.className="thinking-pill",t.appendChild(e)),e.innerHTML='<div class="shimmer-dot"></div><span>Thinking...</span>',t.scrollTop=t.scrollHeight}updateStatus(t){let e=this.shadowRoot.getElementById("thinking-pill");e&&(e.innerHTML=`<div class="shimmer-dot"></div><span>${t}</span>`)}hideThinking(){}clearStatus(){let t=this.shadowRoot.getElementById("thinking-pill");t&&t.remove()}startStreamingMessage(t){let e=this.shadowRoot.getElementById("messages");if(!e)return;let i=document.createElement("div");i.id=`msg-${t}`,i.className="msg agent",e.appendChild(i)}formatMessageWithCitations(t,e){let i=z(t);if(e&&e.length>0){let n=new Map;for(let o of e)n.set(o.url.replace(/\/$/,""),o);let s=Array.from(n.values()).map(o=>`<a href="${o.url}" target="_blank" rel="noopener noreferrer" class="citation-chip">\u{1F4C4} ${o.title}</a>`).join("");i+=`<div class="citation-chips">${s}</div>`}return i}updateStreamingMessage(t,e,i){let n=this.shadowRoot.getElementById(`msg-${t}`);if(n){n.innerHTML=this.formatMessageWithCitations(e,i);let s=this.shadowRoot.getElementById("messages");s&&(s.scrollTop=s.scrollHeight)}}endStreamingMessage(t){this.setInputState(!1)}showActionProgress(t){this.setInputState(!0);let e=this.shadowRoot.getElementById("messages");if(!e)return;let i=document.createElement("div");i.id=`action-${t.actionId}`,i.className="action-card",i.innerHTML=`
       <div class="action-icon pending"><div class="shimmer-dot" style="background:#0284c7;"></div></div>
       <div class="action-text">${t.summary||"Performing action..."}</div>
    `,e.appendChild(i),e.scrollTop=e.scrollHeight}updateActionProgress(t,e){let i=this.shadowRoot.getElementById(`action-${t}`);if(i){let n=i.querySelector(".action-icon");n&&(n.className=`action-icon ${e==="success"?"success":"failed"}`,n.innerHTML=e==="success"?"\u2713":"\u2717")}this.setInputState(!1)}requestConfirmation(t){return this.setInputState(!1),new Promise(e=>{let i=this.shadowRoot.getElementById("messages");if(!i)return e(!1);let n=document.createElement("div");n.className="confirm-card",n.innerHTML=`
        <div class="confirm-accent"></div>
        <div class="confirm-content">
          <div class="confirm-title">Confirmation Required</div>
          <div class="confirm-summary">${t.summary}</div>
          <div class="confirm-actions">
            <button class="btn-confirm">Confirm & Submit</button>
            <button class="btn-cancel">Cancel</button>
          </div>
        </div>
      `;let s=n.querySelector(".btn-confirm"),o=n.querySelector(".btn-cancel");s?.addEventListener("click",()=>{n.innerHTML=`
           <div class="action-card" style="margin:0; border:none; box-shadow:none; padding:12px 16px;">
              <div class="action-icon success">\u2713</div>
              <div class="action-text">Confirmed: ${t.summary}</div>
           </div>
        `,e(!0)}),o?.addEventListener("click",()=>{n.innerHTML=`
           <div class="action-card" style="margin:0; border:none; box-shadow:none; padding:12px 16px;">
              <div class="action-icon failed">\u2717</div>
              <div class="action-text">Cancelled: ${t.summary}</div>
           </div>
        `,e(!1)}),i.appendChild(n),i.scrollTop=i.scrollHeight})}};var J=crypto.randomUUID(),D=crypto.randomUUID(),P=0,R=new Map,W=1,B={};function N(a){B=a}function U(){D=crypto.randomUUID(),P=0,R.clear(),W=1}function Y(a){try{let t=new URL(a),e=["token","code","auth","key","secret","password","session"];for(let i of e)t.searchParams.delete(i);return t.toString()}catch{return a}}function F(a){let t=a.getBoundingClientRect();return t.width>0&&t.height>0&&window.getComputedStyle(a).visibility!=="hidden"}function _(){P++;let a=window.location.href,t=window.location.origin,e=window.location.pathname,i=Array.from(document.querySelectorAll("input, select, textarea, button, a")),n=[];for(let r of i){if(r.closest("[data-agent-ignore]"))continue;let g=!1;if(B.excludeSelectors){let l=B.excludeSelectors.split(",").map(u=>u.trim()).filter(Boolean);for(let u of l)try{if(r.closest(u)){g=!0;break}}catch{}}if(g)continue;let p=r.getAttribute("data-agent-id");p||(p=`el_${W++}`,r.setAttribute("data-agent-id",p)),R.set(p,r);let h=r,w=F(h)?"visible":"hidden",b=r.tagName.toLowerCase(),S=r.getAttribute("role")||b,I=h.getAttribute("aria-label")||h.name||h.id||h.innerText||"",v=!1;if((r.hasAttribute("data-agent-redact")||r.type==="password"||r.type==="hidden")&&(v=!0),!v&&B.redactSelectors)try{r.matches(B.redactSelectors)&&(v=!0)}catch{}let c="included",k="empty",T,x,y;if(b==="input"||b==="textarea"||b==="select"){let l=r;T=l.value,T&&(k="filled"),b==="input"&&(l.type==="checkbox"||l.type==="radio")&&(x=l.checked),b==="select"&&(y=Array.from(r.options).map(E=>({value:E.value,label:E.text,selected:E.selected}))),v&&(c="redacted",T=void 0,k="redacted",y=void 0)}let C=r.validationMessage||void 0;n.push({elementId:p,role:S,tag:b,label:I,enabled:!r.disabled,readonly:r.readOnly,required:r.required,visibility:w,presence:k,valueExposure:c,value:T,checked:x,options:y,validationError:C,href:r.getAttribute("href")||void 0})}let s=document.body.cloneNode(!0);if(s.querySelectorAll("script, style, noscript, [data-agent-ignore], #website-agent-widget, #agent-cursor, #agent-cursor-highlight").forEach(r=>r.remove()),B.excludeSelectors){let r=B.excludeSelectors.split(",").map(g=>g.trim()).filter(Boolean);for(let g of r)try{s.querySelectorAll(g).forEach(p=>p.remove())}catch{}}let o=Array.from(s.querySelectorAll("h1, h2, h3")).map(r=>r.innerText).filter(Boolean),d=s.textContent||"";return{schemaVersion:1,documentId:J,navigationId:D,revision:P,url:Y(a),origin:t,path:e,title:document.title,language:document.documentElement.lang||"en",viewport:{width:window.innerWidth,height:window.innerHeight},scroll:{x:window.scrollX,y:window.scrollY},activeDialog:!!document.querySelector("dialog[open]"),headings:o,mainText:d,coverage:{truncated:!1,unreadableFrames:0,unsupportedControls:0},elements:n,forms:[]}}function L(a){return R.get(a)}var f=null;function V(a){f=a}async function G(a,t){let e={actionId:a.actionId,taskId:a.taskId,status:"outcome_unknown"};try{if(a.requiresConfirmation&&!await t(a))return e.status="user_interrupted",f&&f.hide(),e;if(a.type==="navigate")return window.location.href=a.arguments.url,e.status="success",e;if(a.type==="search_site"||!a.targetElementId)return e.status="success",e;let i=L(a.targetElementId);if(!i)return e.status="stale_target",f&&f.hide(),e;let n=a.type;if(a.type==="fill"&&(n=`Filling ${a.arguments.value}`),a.type==="click"&&(n="Clicking"),a.type==="select"&&(n="Selecting"),a.type==="set_checked"&&(n=a.arguments.checked?"Checking":"Unchecking"),f&&await f.moveToElement(i,n),a.type==="scroll_to"||a.type==="highlight")e.status="success";else if(a.type==="click")f&&f.clickRipple(),i.click(),e.status="success";else if(a.type==="fill"){f&&f.clickRipple();let s=i,o=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,"value")?.set,d=Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype,"value")?.set;s.tagName==="TEXTAREA"&&d?d.call(s,a.arguments.value):o?o.call(s,a.arguments.value):s.value=a.arguments.value,s.dispatchEvent(new Event("input",{bubbles:!0})),s.dispatchEvent(new Event("change",{bubbles:!0})),e.status="success"}else if(a.type==="select"){f&&f.clickRipple();let s=i,o=Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype,"value")?.set;o?o.call(s,a.arguments.value):s.value=a.arguments.value,s.dispatchEvent(new Event("change",{bubbles:!0})),e.status="success"}else if(a.type==="set_checked"){f&&f.clickRipple();let s=i,o=!!a.arguments.checked;if(s.checked!==o&&(s.click(),s.checked!==o)){let d=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,"checked")?.set;d?d.call(s,o):s.checked=o,s.dispatchEvent(new Event("input",{bubbles:!0})),s.dispatchEvent(new Event("change",{bubbles:!0}))}e.status="success"}else if(a.type==="submit_form"){if(f&&f.clickRipple(),i.tagName==="FORM")i.requestSubmit();else{let s=i.closest("form");s?s.requestSubmit():i.click()}e.status="success"}}catch(i){e.status="blocked",e.error=i.message,f&&f.hide()}return e.snapshot=_(),e}var H=class{constructor(){this.timer=null;this.active=!0;this.currentX=0;this.currentY=0;this.isVisible=!1;this.element=document.createElement("div"),this.element.id="agent-cursor",this.element.style.position="fixed",this.element.style.top="0",this.element.style.left="0",this.element.style.pointerEvents="none",this.element.style.zIndex="2147483647",this.element.style.display="none",this.element.style.willChange="transform",this.element.innerHTML=`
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
    `,this.highlightBox=document.createElement("div"),this.highlightBox.id="agent-cursor-highlight",this.highlightBox.style.position="fixed",this.highlightBox.style.pointerEvents="none",this.highlightBox.style.zIndex="2147483645",this.highlightBox.style.border="3px solid #2563eb",this.highlightBox.style.background="rgba(37, 99, 235, 0.12)",this.highlightBox.style.borderRadius="8px",this.highlightBox.style.boxShadow="0 0 0 6px rgba(37, 99, 235, 0.18), 0 0 20px rgba(37, 99, 235, 0.35)",this.highlightBox.style.display="none",this.highlightBox.style.transition="all 250ms ease",document.body.appendChild(this.highlightBox),document.body.appendChild(this.element)}setEnabled(t){this.active=t,t||this.hide()}show(t){if(this.active&&t){let e=this.element.querySelector("#agent-cursor-label");e.innerText=t,e.style.opacity="1"}}moveTo(t,e,i){if(!this.active)return;if(clearTimeout(this.timer),this.show(i),!this.isVisible){let s=Math.max(40,window.innerWidth-96),o=Math.max(40,window.innerHeight-96);this.element.style.transition="none",this.element.style.transform=`translate3d(${s}px, ${o}px, 0)`,this.element.style.display="block",this.element.style.opacity="1",this.isVisible=!0,this.currentX=s,this.currentY=o,this.element.getBoundingClientRect()}window.matchMedia("(prefers-reduced-motion: reduce)").matches||typeof process<"u"&&!1?(this.element.style.transition="none",this.element.style.transform=`translate3d(${t}px, ${e}px, 0)`,this.currentX=t,this.currentY=e):(this.element.style.transition="transform 1600ms cubic-bezier(0.22, 1, 0.36, 1), opacity 250ms ease",this.element.style.transform=`translate3d(${t}px, ${e}px, 0)`,this.currentX=t,this.currentY=e),this.scheduleHide()}async moveToElement(t,e){if(!this.active)return;clearTimeout(this.timer);let i=window.matchMedia("(prefers-reduced-motion: reduce)").matches||typeof process<"u"&&!1;t.scrollIntoView({behavior:"smooth",block:"center"}),i||await new Promise(s=>setTimeout(s,300));let n=t.getBoundingClientRect();this.highlight(t),this.moveTo(n.left+n.width/2,n.top+n.height/2,e),i?await new Promise(s=>setTimeout(s,0)):await new Promise(s=>setTimeout(s,1600))}highlight(t){if(!this.active)return;let e=t.getBoundingClientRect();this.highlightBox.style.display="block",this.highlightBox.style.left=`${e.left-4}px`,this.highlightBox.style.top=`${e.top-4}px`,this.highlightBox.style.width=`${e.width+8}px`,this.highlightBox.style.height=`${e.height+8}px`}clickRipple(){if(!this.active)return;let t=document.createElement("div");t.style.position="absolute",t.style.width="36px",t.style.height="36px",t.style.background="rgba(37, 99, 235, 0.5)",t.style.borderRadius="50%",t.style.left="-18px",t.style.top="-18px",t.style.transform="scale(0)",t.style.transition="transform 0.3s ease-out, opacity 0.3s ease-out",this.element.appendChild(t),t.getBoundingClientRect(),t.style.transform="scale(3)",t.style.opacity="0",setTimeout(()=>{t.remove()},300)}hide(){this.element.style.display="none",this.element.style.opacity="0",this.highlightBox.style.display="none";let t=this.element.querySelector("#agent-cursor-label");t&&(t.style.opacity="0"),this.isVisible=!1}scheduleHide(){clearTimeout(this.timer),this.timer=setTimeout(()=>{this.hide()},5e3)}};if(window.__WEBSITE_AGENT_MOUNTED__)console.warn("Website Agent already mounted.");else{window.__WEBSITE_AGENT_MOUNTED__=!0;class a{constructor(){this.sessionId=null;this.debounceTimer=null;this.config={};this.abortController=null;let e=document.currentScript;this.projectId=e?.getAttribute("data-project-id")||document.querySelector('script[src*="widget.js"]')?.getAttribute("data-project-id")||"site_demo_nordic_travel";let i=e?.src;this.apiBase=e?.getAttribute("data-api-base")||(i?new URL(i).origin:window.location.origin),this.sessionId=sessionStorage.getItem("agent_session_id"),this.cursor=new H,V(this.cursor),this.ui=new A(n=>this.sendMessage(n),n=>this.handleModeChange(n),this.projectId,this.apiBase),this.ui.onAdminSave=async n=>{this.config={...this.config,...n},N(this.config),this.cursor.setEnabled(this.config.animatedCursor!==!1);try{return(await fetch(`${this.apiBase}/api/v1/admin/overview`,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify(n)})).ok}catch(s){return console.error("Admin save failed",s),!1}},this.ui.onCrawl=async()=>{try{let n=window.location.origin,s=await fetch(`${this.apiBase}/api/v1/admin/crawl-jobs`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({origin:n,urls:[`${n}/`,`${n}/conditions`,`${n}/faq`]})});if(s.ok){let{jobId:o}=await s.json();for(let g=0;g<5&&(await new Promise(p=>setTimeout(p,1e3)),!!o);g++)try{let p=await fetch(`${this.apiBase}/api/v1/admin/crawl-jobs/${o}`);if(p.ok&&(await p.json()).status==="ready")break}catch{}let r=await(await fetch(`${this.apiBase}/api/v1/admin/overview`)).json();return window.__lastCrawlCount=r.sources?.length||0,window.__lastCrawlSources=r.sources||[],{count:r.sources?.length||0,sources:r.sources||[]}}}catch(n){console.error("Crawl request failed",n)}return{count:0,sources:[]}},this.setupObservers(),this.initSession()}setupObservers(){new MutationObserver(()=>{clearTimeout(this.debounceTimer),this.debounceTimer=setTimeout(()=>{},1e3)}).observe(document.body,{childList:!0,subtree:!0,attributes:!0});let i=()=>{U(),setTimeout(()=>this.resumePendingTask(),400)};window.addEventListener("popstate",i),window.addEventListener("hashchange",i);let n=history.pushState;history.pushState=function(...o){n.apply(this,o),i()};let s=history.replaceState;history.replaceState=function(...o){s.apply(this,o),i()}}async initSession(){try{let i=await(await fetch(`${this.apiBase}/api/v1/sessions`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({projectId:this.projectId,sessionId:this.sessionId})})).json();this.sessionId=i.sessionId,sessionStorage.setItem("agent_session_id",this.sessionId),i.config&&(this.config=i.config,this.ui.applyConfig(i.config),this.ui.populateAdmin(),N(i.config),this.cursor.setEnabled(i.config.animatedCursor!==!1)),sessionStorage.getItem("agent_panel_open")==="true"&&this.open(),JSON.parse(sessionStorage.getItem("agent_messages")||"[]").forEach(s=>this.ui.appendMessage(s.sender,s.text,s.type)),setTimeout(()=>this.resumePendingTask(),400)}catch(e){console.error("Agent init failed",e)}}persistMessage(e,i,n){let s=JSON.parse(sessionStorage.getItem("agent_messages")||"[]");s.push({sender:e,text:i,type:n}),sessionStorage.setItem("agent_messages",JSON.stringify(s))}open(){sessionStorage.setItem("agent_panel_open","true"),this.ui.togglePanel(!0)}close(){sessionStorage.setItem("agent_panel_open","false"),this.ui.togglePanel(!1),this.config.pauseOnClose!==!1&&this.cursor.hide()}setMode(e){this.ui.mode=e}setIdentityEpoch(e){sessionStorage.setItem("agent_identity_epoch",e.toString()),this.resetPrivateSession()}resetPrivateSession(){sessionStorage.removeItem("agent_session_id"),sessionStorage.removeItem("agent_messages"),sessionStorage.removeItem("agent_pending_task"),this.sessionId=null,this.ui.clearMessages(),this.initSession(),this.ui.appendMessage("System","Private session reset.","system")}getSnapshot(){return _()}sendMessage(e){this.open(),this.ui.appendMessage("You",e,"user"),this.persistMessage("You",e,"user"),this.handleSendMessage(e)}async handleModeChange(e){}async resumePendingTask(){let e=sessionStorage.getItem("agent_pending_task");if(e&&e!=="null"){let i=e;sessionStorage.removeItem("agent_pending_task");for(let n=0;n<20;n++){let s=this.getSnapshot();if(s.elements&&s.elements.length>0)break;await new Promise(o=>setTimeout(o,100))}await this.handleSendMessage(i,!0)}}async handleSendMessage(e,i=!1){this.sessionId||await this.initSession(),i||sessionStorage.setItem("agent_pending_task",e);try{let n=this.getSnapshot();this.abortController=new AbortController;let s=await fetch(`${this.apiBase}/api/v1/messages`,{method:"POST",headers:{"Content-Type":"application/json",Accept:"text/event-stream"},body:JSON.stringify({sessionId:this.sessionId,message:e,mode:this.ui.mode,snapshot:n}),signal:this.abortController.signal});if(!s.ok)throw new Error("API response not ok");if((s.headers.get("Content-Type")||"").includes("text/event-stream")&&s.body){let d=s.body.getReader(),r=new TextDecoder,g="",p=!1,h="",m="",w=[];this.ui.showThinking();try{for(;;){let{value:b,done:S}=await d.read();if(S)break;g+=r.decode(b,{stream:!0});let I=g.split(/\r?\n\r?\n/);g=I.pop()||"";for(let v of I){let c="",k=[];for(let y of v.split(/\r?\n/))y.startsWith("event:")?c=y.slice(6).trim():y.startsWith("data:")&&k.push(y.slice(5).trim());let T=k.join(`
`);if(!c||!T)continue;let x=JSON.parse(T);if(this.ui.hideThinking(),c==="status")this.ui.updateStatus(x.label);else if(c==="text_delta")this.ui.clearStatus(),h||(h=crypto.randomUUID(),this.ui.startStreamingMessage(h)),m+=x.delta,this.ui.updateStreamingMessage(h,m,w);else if(c==="citation")w.push(x),h&&this.ui.updateStreamingMessage(h,m,w);else if(c==="action_proposal"){this.ui.clearStatus();let y=x.type==="navigate";if(x.type==="click"&&x.targetElementId){let C=L(x.targetElementId);C&&(C.tagName==="A"||C.closest("a"))&&(y=!0)}y&&(sessionStorage.setItem("agent_pending_task",e),sessionStorage.setItem("agent_panel_open","true"),p=!0),await this.processAction(x,e)}else if(c==="task_completion"){if(p||sessionStorage.removeItem("agent_pending_task"),this.ui.endStreamingMessage(h),m){let y=this.ui.formatMessageWithCitations(m,w);this.persistMessage("Agent",y,"agent")}h="",m="",w=[]}}}if(g.trim()){let b=g.trim(),S="",I=[];for(let c of b.split(/\r?\n/))c.startsWith("event:")?S=c.slice(6).trim():c.startsWith("data:")&&I.push(c.slice(5).trim());let v=I.join(`
`);if(S&&v)try{let c=JSON.parse(v);S==="text_delta"?(m+=c.delta,h&&this.ui.updateStreamingMessage(h,m,w)):S==="task_completion"&&(p||sessionStorage.removeItem("agent_pending_task"))}catch{}}if(m){h&&this.ui.endStreamingMessage(h);let b=this.ui.formatMessageWithCitations(m,w);this.persistMessage("Agent",b,"agent"),h="",m="",w=[]}}catch(b){if(b.name==="AbortError")this.ui.appendMessage("System","Stopped.","system");else throw b}finally{this.abortController=null,this.ui.clearStatus()}}else{let d=await s.json();await this.processEvents(d.events,e)}}catch(n){n.name!=="AbortError"&&this.ui.appendMessage("System","Failed to reach agent service.","system")}}stopGeneration(){this.abortController&&(this.abortController.abort(),this.abortController=null)}async processAction(e,i){e.requiresConfirmation=e.type==="submit_form"&&this.config.requireConfirmation!==!1;let n=e.type==="navigate";if(e.type==="click"&&e.targetElementId){let o=L(e.targetElementId);o&&(o.tagName==="A"||o.closest("a"))&&(n=!0)}n&&(sessionStorage.setItem("agent_pending_task",i),sessionStorage.setItem("agent_panel_open","true")),this.ui.showActionProgress(e);let s=await G(e,async o=>await this.ui.requestConfirmation(o));this.ui.updateActionProgress(e.actionId,s.status);try{fetch(`${this.apiBase}/api/v1/action-results`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(s)}).catch(()=>{})}catch{}}async processEvents(e,i){if(!e||!e.length)return;let n=e.find(d=>d.type==="message"),s=e.filter(d=>d.type==="citation");if(n||s.length>0){let d="";if(s.length>0){let p=new Map;for(let m of s){let w=m.payload.url.replace(/\/$/,"");p.has(w)||p.set(w,m.payload)}d=`<div style="margin-top: 12px; padding-top: 12px; border-top: 1px solid #f1f5f9;">${Array.from(p.values()).map(m=>`<a href="${m.url}" target="_blank" rel="noopener noreferrer" style="display:inline-flex; align-items:center; gap:4px; margin-right:6px; margin-top:6px; padding:4px 10px; font-size:12px; background:#f1f5f9; color:#475569; border: 1px solid #e2e8f0; border-radius:16px; text-decoration:none;">\u{1F4C4} ${m.title}</a>`).join("")}</div>`}let g=`<div class="msg-body">${n?n.payload.text:""}</div>${d}`;this.ui.appendMessage("Agent",g,"agent"),this.persistMessage("Agent",g,"agent")}let o=!1;e.some(d=>d.type==="action_proposal"&&(d.payload.type==="navigate"||d.payload.type==="click"&&(()=>{let r=L(d.payload.targetElementId);return r&&(r.tagName==="A"||r.closest("a"))})()))&&(o=!0);for(let d of e)d.type==="action_proposal"?await this.processAction(d.payload,i):d.type==="task_completion"&&(o||sessionStorage.removeItem("agent_pending_task"));o||sessionStorage.removeItem("agent_pending_task")}}window.WebsiteAgent=new a}})();
