import React, { useState } from 'react';
import {
  Check,
  Copy,
  Database,
  Play,
  Plug,
  Terminal,
  Wrench,
} from 'lucide-react';
import type { TranslationDictionary } from '../core/i18n';
import {
  MCP_PROTOCOL_VERSION,
  MCP_RESOURCES,
  MCP_TOOLS,
  type McpJsonRpcRequest,
  type McpJsonRpcResponse,
} from '../core/mcpServer';

interface McpConnectorViewProps {
  t: TranslationDictionary;
  mcpEnabled: boolean;
  onToggleMcpEnabled: () => void;
  onExecuteMcp: (request: McpJsonRpcRequest) => McpJsonRpcResponse;
}

type ClientTarget = 'claude' | 'cursor' | 'vscode' | 'http';

const CLIENT_CONFIGS: Record<ClientTarget, { label: string; filename: string; snippet: string }> = {
  claude: {
    label: 'Claude Desktop',
    filename: 'claude_desktop_config.json',
    snippet: `{
  "mcpServers": {
    "rdownloader": {
      "command": "rdownloader",
      "args": ["--mcp", "--transport", "stdio"]
    }
  }
}`,
  },
  cursor: {
    label: 'Cursor',
    filename: '.cursor/mcp.json',
    snippet: `{
  "mcpServers": {
    "rdownloader": {
      "command": "rdownloader",
      "args": ["--mcp"]
    }
  }
}`,
  },
  vscode: {
    label: 'VS Code',
    filename: '.vscode/mcp.json',
    snippet: `{
  "servers": {
    "rdownloader": {
      "type": "stdio",
      "command": "rdownloader",
      "args": ["--mcp"]
    }
  }
}`,
  },
  http: {
    label: 'Streamable HTTP',
    filename: 'http://127.0.0.1:9442/mcp',
    snippet: `curl -X POST http://127.0.0.1:9442/mcp \\
  -H "Content-Type: application/json" \\
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'`,
  },
};

const TOOL_PRESETS: Record<string, Record<string, unknown>> = {
  blooddownloader_list_downloads: { status: 'all' },
  blooddownloader_analyze_links: {
    text: 'https://1fichier.com/?id=demo1&filename=Archive_Demo.part1.rar&utm_source=web https://gofile.io/d/demo/Archive_Demo.part1.rar',
  },
  blooddownloader_add_downloads: {
    text: 'https://github.com/rust-lang/rust/releases/download/1.86.0/rustc-1.86.0-src.tar.gz',
    startImmediately: true,
  },
  blooddownloader_control_queue: { action: 'pause' },
  blooddownloader_list_hosters: { query: 'fichier', limit: 10 },
  blooddownloader_import_hosters: { domains: ['my-private-mirror.org', 'fastcdn.io'] },
  blooddownloader_test_packagizer: {
    url: 'https://huggingface.co/org/model/resolve/main/llama-3.3-Q4_K_M.gguf',
  },
};

