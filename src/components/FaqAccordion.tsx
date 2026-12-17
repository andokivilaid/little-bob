'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import { Plus } from 'lucide-react';

const ITEMS = [
  {
    q: 'How do I install it?',
    a: 'Paste one script tag before the closing body tag of your site: <script defer src="https://your-host/sdk/v1/widget.js" data-project-id="your-site-id"></script>. The assistant button appears in the corner. There is nothing to build and no package to install.',
  },
  {
    q: 'Which frameworks and website builders does it work with?',
    a: 'Anything that can load a script: plain HTML, Next.js, React, Vue, Svelte, WordPress, Webflow, Shopify and more. The assistant runs inside its own isolated container, so your styles and its styles never clash.',
  },
  {
    q: 'How does it learn about my site?',
    a: 'It reads your public pages automatically and keeps them in a private index for your project. You can also upload documents, such as PDFs or price lists. Answers are based on that content and link back to the page they came from.',
  },
  {
    q: 'What is Admin Mode?',
    a: 'Type your admin password in the chat to unlock it. Then tell the assistant what to change: pointer speed, brand colour, title, microphone input, custom instructions, or re-reading your site. A settings tab inside the widget gives you the same controls with buttons.',
  },
  {
    q: 'What does the assistant see, and how do I hide things?',
    a: 'It sees the page the visitor sees. Add data-agent-redact="value" to an input to hide what is typed in it, or data-agent-ignore to hide a whole section from reading, screenshots and actions. Password fields are always hidden.',
  },
  {
    q: 'How is it licensed?',
    a: 'Little Bob is open source under the GNU AGPL-3.0. You can use and change it freely if you share your changes under the same licence. If you need to keep changes private or want support, a commercial licence is available.',
  },
];

export function FaqAccordion() {
  const [open, setOpen] = useState<number | null>(0);

  return (
    <div className="border-t border-[#E4E6EB]">
      {ITEMS.map((item, i) => {
        const isOpen = open === i;
        const id = `faq-panel-${i}`;
        return (
          <div key={item.q} className="border-b border-[#E4E6EB]">
            <h3>
              <button
                type="button"
                aria-expanded={isOpen}
                aria-controls={id}
                onClick={() => setOpen(isOpen ? null : i)}
                className="flex w-full items-center justify-between gap-6 py-6 text-left"
              >
                <span className="tracking-[-0.02em] text-[17px] font-medium text-[#0B0D12] sm:text-lg">{item.q}</span>
                <motion.span animate={{ rotate: isOpen ? 45 : 0 }} transition={{ duration: 0.25 }} className="shrink-0 text-[#525866]">
                  <Plus className="h-5 w-5" aria-hidden />
                </motion.span>
              </button>
            </h3>
            {/* Answers stay in the DOM so crawlers and the assistant can read them. */}
            <motion.div
              id={id}
              role="region"
              initial={false}
              animate={{ height: isOpen ? 'auto' : 0, opacity: isOpen ? 1 : 0 }}
              transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
              className="overflow-hidden"
              style={{ height: i === 0 ? 'auto' : 0, opacity: i === 0 ? 1 : 0 }}
            >
              <p className="max-w-3xl pb-6 text-[15px] leading-relaxed text-[#525866]">{item.a}</p>
            </motion.div>
          </div>
        );
      })}
    </div>
  );
}
