import Chat from '../components/chat/Chat.jsx';

import { Title } from '@solidjs/meta';

export default function Home() {
  return (
    <main class="px-4 py-12">
      <Title>チャット - Solid App</Title>
      <h1 class="my-4 text-4xl font-bold">チャット</h1>
      <Chat />
    </main>
  );
}
