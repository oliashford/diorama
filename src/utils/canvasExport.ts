import { toPng } from 'html-to-image';
import { save } from '@tauri-apps/plugin-dialog';
import { writeFile } from '@tauri-apps/plugin-fs';

export async function exportCanvasAsPng(): Promise<void> {
  const viewport = document.querySelector<HTMLElement>('.react-flow__viewport');
  if (!viewport) {
    console.error('Canvas viewport not found');
    return;
  }

  const dataUrl = await toPng(viewport, {
    backgroundColor: '#f5f5f7',
    pixelRatio: 2,
  });

  const filePath = await save({
    defaultPath: 'diorama-canvas.png',
    filters: [{ name: 'PNG Image', extensions: ['png'] }],
  });

  if (!filePath) return;

  // Convert data URL to binary
  const base64 = dataUrl.split(',')[1];
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }

  await writeFile(filePath, bytes);
}
