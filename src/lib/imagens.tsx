import { ImageResponse } from "next/og";

// Ícone: letra "P" branca sobre #C2410C.
export function iconeP(tamanho: number, arredondado = false) {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center",
          background: "#C2410C", color: "#FFFFFF", fontSize: Math.round(tamanho * 0.68), fontWeight: 800,
          borderRadius: arredondado ? Math.round(tamanho * 0.22) : 0, lineHeight: 1,
        }}
      >
        P
      </div>
    ),
    { width: tamanho, height: tamanho },
  );
}

// Prévia 1200x630: fundo #0A0A0B, nome PlayRound em branco.
export function previa(linha?: string, sublinha?: string) {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center",
          padding: "0 96px", background: "#0A0A0B", color: "#FFFFFF",
        }}
      >
        <div style={{ fontSize: linha ? 64 : 140, fontWeight: 800, letterSpacing: -3 }}>PlayRound</div>
        {linha && <div style={{ marginTop: 40, fontSize: 64, fontWeight: 700, color: "#FFFFFF", lineHeight: 1.15 }}>{linha}</div>}
        {sublinha && <div style={{ marginTop: 20, fontSize: 44, color: "#A1A1AA" }}>{sublinha}</div>}
      </div>
    ),
    { width: 1200, height: 630 },
  );
}
