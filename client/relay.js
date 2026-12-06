const GAP_MS = 110;

export function relay(send) {
  let last = "";
  let at = 0;
  let timer = 0;
  let pending = null;

  const push = (path) => {
    pending = null;
    const key = path.join(",");
    if (key === last) return;
    last = key;
    at = performance.now();
    send(path);
  };

  return {
    queue(path) {
      pending = path;
      if (timer) return;
      const wait = GAP_MS - (performance.now() - at);
      if (wait <= 0) {
        push(path);
        return;
      }
      timer = setTimeout(() => {
        timer = 0;
        if (pending) push(pending);
      }, wait);
    },
    now(path) {
      clearTimeout(timer);
      timer = 0;
      push(path);
    },
  };
}
