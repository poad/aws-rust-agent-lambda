import type { ChatMessage } from './types.js';

import { marked } from 'marked';
import sanitizeHtml from 'sanitize-html';
import { createEffect, createMemo, createStore } from 'solid-js';

interface MessageProps {
  message: ChatMessage;
}

export default function Message(props: MessageProps) {
  const html = createMemo(() => {
    const raw = marked(props.message.content, { async: false });
    return sanitizeHtml(raw, {
      allowedTags: sanitizeHtml.defaults.allowedTags.concat(['img', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6']),
      allowedAttributes: {
        ...sanitizeHtml.defaults.allowedAttributes,
        img: ['src', 'alt', 'title'],
        a: ['href', 'title', 'target', 'rel'],
      },
      allowedSchemes: ['http', 'https', 'mailto'],
      allowedSchemesByTag: {
        img: ['http', 'https', 'data'],
      },
    });
  });

  const [refStore, setRefStore] = createStore({ el: null as HTMLDivElement | null });

  createEffect(
    () => html(),
    (h) => {
      const el = refStore.el;
      if (el) {
        el.innerHTML = '';
        el.insertAdjacentHTML('beforeend', h);
      }
    },
  );

  return (
    <div class={['flex', props.message.role === 'user' ? 'justify-end' : 'justify-start', 'mb-3']}>
      <div
        class={[
          'max-w-[720px] rounded-2xl px-4 py-3 text-sm shadow-sm text-left',
          {
            'bg-sky-500 text-white': props.message.role === 'user',
            'bg-slate-200 text-slate-900': props.message.role !== 'user',
          },
        ]}
      >
        <div class="text-[10px] font-semibold tracking-wider opacity-70 mb-1 uppercase">
          {props.message.role === 'user' ? 'ユーザー' : 'アシスタント'}
        </div>
        <div
          ref={(el) =>
            setRefStore((s) => {
              s.el = el;
            })
          }
          class="whitespace-pre-wrap break-words leading-relaxed"
        />
        {props.message.streaming && (
          <div class="mt-2.5 flex items-center gap-1.5 text-[10px] opacity-70">
            <span class="relative -top-px inline-block w-1.5 h-1.5 rounded-full bg-current animate-pulse" />
            ストリーミング中<span class="animate-pulse">.</span>
            <span class="animate-pulse">.</span>
            <span class="animate-pulse">.</span>
          </div>
        )}
      </div>
    </div>
  );
}
