import { callBackend } from '../../lib/chat.js';
import Composer from './Composer.jsx';
import EmptyState from './EmptyState.jsx';
import Message from './Message.jsx';
import { createMessage, type ChatMessage } from './types.js';

import { createEffect, createSignal, For } from 'solid-js';

interface ChatProps {}

export default function Chat(_props: ChatProps) {
  const [messages, setMessages] = createSignal<ChatMessage[]>([]);
  const [isStreaming, setIsStreaming] = createSignal(false);
  const [container, setContainer] = createSignal<HTMLDivElement | undefined>(undefined);

  const handleSend = async (text: string) => {
    if (!text.trim()) return;

    const userMsg = createMessage('user', text);
    setMessages((prev) => [...prev, userMsg]);
    setIsStreaming(true);

    const assistantId = crypto.randomUUID();
    setMessages((prev) => [...prev, { ...createMessage('assistant', ''), id: assistantId, streaming: true }]);

    let content = '';
    try {
      for await (const delta of callBackend(text)) {
        content += delta;
        setMessages((prev) => prev.map((m) => (m.id === assistantId ? { ...m, content, streaming: true } : m)));
      }
      setMessages((prev) => prev.map((m) => (m.id === assistantId ? { ...m, streaming: false } : m)));
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      setMessages((prev) =>
        prev.map((m) => (m.id === assistantId ? { ...m, content: `(エラー) ${errorMessage}`, streaming: false } : m)),
      );
    } finally {
      setIsStreaming(false);
    }
  };

  // 新メッセージ追加時に最下部へスクロール
  createEffect(
    () => {
      messages();
    },
    () => {
      requestAnimationFrame(() => {
        const el = container();
        el?.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
      });
    },
  );

  const handleSuggestion = (label: string) => {
    void handleSend(label);
  };

  return (
    <div class="flex flex-col min-h-[70dvh] max-h-[70dvh] bg-slate-50 text-slate-900">
      <main ref={setContainer} class="flex-1 max-100 overflow-y-scroll p-6">
        {messages().length === 0 ? (
          <EmptyState onSuggestion={handleSuggestion} onSend={handleSend} disabled={isStreaming} />
        ) : (
          <div class="max-w-2xl mx-auto space-y-4">
            <For each={messages()}>{(_message) => <Message message={_message} />}</For>
          </div>
        )}
      </main>
      <Composer onSend={handleSend} disabled={isStreaming} />
    </div>
  );
}
