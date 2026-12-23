import { summarizePackage } from './downloadEngine';
import { parseImportedHosters } from './hosterRegistry';
import {
  analyzeSmartLinks,
  convertStagedPackagesToDownloads,
  detectArchivePart,
  detectHoster,
  evaluatePackagizerRules,
  extractFilenameFromUrl,
  joinOsPath,
} from './smartLinks';
import type {
  AppSettings,
  DownloadPackage,
  HosterPlugin,
  PackagizerRule,
} from './types';

export interface McpJsonRpcRequest {
  jsonrpc: '2.0';
  id: string | number;
  method: string;
  params?: Record<string, unknown>;
}

export interface McpJsonRpcResponse {
  jsonrpc: '2.0';
  id: string | number;
  result?: unknown;
  error?: {
    code: number;
    message: string;
  };
}

export interface McpToolDefinition {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
}

export interface McpResourceDefinition {
  uri: string;
  name: string;
  mimeType: string;
  description: string;
}

export interface McpRuntimeState {
  packages: DownloadPackage[];
  hosters: HosterPlugin[];
  rules: PackagizerRule[];
  settings: AppSettings;
  engineRunning: boolean;
}

export interface McpExecutionResult {
  response: McpJsonRpcResponse;
  nextPackages?: DownloadPackage[];
  nextHosters?: HosterPlugin[];
  nextEngineRunning?: boolean;
}

export const MCP_PROTOCOL_VERSION = '2025-03-26';

export const MCP_TOOLS: McpToolDefinition[] = [
  {
    name: 'blooddownloader_list_downloads',
    description: 'Liste tous les paquets et fichiers de la file BloodDownloader avec progression, débit et statut.',
    inputSchema: {
      type: 'object',
      properties: {
        status: {
          type: 'string',
          enum: ['all', 'downloading', 'queued', 'completed', 'error'],
          description: 'Filtre optionnel par statut de transfert',
        },
      },
    },
  },
  {
    name: 'blooddownloader_analyze_links',
    description: 'Exécute le collecteur intelligent sur un texte brut : extraction URLs, suppression trackers, fusion miroirs et regroupement.',
    inputSchema: {
      type: 'object',
      required: ['text'],
      properties: {
        text: { type: 'string', description: 'Texte brut, HTML ou liste d’URLs à analyser' },
      },
    },
  },
  {
    name: 'blooddownloader_add_downloads',
    description: 'Analyse intelligemment des liens et les ajoute directement dans la file de téléchargements active.',
    inputSchema: {
      type: 'object',
      required: ['text'],
      properties: {
        text: { type: 'string', description: 'URLs ou texte contenant des liens à télécharger' },
        startImmediately: {
          type: 'boolean',
          description: 'Démarre immédiatement les téléchargements ajoutés (défaut: true)',
        },
      },
    },
  },
  {
    name: 'blooddownloader_control_queue',
    description: 'Pilote l’état global du moteur de téléchargement BloodDownloader (start, pause, stop).',
    inputSchema: {
      type: 'object',
      required: ['action'],
      properties: {
        action: { type: 'string', enum: ['start', 'pause', 'stop'] },
      },
    },
  },
  {
    name: 'blooddownloader_list_hosters',
    description: 'Interroge le registre des hébergeurs importés dans BloodDownloader par mot-clé ou catégorie.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Nom ou domaine à rechercher (ex: 1fichier, gofile, mega)' },
        limit: { type: 'number', description: 'Nombre maximal de résultats (défaut: 20)' },
      },
    },
  },
  {
    name: 'blooddownloader_import_hosters',
    description: 'Importe de nouveaux domaines ou plugins hébergeurs dans le registre BloodDownloader.',
    inputSchema: {
      type: 'object',
      required: ['domains'],
      properties: {
        domains: {
          type: 'array',
          items: { type: 'string' },
          description: 'Liste de domaines, URLs ou plugins .java à importer',
        },
      },
    },
  },
  {
    name: 'blooddownloader_test_packagizer',
    description: 'Teste une URL contre les règles Packagizer actives pour connaître son dossier et sa priorité.',
    inputSchema: {
      type: 'object',
      required: ['url'],
      properties: {
        url: { type: 'string', description: 'URL complète à évaluer' },
      },
    },
  },
];

export const MCP_RESOURCES: McpResourceDefinition[] = [
  {
    uri: 'blooddownloader://downloads/queue',
    name: 'File de téléchargements active',
    mimeType: 'application/json',
    description: 'État temps réel des paquets, segments et débits.',
  },
  {
    uri: 'blooddownloader://hosters/registry',
    name: 'Registre complet des hébergeurs',
    mimeType: 'application/json',
    description: 'Catalogue complet des plugins hébergeurs et domaines pris en charge.',
  },
  {
    uri: 'blooddownloader://packagizer/rules',
    name: 'Règles Packagizer actives',
    mimeType: 'application/json',
    description: 'Règles d’automatisation et de routage des téléchargements.',
  },
  {
    uri: 'blooddownloader://settings/config',
    name: 'Configuration BloodDownloader',
    mimeType: 'application/json',
    description: 'Langue active, système cible, limites réseau et options.',
  },
];

