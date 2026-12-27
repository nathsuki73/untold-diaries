export type SpotifyController = {
  iframeElement?: HTMLIFrameElement;
  addListener: (name: string, listener: (event: { data?: { isPaused?: boolean } }) => void) => void;
  play: () => void;
  pause: () => void;
  destroy: () => void;
};

type SpotifyApi = {
  createController: (
    target: HTMLElement,
    options: { width: number | "100%"; height: number; uri: string },
    onCreate: (controller: SpotifyController) => void
  ) => void;
};

type SpotifyWindow = Window & {
  onSpotifyIframeApiReady?: (api: SpotifyApi) => void;
};

// The song picker and story may mount on opposite sides of a client navigation.
// Keep the script's callback independent of either component's lifetime.
let pending: Promise<SpotifyApi> | undefined;

export function loadSpotifyApi() {
  if (pending) return pending;
  pending = new Promise<SpotifyApi>((resolve, reject) => {
    const host = window as SpotifyWindow;
    const script = document.createElement("script");
    script.src = "https://open.spotify.com/embed/iframe-api/v1";
    script.async = true;
    host.onSpotifyIframeApiReady = (api) => {
      script.onerror = null;
      window.clearTimeout(timeout);
      resolve(api);
    };
    const fail = () => {
      script.onerror = null;
      window.clearTimeout(timeout);
      script.remove();
      pending = undefined;
      reject(new Error("Spotify player could not load"));
    };
    const timeout = window.setTimeout(fail, 12000);
    script.onerror = fail;
    document.head.append(script);
  });
  return pending;
}
