import http from "node:http";

const BASE_URL = process.env.LOAD_TEST_URL ?? "http://127.0.0.1:3000";
const CONCURRENCY = Number(process.env.LOAD_TEST_CONCURRENCY ?? 200);
const TOTAL_REQUESTS = Number(process.env.LOAD_TEST_TOTAL ?? 1000);
const ROUTES = ["/", "/sobre", "/projetos", "/equipe", "/noticias", "/api/health"];

function hitUrl(url) {
  return new Promise((resolve) => {
    const start = performance.now();
    const req = http.get(url, (res) => {
      res.resume();
      res.on("end", () => {
        resolve({
          status: res.statusCode ?? 0,
          durationMs: performance.now() - start,
        });
      });
    });
    req.on("error", () => {
      resolve({ status: 0, durationMs: performance.now() - start });
    });
    req.setTimeout(15000, () => {
      req.destroy();
      resolve({ status: 408, durationMs: performance.now() - start });
    });
  });
}

async function main() {
  console.log(
    `Iniciando teste de carga: ${CONCURRENCY} conexões simultâneas, ${TOTAL_REQUESTS} requisições em ${BASE_URL}`
  );

  let nextIdx = 0;
  const results = [];
  const startedAt = performance.now();

  async function worker() {
    while (true) {
      const idx = nextIdx++;
      if (idx >= TOTAL_REQUESTS) break;
      const route = ROUTES[idx % ROUTES.length];
      results.push(await hitUrl(`${BASE_URL}${route}`));
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));

  const totalTimeSec = (performance.now() - startedAt) / 1000;
  const durations = results.map((r) => r.durationMs).sort((a, b) => a - b);
  const okCount = results.filter((r) => r.status >= 200 && r.status < 400).length;
  const errorCount = results.length - okCount;
  const p50 = durations[Math.floor(durations.length * 0.5)] ?? 0;
  const p95 = durations[Math.floor(durations.length * 0.95)] ?? 0;
  const max = durations[durations.length - 1] ?? 0;

  console.log("--- Resultado do Teste de Carga ---");
  console.log(`Total de requisições: ${results.length}`);
  console.log(`Sucesso (2xx/3xx): ${okCount}`);
  console.log(`Falhas/Erros: ${errorCount}`);
  console.log(`Vazão: ${(results.length / totalTimeSec).toFixed(1)} req/s`);
  console.log(`Latência p50: ${p50.toFixed(1)} ms | p95: ${p95.toFixed(1)} ms | máx: ${max.toFixed(1)} ms`);

  if (errorCount > 0) {
    process.exitCode = 1;
  }
}

main();
