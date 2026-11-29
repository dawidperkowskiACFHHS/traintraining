/** Update a live planning surface without replacing focused controls or the SVG tree. */
export function patchChildren(current: Node, next: Node) {
  let index = 0;
  while (index < next.childNodes.length || index < current.childNodes.length) {
    const old = current.childNodes[index],
      fresh = next.childNodes[index];
    if (!fresh) {
      current.removeChild(old);
      continue;
    }
    if (!old) {
      current.appendChild(fresh.cloneNode(true));
      index++;
      continue;
    }
    if (old.nodeType !== fresh.nodeType || old.nodeName !== fresh.nodeName) {
      current.replaceChild(fresh.cloneNode(true), old);
      index++;
      continue;
    }
    if (old.nodeType === Node.TEXT_NODE || old.nodeType === Node.COMMENT_NODE) {
      if (old.nodeValue !== fresh.nodeValue) old.nodeValue = fresh.nodeValue;
    } else if (old instanceof Element && fresh instanceof Element) {
      for (const attribute of [...old.attributes])
        if (!fresh.hasAttribute(attribute.name)) old.removeAttribute(attribute.name);
      for (const attribute of [...fresh.attributes])
        if (old.getAttribute(attribute.name) !== attribute.value)
          old.setAttribute(attribute.name, attribute.value);
      patchChildren(old, fresh);
    }
    index++;
  }
}
