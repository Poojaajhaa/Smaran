import * as Linking from "expo-linking";
import { useEffect, useRef } from "react";

// Calls onListen when the app is opened with smaran://?listen=1
// (the widget's mic button), both from cold start and when already open.
export function useListenLink(onListen: () => void) {
  const cb = useRef(onListen);

  useEffect(() => {
    cb.current = onListen;
  }, [onListen]);

  useEffect(() => {
    const handle = (url: string | null) => {
      if (url && url.includes("listen=1")) cb.current();
    };
    Linking.getInitialURL().then(handle);
    const sub = Linking.addEventListener("url", (e) => handle(e.url));
    return () => sub.remove();
  }, []);
}
