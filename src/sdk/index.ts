(function () {
  if ((window as any).WebsiteAgent) return;

  const projectId = document.currentScript?.getAttribute("data-project-id");
  
  class WebsiteAgent {
    private shadowRoot: ShadowRoot;
    private container: HTMLElement;
    
    constructor() {
      this.container = document.createElement("div");
      this.container.id = "website-agent-widget";
      document.body.appendChild(this.container);
      this.shadowRoot = this.container.attachShadow({ mode: "closed" });
      this.render();
      console.log("WebsiteAgent initialized for project:", projectId);
    }
    
    private render() {
      this.shadowRoot.innerHTML = `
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
      `;
      
      this.shadowRoot.getElementById("bubble")?.addEventListener("click", () => {
        this.shadowRoot.getElementById("panel")?.classList.toggle("open");
      });
      
      this.shadowRoot.getElementById("close-btn")?.addEventListener("click", () => {
        this.shadowRoot.getElementById("panel")?.classList.remove("open");
      });
      
      this.shadowRoot.getElementById("send-btn")?.addEventListener("click", () => this.sendMessage());
      this.shadowRoot.getElementById("chat-input")?.addEventListener("keypress", (e) => {
        if (e.key === "Enter") this.sendMessage();
      });
    }

    private collectContext() {
      const inputs = Array.from(document.querySelectorAll("input, select, textarea"));
      const fields = inputs.map(el => {
        if (el.hasAttribute("data-agent-ignore")) return null;
        let value = (el as HTMLInputElement).value;
        if (el.hasAttribute("data-agent-redact") || el.getAttribute("type") === "password") {
          value = "[REDACTED]";
        }
        return {
          id: el.id,
          name: el.getAttribute("name"),
          type: el.getAttribute("type"),
          value,
          enabled: !(el as HTMLInputElement).disabled
        };
      }).filter(Boolean);

      return {
        url: window.location.href,
        title: document.title,
        fields,
        text: document.body.innerText.slice(0, 1000)
      };
    }

    private async sendMessage() {
      const inputEl = this.shadowRoot.getElementById("chat-input") as HTMLInputElement;
      const text = inputEl.value.trim();
      if (!text) return;
      
      this.appendMessage("You", text);
      inputEl.value = "";
      
      try {
        const res = await fetch("/api/v1/messages", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message: text,
            context: this.collectContext()
          })
        });
        const data = await res.json();
        this.appendMessage("Agent", data.reply);
        
        if (data.action) {
          this.executeAction(data.action);
        }
      } catch (err) {
        this.appendMessage("System", "Error: Backend unreachable.");
      }
    }

    private appendMessage(sender: string, text: string) {
      const msgList = this.shadowRoot.getElementById("messages");
      if (!msgList) return;
      const div = document.createElement("div");
      div.style.marginBottom = "8px";
      div.innerHTML = `<strong>${sender}:</strong> ${text}`;
      msgList.appendChild(div);
      msgList.scrollTop = msgList.scrollHeight;
    }

    private executeAction(action: any) {
      if (action.type === "fill") {
        const el = document.querySelector(`[name="${action.target}"]`) || document.getElementById(action.target);
        if (el) {
          (el as HTMLInputElement).value = action.value;
          el.dispatchEvent(new Event("input", { bubbles: true }));
          el.dispatchEvent(new Event("change", { bubbles: true }));
          this.appendMessage("System", `Filled ${action.target}`);
        }
      } else if (action.type === "navigate") {
        window.location.href = action.url;
      }
    }
  }

  (window as any).WebsiteAgent = new WebsiteAgent();
})();
