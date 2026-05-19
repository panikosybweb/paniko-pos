export function generateQRUrl(baseUrl: string = ''): string {
  const url = baseUrl || (typeof window !== 'undefined' ? window.location.origin : '');
  return `${url}/menu`;
}

export function getQRCodeUrl(text: string, size: number = 300): string {
  return `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&data=${encodeURIComponent(text)}`;
}
