use bytes::Bytes;
use futures::stream::{BoxStream, StreamExt};
use http_body::Frame;
use http_body_util::StreamBody;
use lambda_http::{Error, Request, Response, run_with_streaming_response, service_fn, tracing};

mod agent;
use agent::invoke;

/// HTTP リクエストを処理し、ストリーミングレスポンスを返すハンドラ。
///
/// `lambda_http::run_with_streaming_response` に渡されるサービス関数。
/// リクエストボディからプロンプトを取得し、`agent::invoke` で
/// Bedrock モデルからのテキストストリームを生成した後、
/// `http-body-util::StreamBody` でラップしてチャンク単位でクライアントへ送信する。
async fn handle(
    request: Request,
) -> Result<Response<StreamBody<BoxStream<'static, Result<Frame<Bytes>, Error>>>>, Error> {
    let body = request.body();
    let prompt = std::str::from_utf8(body)
        .expect("invalid utf-8 sequence")
        .to_string();

    let stream = invoke(prompt).await.map_err(Error::from)?;

    // Stream<Item = String> を Stream<Item = Result<Frame<Bytes>, Error>> に変換し、
    // http-body-util の StreamBody でラップしてストリーミングレスポンスのボディとする
    let byte_stream: BoxStream<'static, Result<Frame<Bytes>, Error>> = stream
        .map(|s| Ok::<_, Error>(Frame::data(Bytes::from(s))))
        .boxed();

    let body = StreamBody::new(byte_stream);

    Response::builder()
        .status(200)
        .header("content-type", "text/plain; charset=utf-8")
        .body(body)
        .map_err(Error::from)
}

/// Lambda ランタイムのエントリポイント。
///
/// `run_with_streaming_response` を使用してストリーミング HTTP レスポンスに対応した
/// サービスを起動する。`AWS_LAMBDA_*` 環境変数が必要。
#[tokio::main]
async fn main() -> Result<(), Error> {
    tracing::init_default_subscriber();

    run_with_streaming_response(service_fn(handle)).await
}
