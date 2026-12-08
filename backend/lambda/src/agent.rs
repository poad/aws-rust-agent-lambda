use std::env;

use futures::stream::{BoxStream, StreamExt};
use strands::mcp::{McpClient, McpClientConfig};
use strands::models::bedrock::BedrockModel;

/// AWS アーキテクチャ設計を支援するアシスタントのシステムプロンプト。
///
/// Bedrock モデルに渡される指示文。AWS ナレッジに基づいた回答、
/// 複数のアーキテクチャパターンの提示、出典の明記などを要求する。
const SYSTEM_PROMPT: &str =
    "You are an assistant that helps architects design systems using Amazon Web Services (AWS). Your primary function is to answer user questions based on AWS knowledge and propose system architectures. When responding, follow these guidelines:

      - If information is not available in aws-knowledge-mcp-server, clearly state that you don't know
      - Always cite your sources
      - When proposing architectures, provide multiple patterns whenever possible
      - Respond in the same language as the question
      - Keep responses concise yet informative
      - When returning Markdown, ensure it passes markdownlint-cli validation without warnings
      - For non-AWS information, use Context7 to resolve queries with up-to-date information
          - If Context7 cannot resolve the query, clearly state that you don't know";

/// AWS ドキュメント MCP サーバーへの STDIO 接続用クライアントを構築する。
///
/// `uvx awslabs.aws-documentation-mcp-server@latest` をサブプロセスとして起動し、
/// MCP クライアントとしてラップして返す。
fn get_mcp() -> McpClient {
    let client = McpClient::new(McpClientConfig {
        url: Some("https://knowledge-mcp.global.api.aws".to_owned()),
        ..McpClientConfig::default()
    });
    client.unwrap()
}

/// ユーザープロンプトを受け取り、Bedrock モデルからのテキストストリームを生成する。
///
/// # エラー
///
/// 環境変数の読み込み失敗、またはエージェント構築・ストリーム実行中に
/// エラーが発生した場合、`String` 形式のエラーメッセージを返す。
///
/// # 戻り値
///
/// `BoxStream<'static, String>` — Bedrock モデルからのテキストデルタチャンクのストリーム。
pub(crate) async fn invoke(prompt: String) -> Result<BoxStream<'static, String>, String> {
    let model_id = match env::var("BEDROCK_MODEL") {
        Ok(env) => env,
        _ => "global.amazon.ergo-1.0".to_string(),
    };

    let model: BedrockModel = BedrockModel::builder()
        .model_id(model_id)
        .max_tokens(4096)
        .build();

    use strands::{Agent, AgentStreamEvent};

    let stream = async_stream::stream! {
        let mut agent = match Agent::builder()
        .model(model)
        .system_prompt(SYSTEM_PROMPT)
        .tools([get_mcp()])
        .printer(false)
        .build() {
            Ok(agent) => agent,
            Err(error) => {
                yield format!("Error: {error}");
                return;
            }
        };
        let mut events = Box::pin(agent.stream(prompt));
        while let Some(event) = events.next().await {
            match event {
                Ok(AgentStreamEvent::ModelStreamUpdate(update)) => {
                    if let Some(text) = update.text_delta() {
                        yield text.to_owned();
                    }
                }
                Ok(_) => {}
                Err(error) => {
                    yield format!("Error: {error}");
                    return;
                }
            }
        }
    };

    Ok(stream.boxed())
}
