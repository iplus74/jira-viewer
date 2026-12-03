'use strict';

const http = require('http');
const memoDb = require('./memoDb');

const HOST = '127.0.0.1';
const DEFAULT_PORT = 47890;
const MAX_BODY_BYTES = 1024 * 1024; // 1MB

let serverInstance = null;

function resolvePort(port) {
  const candidate = Number(port ?? process.env.JIRA_VIEWER_API_PORT);
  if (Number.isInteger(candidate) && candidate >= 1 && candidate <= 65535) {
    return candidate;
  }
  return DEFAULT_PORT;
}

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body)
  });
  res.end(body);
}

function createHttpError(statusCode, message) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

function readJsonBody(req, maxBytes = MAX_BODY_BYTES) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let totalBytes = 0;
    let settled = false;

    req.on('data', (chunk) => {
      if (settled) return;
      totalBytes += chunk.length;
      if (totalBytes > maxBytes) {
        settled = true;
        req.destroy();
        reject(createHttpError(413, '요청 본문 크기가 허용 한도(1MB)를 초과했습니다.'));
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      if (settled) return;
      settled = true;
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) {
        reject(createHttpError(400, 'JSON 형식의 요청 본문이 필요합니다.'));
        return;
      }
      try {
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          reject(createHttpError(400, '요청 본문은 JSON 객체여야 합니다.'));
          return;
        }
        resolve(parsed);
      } catch {
        reject(createHttpError(400, '올바른 JSON 형식이 아닙니다.'));
      }
    });

    req.on('error', (err) => {
      if (settled) return;
      settled = true;
      reject(createHttpError(400, `요청 본문 수신 오류: ${err.message}`));
    });
  });
}

/**
 * 로컬 전용(127.0.0.1) 외부 메모 API HTTP 서버 시작
 * - 동일 PC의 다른 앱/스크립트에서만 호출 가능하도록 루프백 주소에만 바인딩한다.
 */
function startExternalApiServer({ onMemoCreated, port } = {}) {
  if (serverInstance) {
    return serverInstance;
  }

  const targetPort = resolvePort(port);

  const server = http.createServer(async (req, res) => {
    const pathname = (req.url || '/').split('?')[0];

    try {
      if (pathname === '/health' || pathname === '/api/health') {
        if (req.method !== 'GET') {
          return sendJson(res, 405, { ok: false, error: 'GET 메서드만 지원합니다.' });
        }
        return sendJson(res, 200, {
          ok: true,
          service: 'jira-viewer',
          host: HOST,
          port: targetPort
        });
      }

      if (pathname === '/api/memos/options') {
        if (req.method !== 'GET') {
          return sendJson(res, 405, { ok: false, error: 'GET 메서드만 지원합니다.' });
        }
        return sendJson(res, 200, { ok: true, data: memoDb.getNoteOptions() });
      }

      if (pathname === '/api/memos') {
        if (req.method !== 'POST') {
          return sendJson(res, 405, { ok: false, error: 'POST 메서드만 지원합니다.' });
        }

        const body = await readJsonBody(req);
        if (typeof body.title !== 'string' || !body.title.trim()) {
          return sendJson(res, 400, { ok: false, error: '메모 제목(title)은 필수 입력 항목입니다.' });
        }

        const createdNote = await memoDb.createNote(body);
        if (typeof onMemoCreated === 'function') {
          try {
            onMemoCreated(createdNote);
          } catch (notifyErr) {
            console.error('외부 메모 생성 알림 전달 실패:', notifyErr);
          }
        }

        return sendJson(res, 201, { ok: true, data: createdNote });
      }

      return sendJson(res, 404, { ok: false, error: '지원하지 않는 경로입니다.' });
    } catch (err) {
      const statusCode = err.statusCode || 500;
      if (statusCode >= 500) {
        console.error('외부 API 요청 처리 오류:', err);
      }
      return sendJson(res, statusCode, {
        ok: false,
        error: err.message || '내부 서버 오류가 발생했습니다.'
      });
    }
  });

  server.on('error', (err) => {
    console.error(`외부 메모 API 서버 오류 (${HOST}:${targetPort}):`, err.message);
  });

  server.listen(targetPort, HOST, () => {
    console.log(`외부 메모 API 서버 대기 중: http://${HOST}:${targetPort}`);
  });

  serverInstance = server;
  return server;
}

/**
 * 외부 메모 API HTTP 서버 종료
 */
function stopExternalApiServer() {
  if (!serverInstance) return;
  const server = serverInstance;
  serverInstance = null;
  server.close((err) => {
    if (err) {
      console.error('외부 메모 API 서버 종료 오류:', err.message);
    }
  });
}

module.exports = {
  HOST,
  DEFAULT_PORT,
  startExternalApiServer,
  stopExternalApiServer
};
