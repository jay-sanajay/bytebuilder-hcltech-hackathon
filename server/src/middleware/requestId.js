import { randomUUID } from 'node:crypto';

/** Gives every request an id (echoed in X-Request-Id and in every error body). */
export function requestId(req, res, next) {
  req.id = randomUUID();
  res.setHeader('X-Request-Id', req.id);
  next();
}

/** One line per request. Never logs bodies, files, names or ID numbers. */
export function requestLogger(req, res, next) {
  const start = Date.now();
  res.on('finish', () => {
    console.log(JSON.stringify({
      requestId: req.id, method: req.method, path: req.originalUrl.split('?')[0],
      status: res.statusCode, ms: Date.now() - start
    }));
  });
  next();
}
