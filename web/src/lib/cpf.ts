// 11 dígitos puros, com pontos e hífen ou separados por espaço
const FORMAT = /^(?:\d{3}\.?\d{3}\.?\d{3}-?\d{2}|\d{3} \d{3} \d{3}[ -]\d{2})$/;

// mesma regra da API: formato de CPF, 11 dígitos não todos iguais, e os dois dígitos verificadores conferem
export function isValidCpf(value: string): boolean {
  const trimmed = value.trim();
  if (!FORMAT.test(trimmed)) return false;
  const digits = trimmed.replace(/\D/g, "");
  if (digits.length !== 11 || /^(\d)\1{10}$/.test(digits)) return false;

  const checkDigit = (length: number) => {
    let sum = 0;
    for (let i = 0; i < length; i++) sum += Number(digits[i]) * (length + 1 - i);
    const rest = (sum * 10) % 11;
    return rest === 10 ? 0 : rest;
  };

  return checkDigit(9) === Number(digits[9]) && checkDigit(10) === Number(digits[10]);
}

// aplica a máscara conforme a pessoa digita: 000.000.000-00
export function formatCpf(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 11);
  return digits
    .replace(/^(\d{3})(\d)/, "$1.$2")
    .replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3")
    .replace(/^(\d{3})\.(\d{3})\.(\d{3})(\d)/, "$1.$2.$3-$4");
}
