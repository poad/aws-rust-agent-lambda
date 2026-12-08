const API_URL = import.meta.env.VITE_API_URL ?? '/api/';

async function sha256Hex(text: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Lambda Function URL に POST し、ストリーミングレスポンスを
 * テキストチャンクとして逐次 yield する。
 *
 * SigV4 署名はフロントエンドでは付与せず、CloudFront の Origin Access Control (OAC)
 * が CloudFront → Lambda Function URL の間で SigV4 署名を行うため、
 * フロントエンドはプレーンテキストのままリクエストを送信する。
 */
export async function* callBackend(message: string): AsyncGenerator<string> {
  const body = JSON.stringify({ message });

  const response = await fetch(API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'x-amz-content-sha256': await sha256Hex(body),
    },
    body,
  });
  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(errorText || `HTTP ${response.status}`);
  }

  const reader = response.body?.getReader();
  if (!reader) {
    return;
  }

  const decoder = new TextDecoder();
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      yield decoder.decode(value, { stream: true });
    }
    // 残りのバイトをフラッシュ
    yield decoder.decode();
  } finally {
    reader.releaseLock();
  }
}
