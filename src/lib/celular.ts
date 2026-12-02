// Normaliza celular para E.164. Sem código de país, assume Brasil (+55).
export function normalizarCelular(entrada: string): string | null {
  const bruto = entrada.trim();
  let digitos = bruto.replace(/\D/g, "");
  if (!digitos) return null;
  if (bruto.startsWith("+")) {
    // já tem código do país
  } else if (digitos.startsWith("55") && (digitos.length === 12 || digitos.length === 13)) {
    // 55 + DDD + número
  } else {
    if (digitos.startsWith("0")) digitos = digitos.replace(/^0+/, "");
    if (digitos.length !== 10 && digitos.length !== 11) return null;
    digitos = "55" + digitos;
  }
  if (digitos.startsWith("55")) {
    const ddd = Number(digitos.slice(2, 4));
    const num = digitos.slice(4);
    if (ddd < 11 || ddd > 99) return null;
    if (!(num.length === 9 && num.startsWith("9")) && num.length !== 8) return null;
  }
  const e164 = "+" + digitos;
  return /^\+[1-9]\d{7,14}$/.test(e164) ? e164 : null;
}