export function handleMcpRequest(
  request: McpJsonRpcRequest,
  state: McpRuntimeState
): McpExecutionResult {
  const { id, method, params = {} } = request;

  if (method === 'initialize') {
    return {
      response: {
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion: MCP_PROTOCOL_VERSION,
          serverInfo: {
            name: 'blooddownloader-mcp',
            version: '1.0.0',
          },
          capabilities: {
            tools: { listChanged: false },
            resources: { subscribe: false, listChanged: false },
          },
        },
      },
    };
  }

  if (method === 'tools/list') {
    return {
      response: {
        jsonrpc: '2.0',
        id,
        result: { tools: MCP_TOOLS },
      },
    };
  }

  if (method === 'resources/list') {
    return {
      response: {
        jsonrpc: '2.0',
        id,
        result: { resources: MCP_RESOURCES },
      },
    };
  }

  if (method === 'resources/read') {
    const uri = String(params.uri ?? '');
    let payload: unknown = null;
    if (uri === 'blooddownloader://downloads/queue') {
      payload = {
        engineRunning: state.engineRunning,
        packages: state.packages.map((pkg) => ({
          id: pkg.id,
          name: pkg.name,
          destinationDir: pkg.destinationDir,
          summary: summarizePackage(pkg),
          filesCount: pkg.items.length,
        })),
      };
    } else if (uri === 'blooddownloader://hosters/registry') {
      payload = {
        total: state.hosters.length,
        enabled: state.hosters.filter((h) => h.enabled).length,
        hosters: state.hosters.map((h) => ({
          id: h.id,
          name: h.name,
          category: h.category,
          domains: h.domains,
          enabled: h.enabled,
        })),
      };
    } else if (uri === 'blooddownloader://packagizer/rules') {
      payload = state.rules;
    } else if (uri === 'blooddownloader://settings/config') {
      payload = state.settings;
    } else {
      return {
        response: {
          jsonrpc: '2.0',
          id,
          error: { code: -32602, message: `Ressource MCP inconnue : ${uri}` },
        },
      };
    }

    return {
      response: {
        jsonrpc: '2.0',
        id,
        result: {
          contents: [
            {
              uri,
              mimeType: 'application/json',
              text: JSON.stringify(payload, null, 2),
            },
          ],
        },
      },
    };
  }

  if (method === 'tools/call') {
    const toolName = String(params.name ?? '');
    const args = (params.arguments as Record<string, unknown> | undefined) ?? {};

    switch (toolName) {
      case 'blooddownloader_list_downloads': {
        const statusFilter = String(args.status ?? 'all');
        const list = state.packages.map((pkg) => {
          const summary = summarizePackage(pkg);
          return {
            id: pkg.id,
            name: pkg.name,
            status: summary.status,
            progressPercent: Number(summary.progressPercent.toFixed(1)),
            speedBytesPerSec: summary.totalSpeedBytesPerSec,
            files: pkg.items
              .filter((i) => statusFilter === 'all' || i.status === statusFilter)
              .map((i) => ({
                filename: i.filename,
                hoster: i.hosterName,
                status: i.status,
                mirrorsCount: i.mirrors.length,
              })),
          };
        });
        return wrapToolJson(id, { engineRunning: state.engineRunning, packages: list });
      }

      case 'blooddownloader_analyze_links': {
        const text = String(args.text ?? '');
        if (!text.trim()) {
          return wrapToolError(id, 'Le paramètre "text" est requis.');
        }
        const report = analyzeSmartLinks(text, state.rules, state.settings, state.hosters);
        return wrapToolJson(id, {
          rawUrlCount: report.rawUrlCount,
          uniqueFilesCount: report.uniqueFilesCount,
          mirrorsMerged: report.mirrorsMerged,
          exactDuplicatesRemoved: report.exactDuplicatesRemoved,
          trackingParamsStripped: report.trackingParamsStripped,
          ignoredByRulesCount: report.ignoredByRulesCount,
          packages: report.packages.map((p) => ({
            name: p.name,
            destinationDir: p.destinationDir,
            autoExtract: p.autoExtract,
            priority: p.priority,
            files: p.items.map((i) => ({
              filename: i.filename,
              hoster: i.hosterName,
              mirrors: i.mirrors.map((m) => m.hosterName),
            })),
          })),
        });
      }

      case 'blooddownloader_add_downloads': {
        const text = String(args.text ?? '');
        const startImmediately = args.startImmediately !== false;
        if (!text.trim()) {
          return wrapToolError(id, 'Le paramètre "text" est requis.');
        }
        const report = analyzeSmartLinks(text, state.rules, state.settings, state.hosters);
        if (report.packages.length === 0) {
          return wrapToolError(id, 'Aucun lien téléchargeable détecté.');
        }
        const created = convertStagedPackagesToDownloads(
          report.packages,
          state.settings.maxChunksPerFile,
          startImmediately,
          state.hosters
        );
        const nextPackages = [...created, ...state.packages];
        return {
          ...wrapToolJson(id, {
            addedPackages: created.length,
            addedFiles: created.reduce((s, p) => s + p.items.length, 0),
            mirrorsMerged: report.mirrorsMerged,
            packageNames: created.map((p) => p.name),
          }),
          nextPackages,
          nextEngineRunning: startImmediately ? true : state.engineRunning,
        };
      }

      case 'blooddownloader_control_queue': {
        const action = String(args.action ?? '');
        if (!['start', 'pause', 'stop'].includes(action)) {
          return wrapToolError(id, 'Action invalide. Valeurs attendues : start, pause, stop.');
        }
        if (action === 'start') {
          return {
            ...wrapToolJson(id, { engineRunning: true, action }),
            nextEngineRunning: true,
          };
        }
        if (action === 'pause') {
          return {
            ...wrapToolJson(id, { engineRunning: false, action }),
            nextEngineRunning: false,
          };
        }
        const stoppedPackages = state.packages.map((pkg) => ({
          ...pkg,
          items: pkg.items.map((it) =>
            it.status === 'downloading' || it.status === 'queued'
              ? { ...it, status: 'stopped' as const, speedBytesPerSec: 0 }
              : it
          ),
        }));
        return {
          ...wrapToolJson(id, { engineRunning: false, action }),
          nextEngineRunning: false,
          nextPackages: stoppedPackages,
        };
      }

      case 'blooddownloader_list_hosters': {
        const query = String(args.query ?? '').trim().toLowerCase();
        const limit = Math.max(1, Math.min(200, Number(args.limit ?? 20) || 20));
        const matched = state.hosters.filter(
          (h) =>
            !query ||
            h.name.toLowerCase().includes(query) ||
            h.category.toLowerCase().includes(query) ||
            h.domains.some((d) => d.includes(query))
        );
        return wrapToolJson(id, {
          totalRegistered: state.hosters.length,
          matchedCount: matched.length,
          hosters: matched.slice(0, limit).map((h) => ({
            id: h.id,
            name: h.name,
            category: h.category,
            domains: h.domains,
            maxChunks: h.maxChunks,
            supportsDebrid: h.supportsDebrid,
            enabled: h.enabled,
          })),
        });
      }

      case 'blooddownloader_import_hosters': {
        const rawDomains = Array.isArray(args.domains)
          ? args.domains.map((d) => String(d)).join('\n')
          : String(args.domains ?? '');
        const { added, skippedCount } = parseImportedHosters(rawDomains, state.hosters);
        return {
          ...wrapToolJson(id, {
            importedCount: added.length,
            skippedCount,
            importedNames: added.map((a) => a.name),
            totalRegistered: state.hosters.length + added.length,
          }),
          nextHosters: added.length > 0 ? [...added, ...state.hosters] : undefined,
        };
      }

      case 'blooddownloader_test_packagizer': {
        const url = String(args.url ?? '').trim();
        if (!url) {
          return wrapToolError(id, 'Le paramètre "url" est requis.');
        }
        const hoster = detectHoster(url, state.hosters);
        const filename = extractFilenameFromUrl(url, hoster);
        const archive = detectArchivePart(filename);
        const decision = evaluatePackagizerRules(
          url,
          filename,
          archive.isArchivePart,
          state.rules,
          state.settings.verifyChecksumsByDefault
        );
        return wrapToolJson(id, {
          hoster: hoster.name,
          filename,
          matchedRules: decision.matchedRuleNames,
          destinationDir: decision.ignored
            ? null
            : joinOsPath(state.settings.baseDownloadDir, decision.subfolder, state.settings.platform),
          priority: decision.priority,
          autoExtract: decision.autoExtract,
          verifyChecksum: decision.verifyChecksum,
          ignored: decision.ignored,
        });
      }

      default:
        return {
          response: {
            jsonrpc: '2.0',
            id,
            error: { code: -32601, message: `Outil MCP inconnu : ${toolName}` },
          },
        };
    }
  }

  return {
    response: {
      jsonrpc: '2.0',
      id,
      error: { code: -32601, message: `Méthode JSON-RPC inconnue : ${method}` },
    },
  };
}

function wrapToolJson(id: string | number, data: unknown): McpExecutionResult {
  return {
    response: {
      jsonrpc: '2.0',
      id,
      result: {
        content: [
          {
            type: 'text',
            text: JSON.stringify(data, null, 2),
          },
        ],
        structuredContent: data,
      },
    },
  };
}

function wrapToolError(id: string | number, message: string): McpExecutionResult {
  return {
    response: {
      jsonrpc: '2.0',
      id,
      error: {
        code: -32602,
        message,
      },
    },
  };
}
