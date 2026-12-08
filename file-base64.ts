// Equivalente standalone do `fileToBase64` do SDK do Muse.
//
// Lê um `File` do navegador e devolve o conteúdo em base64 (sem o prefixo
// `data:`) mais o tipo MIME do arquivo. Usado pela aba Aparência para
// enviar as fotos (capa, fundo e logo) ao servidor.
export async function fileToBase64(file: File): Promise<{
  dataBase64: string;
  mimeType: string;
}> {
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const CHUNK = 32768;
  for (let offset = 0; offset < bytes.length; offset += CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + CHUNK));
  }
  const mimeType =
    file.type ||
    (file.name.toLowerCase().endsWith(".png")
      ? "image/png"
      : file.name.toLowerCase().endsWith(".webp")
        ? "image/webp"
        : "image/jpeg");
  return { dataBase64: btoa(binary), mimeType };
}
