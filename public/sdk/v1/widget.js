"use strict";(()=>{(function(){if(window.WebsiteAgent)return;let s=document.currentScript?.getAttribute("data-project-id");class o{constructor(){this.container=document.createElement("div"),this.container.id="website-agent-widget",document.body.appendChild(this.container),this.shadowRoot=this.container.attachShadow({mode:"closed"}),this.render(),console.log("WebsiteAgent initialized for project:",s)}render(){this.shadowRoot.innerHTML=`
        <style>
          #bubble {
            position: fixed;
            bottom: 20px;
            right: 20px;
            width: 60px;
            height: 60px;
            border-radius: 30px;
            background: #2563eb;
            color: white;
            display: flex;
            align-items: center;
            justify-content: center;
            cursor: pointer;
            box-shadow: 0 4px 6px rgba(0,0,0,0.1);
            z-index: 999999;
          }
          #panel {
            display: none;
            position: fixed;
            bottom: 90px;
            right: 20px;
            width: 350px;
            height: 500px;
            background: white;
            border-radius: 12px;
            box-shadow: 0 4px 12px rgba(0,0,0,0.15);
            z-index: 999999;
            flex-direction: column;
            border: 1px solid #e5e7eb;
          }
          #panel.open {
            display: flex;
          }
          .header {
            padding: 16px;
            background: #f8fafc;
            border-bottom: 1px solid #e5e7eb;
            border-top-left-radius: 12px;
            border-top-right-radius: 12px;
            display: flex;
            justify-content: space-between;
          }
          .messages {
            flex: 1;
            overflow-y: auto;
            padding: 16px;
          }
          .input-area {
            padding: 16px;
            border-top: 1px solid #e5e7eb;
            display: flex;
            gap: 8px;
          }
          input {
            flex: 1;
            padding: 8px;
            border: 1px solid #cbd5e1;
            border-radius: 4px;
          }
          button {
            padding: 8px 16px;
            background: #2563eb;
            color: white;
            border: none;
            border-radius: 4px;
            cursor: pointer;
          }
        </style>
        <div id="panel">
          <div class="header">
            <strong>Website Agent</strong>
            <button id="close-btn">X</button>
          </div>
          <div class="messages" id="messages"></div>
          <div class="input-area">
            <input id="chat-input" type="text" placeholder="Ask or ask to do..." />
            <button id="send-btn">Send</button>
          </div>
        </div>
        <div id="bubble">Chat</div>
      `,this.shadowRoot.getElementById("bubble")?.addEventListener("click",()=>{this.shadowRoot.getElementById("panel")?.classList.toggle("open")}),this.shadowRoot.getElementById("close-btn")?.addEventListener("click",()=>{this.shadowRoot.getElementById("panel")?.classList.remove("open")}),this.shadowRoot.getElementById("send-btn")?.addEventListener("click",()=>this.sendMessage()),this.shadowRoot.getElementById("chat-input")?.addEventListener("keypress",e=>{e.key==="Enter"&&this.sendMessage()})}collectContext(){let n=Array.from(document.querySelectorAll("input, select, textarea")).map(t=>{if(t.hasAttribute("data-agent-ignore"))return null;let i=t.value;return(t.hasAttribute("data-agent-redact")||t.getAttribute("type")==="password")&&(i="[REDACTED]"),{id:t.id,name:t.getAttribute("name"),type:t.getAttribute("type"),value:i,enabled:!t.disabled}}).filter(Boolean);return{url:window.location.href,title:document.title,fields:n,text:document.body.innerText.slice(0,1e3)}}async sendMessage(){let e=this.shadowRoot.getElementById("chat-input"),n=e.value.trim();if(n){this.appendMessage("You",n),e.value="";try{let i=await(await fetch("/api/v1/messages",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({message:n,context:this.collectContext()})})).json();this.appendMessage("Agent",i.reply),i.action&&this.executeAction(i.action)}catch{this.appendMessage("System","Error: Backend unreachable.")}}}appendMessage(e,n){let t=this.shadowRoot.getElementById("messages");if(!t)return;let i=document.createElement("div");i.style.marginBottom="8px",i.innerHTML=`<strong>${e}:</strong> ${n}`,t.appendChild(i),t.scrollTop=t.scrollHeight}executeAction(e){if(e.type==="fill"){let n=document.querySelector(`[name="${e.target}"]`)||document.getElementById(e.target);n&&(n.value=e.value,n.dispatchEvent(new Event("input",{bubbles:!0})),n.dispatchEvent(new Event("change",{bubbles:!0})),this.appendMessage("System",`Filled ${e.target}`))}else e.type==="navigate"&&(window.location.href=e.url)}}window.WebsiteAgent=new o})();})();
