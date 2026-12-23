import test from 'node:test';
import assert from 'node:assert/strict';
import { BUILTIN_HOSTER_PLUGINS } from './hosterRegistry';
import { handleMcpRequest, MCP_PROTOCOL_VERSION, MCP_TOOLS } from './mcpServer';
import {
  DEFAULT_PACKAGIZER_RULES,
  DEFAULT_SETTINGS,
  INITIAL_DOWNLOAD_PACKAGES,
} from './seedData';

const baseState = {
  packages: INITIAL_DOWNLOAD_PACKAGES,
  hosters: BUILTIN_HOSTER_PLUGINS,
  rules: DEFAULT_PACKAGIZER_RULES,
  settings: DEFAULT_SETTINGS,
  engineRunning: true,
};

test('MCP initialize and tools/list return protocol version and all 7 BloodDownloader tools', () => {
  const init = handleMcpRequest({ jsonrpc: '2.0', id: 1, method: 'initialize' }, baseState);
  const initResult = init.response.result as { protocolVersion: string; serverInfo: { name: string } };
  assert.equal(initResult.protocolVersion, MCP_PROTOCOL_VERSION);
  assert.equal(initResult.serverInfo.name, 'blooddownloader-mcp');

  const list = handleMcpRequest({ jsonrpc: '2.0', id: 2, method: 'tools/list' }, baseState);
  const listResult = list.response.result as { tools: typeof MCP_TOOLS };
  assert.equal(listResult.tools.length, 7);
});

test('MCP blooddownloader_add_downloads mutates queue and merges failover mirrors', () => {
  const res = handleMcpRequest(
    {
      jsonrpc: '2.0',
      id: 3,
      method: 'tools/call',
      params: {
        name: 'blooddownloader_add_downloads',
        arguments: {
          text: 'https://1fichier.com/?x=1&filename=RustBook.part1.rar https://gofile.io/d/1/RustBook.part1.rar',
          startImmediately: true,
        },
      },
    },
    baseState
  );

  assert.ok(res.nextPackages);
  assert.equal(res.nextPackages.length, baseState.packages.length + 1);
  assert.equal(res.nextPackages[0].name, 'RustBook');
  assert.equal(res.nextPackages[0].items[0].mirrors.length, 2);
});

test('MCP blooddownloader_import_hosters adds custom domains into hoster registry', () => {
  const res = handleMcpRequest(
    {
      jsonrpc: '2.0',
      id: 4,
      method: 'tools/call',
      params: {
        name: 'blooddownloader_import_hosters',
        arguments: { domains: ['mcpvault.io', '1fichier.com'] },
      },
    },
    baseState
  );

  assert.ok(res.nextHosters);
  assert.equal(res.nextHosters.length, baseState.hosters.length + 1);
});

test('MCP resources/read returns live hoster registry resource', () => {
  const res = handleMcpRequest(
    {
      jsonrpc: '2.0',
      id: 5,
      method: 'resources/read',
      params: { uri: 'blooddownloader://hosters/registry' },
    },
    baseState
  );
  const result = res.response.result as { contents: { uri: string; text: string }[] };
  assert.equal(result.contents[0].uri, 'blooddownloader://hosters/registry');
  const parsed = JSON.parse(result.contents[0].text) as { total: number };
  assert.ok(parsed.total >= 120);
});
