import { For } from 'solid-js';

interface EmptyStateProps {
  onSuggestion: (label: string) => void;
  onSend: (text: string) => void;
  disabled: () => boolean;
}

export default function EmptyState(props: EmptyStateProps) {
  const suggestions = [
    'SPA でユーザー認証を付けるときの推奨アーキテクチャーを教えて',
    'Fargate のメリットは？',
    'ToDo リストの作り方を教えて',
  ];

  return (
    <div class="flex flex-col items-center justify-center h-full text-slate-500">
      <h2 class="text-lg font-semibold">メッセージはまだありません</h2>
      <p class="mt-2 text-sm">最初のメッセージを送信して会話を始めましょう。</p>
      <div class="mt-8 flex flex-wrap gap-2">
        <For each={suggestions}>
          {(label) => (
            <button
              $key={label}
              class="rounded border border-slate-200 px-3 py-1.5 text-sm hover:bg-slate-100"
              disabled={props.disabled()}
              onClick={() => props.onSuggestion(label)}
            >
              {label}
            </button>
          )}
        </For>
      </div>
    </div>
  );
}
