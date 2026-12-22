import { setNavigator } from "@musicvault/ui";
import type { SmartKey } from "@musicvault/core";
import { useUiStore } from "@app/store/uiStore";

/*
 * The Onyx charts link a bar, a slice or the heat map's Expand to an href.
 * Music Vault changes views through its store, so these hrefs are fragments
 * that the navigator below turns into store calls.
 */
export const HEATMAP_HREF = "#heatmap";
export const artistHref = (name: string) => `#artist/${encodeURIComponent(name)}`;
export const groupHref = (key: SmartKey, name: string) => `#group/${key}/${encodeURIComponent(name)}`;

setNavigator((href) => {
  const ui = useUiStore.getState();
  const [kind, a, b] = href.replace(/^#/, "").split("/");
  if (kind === "heatmap") ui.showHeatmap();
  else if (kind === "artist" && a) ui.showArtist(decodeURIComponent(a));
  else if (kind === "group" && a && b) ui.showGroup(a as SmartKey, decodeURIComponent(b));
});
