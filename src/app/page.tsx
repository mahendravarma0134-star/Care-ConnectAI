export default function ApiRootPage() {
  return (
    <main style={{ fontFamily: 'system-ui, sans-serif', padding: '2rem' }}>
      <h1>Care Connect AI — Next.js API Server</h1>
      <p>
        Health endpoint: <a href="/api/health">/api/health</a>
      </p>
    </main>
  );
}
