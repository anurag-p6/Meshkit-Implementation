// Thin HTTP layer over Meshkit. npm run ipfs:server (default :4100).
import { createServer } from 'node:http';
import { init, setupGracefulShutdown } from '@ipfs-meshkit/meshkit';

const MESHKIT_PORT = Number(process.env.MESHKIT_SERVER_PORT || 4100);

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function corsHeaders() {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  };
}

function sendJson(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json',
    ...corsHeaders(),
  });
  res.end(JSON.stringify(data));
}

function createMeshkitHttpServer(meshkit) {
  return createServer(async (req, res) => {
    if (req.method === 'OPTIONS') {
      res.writeHead(204, corsHeaders());
      res.end();
      return;
    }

    const url = new URL(req.url || '/', `http://${req.headers.host}`);

    try {
      if (req.method === 'GET' && url.pathname === '/health') {
        sendJson(res, 200, { ok: true, nodes: [...meshkit.activeNodes] });
        return;
      }

      if (req.method === 'POST' && url.pathname === '/pin') {
        const body = await readBody(req);
        const invoice = JSON.parse(body.toString());
        const data = new TextEncoder().encode(JSON.stringify(invoice));
        const cid = await meshkit.upload(data);
        await meshkit.pin(cid);
        sendJson(res, 200, {
          IpfsHash: cid,
          PinSize: data.length,
          Timestamp: new Date().toISOString(),
        });
        return;
      }

      const retrieveMatch = url.pathname.match(/^\/retrieve\/(.+)$/);
      if (req.method === 'GET' && retrieveMatch) {
        const cid = decodeURIComponent(retrieveMatch[1]);
        const data = await meshkit.retrieve(cid);
        res.writeHead(200, {
          'Content-Type': 'application/json',
          ...corsHeaders(),
        });
        res.end(data);
        return;
      }

      sendJson(res, 404, { error: 'Not found' });
    } catch (error) {
      sendJson(res, 500, { error: error.message || String(error) });
    }
  });
}

async function bootstrap() {
  const { meshkit, localNode } = await init({ localNode: true });

  const httpServer = createMeshkitHttpServer(meshkit);
  await new Promise((resolve, reject) => {
    httpServer.listen(MESHKIT_PORT, '127.0.0.1', () => resolve());
    httpServer.on('error', reject);
  });

  console.log('IPFS Meshkit — ready');
  console.log('  Meshkit API:', `http://127.0.0.1:${MESHKIT_PORT}`);
  console.log('  Kubo RPC:   ', meshkit.activeNodes[0]);
  console.log('  Gateway:    http://127.0.0.1:8080/ipfs/<cid>');
  console.log('  Repo:       ', localNode?.repo ?? '(external daemon)');
  console.log('  Managed:    ', localNode?.managed ?? false);
  console.log('\nStart the app with: npm run dev');
  console.log('Press Ctrl+C to exit.\n');

  setupGracefulShutdown(localNode, {
    onShutdown: () =>
      new Promise((resolve) => {
        httpServer.close(() => resolve());
      }),
  });
}

bootstrap().catch((err) => {
  console.error('ipfs:server failed:', err);
  process.exit(1);
});
