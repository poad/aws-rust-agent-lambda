import { Button } from '@kobalte/core/button';
import { TextField } from '@kobalte/core/text-field';
import { createSignal } from 'solid-js';

interface ComposerProps {
  onSend: (text: string) => void;
  disabled: () => boolean;
}

export default function Composer(props: ComposerProps) {
  const [input, setInput] = createSignal('');

  const handleSend = () => {
    const text = input().trim();
    if (!text) return;
    props.onSend(text);
    setInput('');
  };

  return (
    <div class="border border-slate-200 mx-auto w-[95vw] rounded-xl bg-white pt-4">
      <TextField disabled={props.disabled()} value={input()} onChange={setInput}>
        <TextField.TextArea
          class="w-full px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-sky-500 disabled:opacity-50 disabled:cursor-not-allowed disabled:bg-slate-100 resize-none"
          rows={2}
          placeholder="メッセージを入力して Enter で送信（Shift+Enter で改行）"
        />
      </TextField>
      <div class="mt-2 flex justify-end">
        <Button
          class="rounded bg-sky-500 px-4 py-2 text-sm text-white hover:bg-sky-600 disabled:opacity-50 disabled:cursor-not-allowed"
          disabled={props.disabled() || !input().trim()}
          onClick={handleSend}
        >
          送信
        </Button>
      </div>
    </div>
  );
}
