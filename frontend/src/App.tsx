import { paths, Router } from './router.js';

import { Title } from '@solidjs/meta';
import { AiFillGithub } from 'solid-icons/ai';
import { Loading } from 'solid-js';
import './App.css';

export default function App() {
  return (
    <Router>
      {(props) => (
        <>
          <Title>Solid App</Title>
          <nav class="bg-slate-800 p-4">
            <a
              class="mx-0.5 inline-block text-xl rounded-lg px-3 py-1.5 font-semibold text-sky-300 no-underline transition-colors hover:bg-white/10 hover:text-sky-100 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-sky-600"
              href={paths()}
            >
              TOP
            </a>
            <a
              class="mx-0.5 inline-block rounded-lg px-3 font-semibold text-sky-300 no-underline transition-colors hover:bg-white/10 hover:text-sky-100 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-sky-600"
              href="https://github.com/poad/aws-rust-agent-lambda"
              target="_blank"
            >
              <AiFillGithub size={20} />
            </a>
          </nav>
          <Loading fallback={<main class="px-4 py-12">Loading…</main>}>{props.children}</Loading>
        </>
      )}
    </Router>
  );
}
