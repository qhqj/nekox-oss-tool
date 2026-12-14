export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    const previous = document.activeElement
    const textarea = document.createElement('textarea')
    textarea.value = text
    textarea.readOnly = true
    textarea.style.cssText = 'position:fixed;opacity:0;pointer-events:none'
    const container = previous?.closest('[role="dialog"]') ?? document.body
    container.appendChild(textarea)
    try {
      textarea.select()
      return document.execCommand('copy')
    } catch { return false }
    finally {
      textarea.remove()
      if (previous instanceof HTMLElement) previous.focus()
    }
  }
}
