// Prints how balanced the game is, as Markdown. It reads the app's own rules, through Vite
// because they are TypeScript. `npm test` fails on what is broken; this also shows the rest.
import { createServer } from 'vite'

const server = await createServer({
  configFile: false, logLevel: 'error', appType: 'custom', optimizeDeps: { noDiscovery: true }, server: { middlewareMode: true, hmr: false, ws: false, watch: null },
})
try {
  const { report } = await server.ssrLoadModule('/src/game/balance/report.ts')
  console.log(report())
} finally {
  await server.close()
}
