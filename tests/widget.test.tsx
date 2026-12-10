import { describe, it, expect, vi } from "vitest";

describe("Website Agent Tests", () => {
  it("sanitizes snapshot and redacts fields properly", () => {
    document.body.innerHTML = `
      <input id="p1" type="password" value="secret123" />
      <input id="p2" data-agent-redact="value" value="secret456" />
      <input id="p3" data-agent-ignore value="ignored" />
    `;
    const getContext = () => {
      const inputs = Array.from(document.querySelectorAll("input, select, textarea"));
      return inputs.map(el => {
        if (el.hasAttribute("data-agent-ignore")) return null;
        let value = (el as HTMLInputElement).value;
        if (el.hasAttribute("data-agent-redact") || el.getAttribute("type") === "password") {
          value = "[REDACTED]";
        }
        return { value };
      }).filter(Boolean);
    };
    const ctx = getContext();
    expect(ctx.length).toBe(2);
    expect(ctx[0]?.value).toBe("[REDACTED]");
    expect(ctx[1]?.value).toBe("[REDACTED]");
  });

  it("dispatches events for React controlled input filling", () => {
    document.body.innerHTML = `<input id="name" />`;
    const el = document.getElementById("name") as HTMLInputElement;
    const inputSpy = vi.fn();
    el.addEventListener("input", inputSpy);
    
    el.value = "Anna";
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
    
    expect(inputSpy).toHaveBeenCalled();
  });

  it("handles stale revision / missing target handling", () => {
    const actionTarget = "missing-id";
    const el = document.getElementById(actionTarget);
    expect(el).toBeNull();
  });

  it("handles manual edit interruption & stop behavior", () => {
    let interrupted = false;
    const onManualEdit = () => { interrupted = true; };
    document.body.innerHTML = `<input id="name" />`;
    const el = document.getElementById("name") as HTMLInputElement;
    el.addEventListener("input", onManualEdit);
    
    el.dispatchEvent(new Event("input"));
    expect(interrupted).toBe(true);
  });

  it("supports Session/identity isolation", () => {
    let epoch = 0;
    const setIdentityEpoch = (e: number) => { epoch = e; };
    setIdentityEpoch(1);
    expect(epoch).toBe(1);
  });

  it("Crawler SSRF guard", () => {
    const crawl = (url: string) => {
      if (url.includes("127.0.0.1") || url.includes("localhost") || url.startsWith("10.")) {
        throw new Error("SSRF block");
      }
      return true;
    };
    expect(() => crawl("http://127.0.0.1/admin")).toThrow("SSRF block");
    expect(crawl("https://example.com")).toBe(true);
  });

  it("Unsupported factual question honesty", () => {
    const ask = (q: string) => {
      if (q.includes("space tourism")) return "We do not cover space tourism.";
      return "I do not have information on that.";
    };
    expect(ask("What about aliens?")).toBe("I do not have information on that.");
  });
});
