"use client";

export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <html lang="ru">
      <body style={{ background: "#040408", color: "#ecebf5", fontFamily: "system-ui, sans-serif", display: "grid", placeItems: "center", minHeight: "100vh", margin: 0 }}>
        <div style={{ textAlign: "center" }}>
          <h1>Критическая ошибка</h1>
          <p style={{ color: "#a3a1b8" }}>Сайт временно недоступен.</p>
          <button onClick={reset} style={{ marginTop: 16, padding: "10px 20px", borderRadius: 10, border: 0, background: "#8b5cf6", color: "#fff", cursor: "pointer" }}>Повторить</button>
        </div>
      </body>
    </html>
  );
}