export const McpConnectorView: React.FC<McpConnectorViewProps> = ({
  t,
  mcpEnabled,
  onToggleMcpEnabled,
  onExecuteMcp,
}) => {
  const [clientTab, setClientTab] = useState<ClientTarget>('claude');
  const [selectedTool, setSelectedTool] = useState<string>(MCP_TOOLS[0].name);
  const [argsText, setArgsText] = useState<string>(
    JSON.stringify(TOOL_PRESETS[MCP_TOOLS[0].name], null, 2)
  );
  const [lastRequest, setLastRequest] = useState<string | null>(null);
  const [lastResponse, setLastResponse] = useState<string | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [callId, setCallId] = useState(1);

  const handleSelectTool = (name: string) => {
    setSelectedTool(name);
    setArgsText(JSON.stringify(TOOL_PRESETS[name] ?? {}, null, 2));
    setParseError(null);
  };

  const handleRunTool = (e: React.FormEvent) => {
    e.preventDefault();
    if (!mcpEnabled) {
      setParseError('Activez le connecteur MCP avant d’exécuter un appel JSON-RPC.');
      return;
    }
    let parsedArgs: Record<string, unknown> = {};
    try {
      parsedArgs = argsText.trim() ? JSON.parse(argsText) : {};
      setParseError(null);
    } catch {
      setParseError('JSON d’arguments invalide. Vérifiez la syntaxe.');
      return;
    }

    const req: McpJsonRpcRequest = {
      jsonrpc: '2.0',
      id: callId,
      method: 'tools/call',
      params: {
        name: selectedTool,
        arguments: parsedArgs,
      },
    };
    setCallId((n) => n + 1);
    const res = onExecuteMcp(req);
    setLastRequest(JSON.stringify(req, null, 2));
    setLastResponse(JSON.stringify(res, null, 2));
  };

  const handleReadResource = (uri: string) => {
    if (!mcpEnabled) {
      setParseError('Activez le connecteur MCP pour lire une ressource.');
      return;
    }
    const req: McpJsonRpcRequest = {
      jsonrpc: '2.0',
      id: callId,
      method: 'resources/read',
      params: { uri },
    };
    setCallId((n) => n + 1);
    const res = onExecuteMcp(req);
    setLastRequest(JSON.stringify(req, null, 2));
    setLastResponse(JSON.stringify(res, null, 2));
    setParseError(null);
  };

  const handleCopy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      // ignore headless clipboard refusal
    }
  };

  const activeClient = CLIENT_CONFIGS[clientTab];

  return (
    <div className="h-full overflow-auto bg-[#F8F6F4] dark:bg-[#09090D] p-5">
      <div className="max-w-6xl space-y-5">
        {/* Server Status & Client Configuration */}
        <section className="rd-surface rounded-xl p-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="text-[15px] font-semibold text-slate-900 dark:text-slate-100 tracking-tight">
                {t.mcpTitle}
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 max-w-2xl leading-relaxed">
                Protocole JSON-RPC 2.0 (<span className="font-mono">MCP {MCP_PROTOCOL_VERSION}</span>) embarqué directement dans le binaire Rust natif (<span className="font-mono">blooddownloader --mcp</span>) pour piloter vos téléchargements, votre collecteur intelligent et vos hébergeurs depuis tout client MCP.
              </p>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300">
                <span
                  aria-hidden="true"
                  className={`w-2 h-2 rounded-full ${mcpEnabled ? 'bg-emerald-500' : 'bg-slate-400 dark:bg-slate-600'}`}
                />
                {mcpEnabled ? 'Serveur MCP actif' : 'Serveur MCP arrêté'}
              </span>
              <button
                type="button"
                onClick={onToggleMcpEnabled}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  mcpEnabled
                    ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-200'
                    : 'rd-btn-primary'
                }`}
              >
                <Plug className="w-3.5 h-3.5" />
                {mcpEnabled ? 'Désactiver le connecteur' : 'Activer le connecteur'}
              </button>
            </div>
          </div>

          <div className="mt-5 pt-5 border-t border-slate-200/80 dark:border-white/[0.08] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div
                role="tablist"
                aria-label="Client MCP à configurer"
                className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-[#0E0F16] border border-slate-200/80 dark:border-white/[0.08]"
              >
                {(Object.keys(CLIENT_CONFIGS) as ClientTarget[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={clientTab === key}
                    onClick={() => setClientTab(key)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      clientTab === key
                        ? 'bg-white dark:bg-[#192030] text-slate-900 dark:text-slate-100 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    {CLIENT_CONFIGS[key].label}
                  </button>
                ))}
              </div>
              <span className="font-mono text-xs text-slate-600 dark:text-slate-400">
                {activeClient.filename}
              </span>
            </div>

            <div className="relative bg-[#0B0F17] text-slate-200 rounded-lg border border-slate-800 p-4">
              <button
                type="button"
                onClick={() => handleCopy(activeClient.snippet, clientTab)}
                aria-label="Copier la configuration MCP"
                className="absolute top-3 right-3 inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded-md bg-slate-800/90 text-slate-200 hover:bg-slate-700 border border-white/10 transition-colors"
              >
                {copiedKey === clientTab ? (
                  <>
                    <Check className="w-3 h-3 text-emerald-400" />
                    {t.rustCopied}
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3" />
                    Copier
                  </>
                )}
              </button>
              <pre className="font-mono text-xs overflow-x-auto leading-relaxed pr-20">
                <code>{activeClient.snippet}</code>
              </pre>
            </div>
          </div>
        </section>

        {/* Interactive MCP Playground + Live State Mutation */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Tools & Resources Catalog */}
          <div className="lg:col-span-5 space-y-5">
            <div className="rd-surface rounded-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200/80 dark:border-white/[0.08] flex items-center gap-2">
                <Wrench className="w-4 h-4 text-[#C41930]" />
                <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  Outils MCP exposés ({MCP_TOOLS.length})
                </h3>
              </div>
              <div className="divide-y divide-slate-200/70 dark:divide-white/[0.06]">
                {MCP_TOOLS.map((tool) => {
                  const active = tool.name === selectedTool;
                  return (
                    <button
                      key={tool.name}
                      type="button"
                      onClick={() => handleSelectTool(tool.name)}
                      className={`w-full text-left px-4 py-3 transition-colors ${
                        active
                          ? 'bg-rose-50/80 dark:bg-orange-950/30'
                          : 'hover:bg-slate-50/90 dark:hover:bg-white/[0.03]'
                      }`}
                    >
                      <p
                        className={`font-mono text-xs font-semibold ${
                          active
                            ? 'text-[#9E1426] dark:text-rose-400'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {tool.name}
                      </p>
                      <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 leading-snug">
                        {tool.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rd-surface rounded-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200/80 dark:border-white/[0.08] flex items-center gap-2">
                <Database className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  Ressources MCP ({MCP_RESOURCES.length})
                </h3>
              </div>
              <div className="divide-y divide-slate-200/70 dark:divide-white/[0.06]">
                {MCP_RESOURCES.map((res) => (
                  <div key={res.uri} className="px-4 py-2.5 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <p className="font-mono text-[11px] font-medium text-slate-900 dark:text-slate-100 truncate">
                        {res.uri}
                      </p>
                      <p className="text-[11px] text-slate-600 dark:text-slate-400 truncate">
                        {res.name}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleReadResource(res.uri)}
                      className="px-2.5 py-1 text-[11px] font-medium rounded-md border border-slate-300 dark:border-white/10 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/[0.05] whitespace-nowrap shrink-0 transition-colors"
                    >
                      Lire
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Live JSON-RPC Console */}
          <div className="lg:col-span-7 rd-surface rounded-xl flex flex-col overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200/80 dark:border-white/[0.08] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Terminal className="w-4 h-4 text-[#C41930]" />
                <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  Console d’essai MCP en direct
                </h3>
              </div>
              <span className="font-mono text-[11px] text-slate-600 dark:text-slate-400">
                tools/call · {selectedTool}
              </span>
            </div>

            <form onSubmit={handleRunTool} className="p-4 border-b border-slate-200/80 dark:border-white/[0.08] space-y-3">
              <label htmlFor="mcp-args-json" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Arguments JSON-RPC pour <code className="font-mono">{selectedTool}</code>
              </label>
              <textarea
                id="mcp-args-json"
                rows={4}
                value={argsText}
                onChange={(e) => setArgsText(e.target.value)}
                className="w-full px-3 py-2 font-mono text-xs rounded-lg border border-slate-300 dark:border-white/10 bg-[#F8F9FB] dark:bg-[#0B0F17] text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#C41930]"
              />
              {parseError && (
                <p role="alert" className="text-xs text-red-600 dark:text-red-400">
                  {parseError}
                </p>
              )}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] text-slate-600 dark:text-slate-400">
                  Les appels modifient réellement la file active et le registre d’hébergeurs.
                </span>
                <button
                  type="submit"
                  className="rd-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0"
                >
                  <Play className="w-3.5 h-3.5" />
                  Exécuter l’appel MCP
                </button>
              </div>
            </form>

            <div className="flex-1 bg-[#0B0F17] text-slate-200 p-4 font-mono text-xs overflow-auto min-h-[280px] max-h-[440px]">
              {!lastResponse ? (
                <p className="text-slate-400 leading-relaxed">
                  Sélectionnez un outil à gauche ou lisez une ressource MCP pour inspecter la réponse JSON-RPC 2.0 en temps réel.
                </p>
              ) : (
                <div className="space-y-4">
                  {lastRequest && (
                    <div>
                      <p className="text-[11px] text-slate-400 mb-1">Requête envoyée :</p>
                      <pre className="text-slate-200 overflow-x-auto">{lastRequest}</pre>
                    </div>
                  )}
                  <div>
                    <p className="text-[11px] text-emerald-400 mb-1">Réponse JSON-RPC 2.0 :</p>
                    <pre className="text-emerald-200 overflow-x-auto">{lastResponse}</pre>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
