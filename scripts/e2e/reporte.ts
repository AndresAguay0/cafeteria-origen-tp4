import type { FullConfig, FullResult, Reporter, Suite, TestCase } from '@playwright/test/reporter';

// Solo una señal de control. Nunca serializar errores, pasos, adjuntos ni nombres.
export default class Reporte implements Reporter {
  private caso?: TestCase;
  private error = false;
  // Evitar que Playwright agregue un segundo reporter con nombres y errores.
  printsToStdio() { return true; }
  onBegin(_config: FullConfig, suite: Suite) {
    const casos = suite.allTests();
    if (casos.length === 1 && casos[0].expectedStatus === 'passed') this.caso = casos[0];
  }
  onError() { this.error = true; }
  async onEnd(resultado: FullResult) {
    const resultados = this.caso?.results;
    const correcto = process.env.E2E_LISTADO === '1' ? resultados?.length === 0 :
      resultados?.length === 1 && resultados[0].status === 'passed';
    if (!correcto || this.error || resultado.status !== 'passed') return { status: 'failed' as const };
    process.stdout.write('E2E_OK');
  }
}
