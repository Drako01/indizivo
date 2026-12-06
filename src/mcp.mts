// MCP server of Indizivo: the read-only development environment diagnosis of the panel, offered to Lola
// (ArmotuSitio IDE) and any MCP client. Stopping processes and checking service URLs stay in the panel.
import { defineServer, defineTool, serveStdio, type ServerDefinition } from '@armotusitio/mcp-kit';
import { diagnose } from '../dist/typed/diagnostics.js';

/** The extension's version, set by scripts/build-mcp.mjs from package.json. */
declare const __INDIZIVO_VERSION__: string;

/** Per-probe timeout, the panel's default. */
const PROBE_TIMEOUT_MS = 2500;
/** Statuses that need the person's attention, in the order they are reported. */
const ATTENTION = ['blocked', 'warn', 'inconclusive'];

const server = defineServer({
  name: 'indizivo',
  version: __INDIZIVO_VERSION__,
  // Widened until @armotusitio/mcp-kit 0.1.2, which types tool outputs for exactOptionalPropertyTypes.
  tools: [
    defineTool<Record<string, never>, Record<string, unknown>>({
      name: 'indizivo_diagnose_project',
      description:
        'Diagnoses the local development environment of the project (runtime and tool versions against the project files, configuration sources, local ports in use) and returns each check with its status, detail and suggestion. Project scripts are never run.',
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
      inputSchema: { type: 'object', properties: {}, additionalProperties: false },
      timeoutMs: 60_000,
      run: async (_input, context) => {
        const session = await diagnose(context.root, PROBE_TIMEOUT_MS, context.signal);
        const checks = session.checks.map(({ id, category, label, status, detail, suggestion }) => ({ id, category, label, status, detail, suggestion }));
        const attention = checks.filter((check) => ATTENTION.includes(check.status))
          .sort((a, b) => ATTENTION.indexOf(a.status) - ATTENTION.indexOf(b.status));
        const summary = [
          `${checks.length} check(s), ${attention.length} need attention; diagnosis ${session.state}.`,
          ...attention.map((check) => `- ${check.status} ${check.label}: ${check.detail} ${check.suggestion}`.trim()),
        ].join('\n');
        return { summary, data: { state: session.state, checks } };
      },
    }),
  ] as unknown as ServerDefinition['tools'],
});

export default server;

if (process.argv[2] === 'mcp') void serveStdio(server);
