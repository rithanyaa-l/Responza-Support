/** Copies text, falling back to a hidden textarea where the async clipboard API is unavailable. */
export async function copyText(value: string): Promise<boolean> {
  try {
    if (navigator.clipboard) {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch {
    /* fall through */
  }
  const a = document.createElement('textarea');
  a.value = value;
  a.style.cssText = 'position:fixed;opacity:0';
  document.body.appendChild(a);
  a.select();
  try {
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    a.remove();
  }
}

export function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export function openExternal(url: string) {
  const a = document.createElement('a');
  a.href = url;
  a.target = '_blank';
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
}
